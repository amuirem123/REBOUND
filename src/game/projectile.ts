import {
  ARENA_MARGIN_BOTTOM,
  ARENA_MARGIN_TOP,
  ARENA_MARGIN_X,
  BulletElement,
  BulletMotion,
  BulletOwner,
  GAME_HEIGHT,
  GAME_WIDTH,
} from './types';
import { getBulletSpriteKey, SpriteBank } from './sprites';
import { EffectsManager } from './effects';
import { drawPixelLine } from './pixelDraw';

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  owner: BulletOwner;
  element: BulletElement;
  motion: BulletMotion;
  reflectable: boolean;
  damage: number;
  postureDamage: number;
  life: number;
  maxLife: number;
  homingTurnRate: number;
  speed: number;
  orbitCenterX?: number;
  orbitCenterY?: number;
  orbitRadius?: number;
  orbitAngle?: number;
  orbitAngularSpeed?: number;
  delayTimer?: number;
  delayedVx?: number;
  delayedVy?: number;
  fromMirrorSplit?: boolean;
  isJustReflected?: boolean;
  evadedByDash?: boolean;
  voidBonusDamage?: number;
  bouncesLeft?: number;
  isMirageFake?: boolean;
  isMirrorCore?: boolean;
  trail: Array<{ x: number; y: number }>;
}

let nextBulletId = 1;

export class ProjectileManager {
  bullets: Projectile[] = [];

  clear(): void {
    this.bullets.length = 0;
  }

