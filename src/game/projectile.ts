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
  fromMirrorSplit?: boolean;
  isJustReflected?: boolean;
  evadedByDash?: boolean;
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
    fromMirrorSplit?: boolean;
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
      fromMirrorSplit: opts.fromMirrorSplit,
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
        if (b.element === 'void') {
          for (let j = this.bullets.length - 1; j >= 0; j--) {
            const other = this.bullets[j];
            if (other.owner !== 'enemy' || !other.reflectable) continue;
            const dx = b.x - other.x;
            const dy = b.y - other.y;
            const distSq = dx * dx + dy * dy;
            if (distSq > 4 && distSq < 76 * 76) {
              const dist = Math.sqrt(distSq);
              const pull = 165 * dt;
              other.x += (dx / dist) * pull;
              other.y += (dy / dist) * pull;
              if (dist < 10) {
                // Consume pulled bullet into void blast power
                b.damage += 0.5;
                effects.spawnParticles(other.x, other.y, 4, '#c084fc', 15, 45, 0.22, 2);
                this.bullets.splice(j, 1);
                if (j < i) i--;
              }
            }
          }
        }
      }

      if (b.owner === 'reflected') {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 7) b.trail.shift();
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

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

      // Arena bounds check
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
    for (const b of this.bullets) {
      // Connected luminous pixel streak afterglow for reflected bullets
      if (b.owner === 'reflected' && b.trail.length > 0) {
        ctx.save();
        for (let t = 0; t < b.trail.length; t++) {
          const pt = b.trail[t];
          const next = t + 1 < b.trail.length ? b.trail[t + 1] : { x: b.x, y: b.y };
          const ratio = (t + 1) / (b.trail.length + 1);
          const thickness = b.isJustReflected
            ? ratio > 0.65
              ? 3
              : ratio > 0.3
              ? 2
              : 1
            : ratio > 0.55
            ? 2
            : 1;
          ctx.globalAlpha = (b.isJustReflected ? 0.56 : 0.44) * ratio;
          ctx.fillStyle = b.isJustReflected ? '#fde047' : '#67e8f9';
          drawPixelLine(ctx, pt.x, pt.y, next.x, next.y, thickness);
        }
        ctx.restore();
      }

      const key = getBulletSpriteKey(
        b.owner,
        b.element,
        b.reflectable,
        Boolean(b.isJustReflected)
      );
      const sprite = sprites.bullets[key];
      if (sprite) {
        const w = sprite.width;
        const h = sprite.height;
        // Subtle glow under reflected or unreflectable projectiles for readability
        if (b.owner === 'reflected') {
          ctx.fillStyle = b.isJustReflected
            ? 'rgba(250, 204, 21, 0.34)'
            : 'rgba(103, 232, 249, 0.28)';
          ctx.fillRect(Math.round(b.x - 5), Math.round(b.y - 5), 10, 10);
        } else if (b.owner === 'enemy' && !b.reflectable) {
          const pulse = 0.24 + 0.12 * Math.sin(time * 14 + b.id);
          ctx.fillStyle = `rgba(244, 63, 94, ${pulse.toFixed(2)})`;
          ctx.fillRect(Math.round(b.x - 6), Math.round(b.y - 6), 12, 12);
        }
        ctx.drawImage(sprite, Math.round(b.x - w * 0.5), Math.round(b.y - h * 0.5));
      }
    }
  }
}