  spawn(opts: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    owner: BulletOwner;
    element?: BulletElement;
    motion?: BulletMotion;
    reflectable?: boolean;
    damage?: number;
    postureDamage?: number;
    life?: number;
    radius?: number;
    homingTurnRate?: number;
    orbitCenterX?: number;
    orbitCenterY?: number;
    orbitRadius?: number;
    orbitAngle?: number;
    orbitAngularSpeed?: number;
    delayTimer?: number;
    delayedVx?: number;
    delayedVy?: number;
    fromMirrorSplit?: boolean;
    bouncesLeft?: number;
    isMirageFake?: boolean;
    isMirrorCore?: boolean;
  }): Projectile {
    const speed = Math.hypot(opts.vx, opts.vy);
    const bullet: Projectile = {
      id: nextBulletId++,
      x: opts.x,
      y: opts.y,
      vx: opts.vx,
      vy: opts.vy,
      radius: opts.radius ?? (opts.owner === 'player' ? 3 : 4),
      owner: opts.owner,
      element: opts.element ?? 'none',
      motion: opts.motion ?? 'straight',
      reflectable: opts.reflectable ?? true,
      damage: opts.damage ?? 1,
      postureDamage: opts.postureDamage ?? 1,
      life: opts.life ?? 6.5,
      maxLife: opts.life ?? 6.5,
      homingTurnRate: opts.homingTurnRate ?? 2.2,
      speed,
      orbitCenterX: opts.orbitCenterX,
      orbitCenterY: opts.orbitCenterY,
      orbitRadius: opts.orbitRadius,
      orbitAngle: opts.orbitAngle,
      orbitAngularSpeed: opts.orbitAngularSpeed,
      delayTimer: opts.delayTimer,
      delayedVx: opts.delayedVx,
      delayedVy: opts.delayedVy,
      fromMirrorSplit: opts.fromMirrorSplit,
      bouncesLeft: opts.bouncesLeft,
      isMirageFake: opts.isMirageFake,
      isMirrorCore: opts.isMirrorCore,
      isJustReflected: false,
      evadedByDash: false,
      trail: [],
    };
    this.bullets.push(bullet);
    return bullet;
  }

  update(
    dt: number,
    playerX: number,
    playerY: number,
    bossX: number,
    bossY: number,
    effects: EffectsManager
  ): void {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.bullets.splice(i, 1);
        continue;
      }

      // Homing behavior
      if (b.owner === 'enemy' && b.motion === 'homing') {
        const targetAngle = Math.atan2(playerY - b.y, playerX - b.x);
        const currentAngle = Math.atan2(b.vy, b.vx);
        let diff = targetAngle - currentAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = b.homingTurnRate * dt;
        const nextAngle = currentAngle + Math.max(-maxTurn, Math.min(maxTurn, diff));
        b.vx = Math.cos(nextAngle) * b.speed;
        b.vy = Math.sin(nextAngle) * b.speed;
      } else if (b.owner === 'reflected') {
        // Reflected bullets gently track toward the boss who fired them
        const targetAngle = Math.atan2(bossY - b.y, bossX - b.x);
        const currentAngle = Math.atan2(b.vy, b.vx);
        let diff = targetAngle - currentAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = 4.6 * dt;
        const nextAngle = currentAngle + Math.max(-maxTurn, Math.min(maxTurn, diff));
        b.vx = Math.cos(nextAngle) * b.speed;
        b.vy = Math.sin(nextAngle) * b.speed;

        // Void elemental reflected property: pulls nearby reflectable enemy bullets inward!
        if (b.element === 'void' && this.bullets.length > 1) {
          for (let j = this.bullets.length - 1; j >= 0; j--) {
            if (j === i) continue;
            const other = this.bullets[j];
            if (other.owner !== 'enemy' || !other.reflectable) continue;
            const dx = b.x - other.x;
            const dy = b.y - other.y;
            const distSq = dx * dx + dy * dy;
            if (distSq > 4 && distSq < 2304) {
              const dist = Math.sqrt(distSq);
              const pull = 165 * dt;
              other.x += (dx / dist) * pull;
              other.y += (dy / dist) * pull;
              if (dist < 10) {
                // Consume pulled bullet into void blast power (capped at +1.5 bonus)
                const bonus = b.voidBonusDamage ?? 0;
                if (bonus < 1.5) {
                  const add = Math.min(0.25, 1.5 - bonus);
                  b.damage += add;
                  b.voidBonusDamage = bonus + add;
                }
                effects.spawnParticles(other.x, other.y, 4, '#c084fc', 15, 45, 0.22, 2);
                this.bullets.splice(j, 1);
                if (j < i) i--;
              }
            }
          }
        }
      }

      if (b.owner === 'reflected') {
        if (b.trail.length < 7) {
          b.trail.push({ x: b.x, y: b.y });
        } else {
          // Reuse oldest point object to eliminate per-frame GC allocation
          const recycled = b.trail.shift()!;
          recycled.x = b.x;
          recycled.y = b.y;
          b.trail.push(recycled);
        }
      }

      if (b.owner === 'enemy' && b.delayTimer !== undefined && b.delayTimer > 0) {
        b.delayTimer = Math.max(0, b.delayTimer - dt);
        if (Math.random() < 0.25) {
          effects.spawnParticles(b.x, b.y, 1, '#d8b4fe', 4, 14, 0.16, 1);
        }
        if (b.delayTimer === 0 && b.delayedVx !== undefined && b.delayedVy !== undefined) {
          b.vx = b.delayedVx;
          b.vy = b.delayedVy;
          b.speed = Math.hypot(b.vx, b.vy);
          b.delayedVx = undefined;
          b.delayedVy = undefined;
        }
      } else if (
        b.owner === 'enemy' &&
        b.motion === 'orbiter' &&
        b.orbitCenterX !== undefined &&
        b.orbitCenterY !== undefined
      ) {
        const angVel = b.orbitAngularSpeed ?? 0.88;
        const rad = b.orbitRadius ?? 40;
        b.orbitAngle = (b.orbitAngle ?? 0) + angVel * dt;
        b.x = b.orbitCenterX + Math.cos(b.orbitAngle) * rad;
        b.y = b.orbitCenterY + Math.sin(b.orbitAngle) * rad;
        b.vx = -Math.sin(b.orbitAngle) * angVel * rad;
        b.vy = Math.cos(b.orbitAngle) * angVel * rad;
      } else {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }

      // Subtle elemental trail particles
      if (b.owner === 'reflected' && Math.random() < 0.38) {
        effects.spawnParticles(
          b.x,
          b.y,
          1,
          b.isJustReflected ? '#fde047' : '#7dd3fc',
          4,
          14,
          0.16,
          1
        );
      } else if (b.owner === 'enemy') {
        if (!b.reflectable && Math.random() < 0.14) {
          effects.spawnParticles(b.x, b.y, 1, '#fb7185', 2, 10, 0.14, 1);
        } else if (b.element === 'fire' && Math.random() < 0.16) {
          effects.spawnParticles(b.x, b.y, 1, '#fb923c', 3, 12, 0.15, 1);
        } else if (b.element === 'ice' && Math.random() < 0.12) {
          effects.spawnParticles(b.x, b.y, 1, '#bae6fd', 2, 10, 0.16, 1);
        } else if (b.element === 'lightning' && Math.random() < 0.16) {
          effects.spawnParticles(b.x, b.y, 1, '#fde047', 5, 16, 0.12, 1);
        } else if (b.element === 'void' && Math.random() < 0.14) {
          effects.spawnParticles(b.x, b.y, 1, '#c084fc', 2, 10, 0.18, 1);
        }
      }

      // Arena bounds check (with Kaleidoscope wall bounce support)
      const minX = ARENA_MARGIN_X + 2;
      const maxX = GAME_WIDTH - ARENA_MARGIN_X - 2;
      const minY = ARENA_MARGIN_TOP + 2;
      const maxY = GAME_HEIGHT - ARENA_MARGIN_BOTTOM - 2;

      if (b.owner === 'enemy' && (b.bouncesLeft ?? 0) > 0) {
        let bounced = false;
        if (b.x < minX && b.vx < 0) {
          b.x = minX;
          b.vx = -b.vx;
          bounced = true;
        } else if (b.x > maxX && b.vx > 0) {
          b.x = maxX;
          b.vx = -b.vx;
          bounced = true;
        }
        if (b.y < minY && b.vy < 0) {
          b.y = minY;
          b.vy = -b.vy;
          bounced = true;
        } else if (b.y > maxY && b.vy > 0) {
          b.y = maxY;
          b.vy = -b.vy;
          bounced = true;
        }
        if (bounced) {
          b.bouncesLeft = (b.bouncesLeft ?? 1) - 1;
          b.life = Math.max(b.life, 2.8);
          effects.spawnParticles(b.x, b.y, 5, '#67e8f9', 16, 48, 0.2, 1);
          effects.spawnStarFlash(b.x, b.y, 5, '#e0f2fe', 0.14);
          continue;
        }
      }

      if (
        b.x < ARENA_MARGIN_X - 4 ||
        b.x > GAME_WIDTH - ARENA_MARGIN_X + 4 ||
        b.y < ARENA_MARGIN_TOP - 4 ||
        b.y > GAME_HEIGHT - ARENA_MARGIN_BOTTOM + 4
      ) {
        if (b.owner === 'reflected') {
          effects.spawnParticles(
            b.x,
            b.y,
            3,
            b.isJustReflected ? '#fde047' : '#67e8f9',
            8,
            24,
            0.18,
            1
          );
        }
        this.bullets.splice(i, 1);
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, sprites: SpriteBank, time: number): void {
    const bullets = this.bullets;
    if (bullets.length === 0) return;

    ctx.save();
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      // Connected luminous pixel streak afterglow for reflected bullets
      if (b.owner === 'reflected' && b.trail.length > 0) {
        const len = b.trail.length;
        const baseAlpha = b.isJustReflected ? 0.56 : 0.44;
        ctx.fillStyle = b.isJustReflected ? '#fde047' : '#67e8f9';
        for (let t = 0; t < len; t++) {
          const pt = b.trail[t];
          const nx = t + 1 < len ? b.trail[t + 1].x : b.x;
          const ny = t + 1 < len ? b.trail[t + 1].y : b.y;
          const ratio = (t + 1) / (len + 1);
          const thickness = b.isJustReflected
            ? ratio > 0.65
              ? 3
              : ratio > 0.3
              ? 2
              : 1
            : ratio > 0.55
            ? 2
            : 1;
          ctx.globalAlpha = baseAlpha * ratio;
          drawPixelLine(ctx, pt.x, pt.y, nx, ny, thickness);
        }
        ctx.globalAlpha = 1;
      }

      const key = getBulletSpriteKey(
        b.owner,
        b.element,
        b.reflectable,
        Boolean(b.isJustReflected)
      );
      const sprite = sprites.bullets[key];
      if (!sprite) continue;
      const w = sprite.width;
      const h = sprite.height;

      // Subtle glow under reflected or unreflectable projectiles (no per-frame rgba strings)
      if (b.owner === 'reflected') {
        ctx.fillStyle = b.isJustReflected ? '#facc15' : '#67e8f9';
        ctx.globalAlpha = b.isJustReflected ? 0.34 : 0.28;
        ctx.fillRect(Math.round(b.x - 5), Math.round(b.y - 5), 10, 10);
        ctx.globalAlpha = 1;
      } else if (b.owner === 'enemy' && !b.reflectable) {
        ctx.fillStyle = '#f43f5e';
        ctx.globalAlpha = 0.24 + 0.12 * Math.sin(time * 14 + b.id);
        ctx.fillRect(Math.round(b.x - 6), Math.round(b.y - 6), 12, 12);
        ctx.globalAlpha = 1;
      } else if (b.owner === 'enemy' && (b.bouncesLeft ?? 0) > 0) {
        ctx.fillStyle = '#67e8f9';
        ctx.globalAlpha = 0.26 + 0.14 * Math.sin(time * 12 + b.id);
        ctx.fillRect(Math.round(b.x - 5), Math.round(b.y - 5), 10, 10);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(Math.round(b.x - 1), Math.round(b.y - 6), 2, 1);
        ctx.fillRect(Math.round(b.x - 1), Math.round(b.y + 5), 2, 1);
      }

      if (b.isMirrorCore) {
        const cx = Math.round(b.x);
        const cy = Math.round(b.y);
        const pulse = 1 + 0.18 * Math.sin(time * 16);
        const outer = Math.round(12 * pulse);
        ctx.fillStyle = b.owner === 'reflected' ? '#fde047' : '#67e8f9';
        ctx.globalAlpha = 0.34;
        ctx.fillRect(cx - outer, cy - outer, outer * 2, outer * 2);
        ctx.globalAlpha = 1;
        for (let dy = -9; dy <= 9; dy++) {
          const span = 9 - Math.abs(dy);
          ctx.fillStyle =
            b.owner === 'reflected'
              ? Math.abs(dy) <= 3 ? '#ffffff' : '#fde047'
              : Math.abs(dy) <= 3 ? '#ffffff' : Math.abs(dy) <= 6 ? '#67e8f9' : '#818cf8';
          ctx.fillRect(cx - span, cy + dy, span * 2 + 1, 1);
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 12, cy, 25, 1);
        ctx.fillRect(cx, cy - 12, 1, 25);
      } else if (b.owner === 'enemy' && b.isMirageFake) {
        ctx.globalAlpha = 0.52 + 0.12 * Math.sin(time * 18 + b.id);
        ctx.drawImage(sprite, Math.round(b.x - w * 0.5), Math.round(b.y - h * 0.5));
        ctx.globalAlpha = 1;
      } else {
        ctx.drawImage(sprite, Math.round(b.x - w * 0.5), Math.round(b.y - h * 0.5));
      }
    }
    ctx.restore();
  }
}
