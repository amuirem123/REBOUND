import {
  ARENA_MARGIN_BOTTOM,
  ARENA_MARGIN_TOP,
  ARENA_MARGIN_X,
  GAME_HEIGHT,
  GAME_WIDTH,
} from './types';
import { SpriteBank } from './sprites';
import { ProjectileManager } from './projectile';
import { EffectsManager } from './effects';
import { soundEngine } from './audio';
import { drawPixelCircle, drawPixelLine, fillPixelCircle } from './pixelDraw';

export const PLAYER_BALANCE = {
  maxHp: 5,
  moveSpeed: 98,
  basicDamage: 1,
  basicFireCooldown: 0.16,
  basicBulletSpeed: 235,
  reflectDamage: 1.5,
  reflectDuration: 0.21,
  reflectCooldown: 4.0,
  reflectJustReduction: 2.5,
  reflectRadius: 23,
  dashDistance: 68,
  dashDuration: 0.13, // i-frames & dash movement duration
  dashCooldown: 1.05,
  maxEnergy: 100,
  reflectEnergyGain: 10,
  hitInvulnDuration: 0.75,
  hitboxRadius: 3.5,
};

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  shooting: boolean;
  mouseX: number;
  mouseY: number;
}

export class Player {
  x = GAME_WIDTH / 2;
  y = GAME_HEIGHT - 62;
  hp = PLAYER_BALANCE.maxHp;
  maxHp = PLAYER_BALANCE.maxHp;
  energy = 0;
  maxEnergy = PLAYER_BALANCE.maxEnergy;

  facingX = 1;
  lastMoveX = 0;
  lastMoveY = -1;

  fireTimer = 0;

  // Reflect state
  reflectTimer = 0;
  reflectCooldown = 0;
  reflectBufferTimer = 0;
  reflectHitAnyThisWindow = false;
  justReflectedThisWindow = false;

  // Dash state
  dashTimer = 0;
  dashCooldown = 0;
  dashBufferTimer = 0;
  dashEvadeCount = 0;
  dashEvadeFlashTimer = 0;
  dashDirX = 0;
  dashDirY = -1;
  dashSpeed = PLAYER_BALANCE.dashDistance / PLAYER_BALANCE.dashDuration;

  // Hit invulnerability & animation timers
  invulnTimer = 0;
  hitFlashTimer = 0;
  reflectReadyFlashTimer = 0;
  idleAnimTimer = 0;
  walkAnimTimer = 0;
  castAnimTimer = 0;
  footstepDustTimer = 0;
  afterimageTimer = 0;
  isMoving = false;
  ultimateReadyNotified = false;
  aimAngle = -Math.PI / 2;
  orbitPhase = 0;
  dashAfterimages: { x: number; y: number; facingX: number; life: number; maxLife: number }[] = [];

  reset(): void {
    this.x = GAME_WIDTH / 2;
    this.y = GAME_HEIGHT - 56;
    this.hp = PLAYER_BALANCE.maxHp;
    this.energy = 0;
    this.facingX = 1;
    this.lastMoveX = 0;
    this.lastMoveY = -1;
    this.fireTimer = 0;
    this.reflectTimer = 0;
    this.reflectCooldown = 0;
    this.reflectBufferTimer = 0;
    this.reflectHitAnyThisWindow = false;
    this.justReflectedThisWindow = false;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashBufferTimer = 0;
    this.dashEvadeCount = 0;
    this.dashEvadeFlashTimer = 0;
    this.invulnTimer = 0;
    this.hitFlashTimer = 0;
    this.reflectReadyFlashTimer = 0;
    this.idleAnimTimer = 0;
    this.walkAnimTimer = 0;
    this.castAnimTimer = 0;
    this.footstepDustTimer = 0;
    this.afterimageTimer = 0;
    this.isMoving = false;
    this.ultimateReadyNotified = false;
    this.aimAngle = -Math.PI / 2;
    this.orbitPhase = 0;
    this.dashAfterimages = [];
  }

  get isInvulnerable(): boolean {
    return this.dashTimer > 0 || this.invulnTimer > 0;
  }

  get isDashing(): boolean {
    return this.dashTimer > 0;
  }

  get isReflecting(): boolean {
    return this.reflectTimer > 0;
  }

  triggerReflect(effects: EffectsManager): boolean {
    if (this.reflectCooldown > 0 || this.reflectTimer > 0) {
      this.reflectBufferTimer = 0.12;
      return false;
    }
    this.reflectBufferTimer = 0;
    this.reflectTimer = PLAYER_BALANCE.reflectDuration;
    this.reflectCooldown = PLAYER_BALANCE.reflectCooldown;
    this.reflectHitAnyThisWindow = false;
    this.justReflectedThisWindow = false;
    effects.spawnShockwave(this.x, this.y, PLAYER_BALANCE.reflectRadius, '#22d3ee', 0.22, 1.5);
    return true;
  }

  applyJustReflectCooldownReduction(): boolean {
    if (this.justReflectedThisWindow) return false;
    this.justReflectedThisWindow = true;
    this.reflectCooldown = Math.max(0, this.reflectCooldown - PLAYER_BALANCE.reflectJustReduction);
    return true;
  }

  triggerDash(input: InputState, effects: EffectsManager): boolean {
    if (this.dashCooldown > 0 || this.dashTimer > 0) {
      this.dashBufferTimer = 0.12;
      return false;
    }
    let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (dx === 0 && dy === 0) {
      dx = this.lastMoveX;
      dy = this.lastMoveY;
    }
    const len = Math.hypot(dx, dy) || 1;
    this.dashBufferTimer = 0;
    this.dashEvadeCount = 0;
    this.dashDirX = dx / len;
    this.dashDirY = dy / len;
    this.dashTimer = PLAYER_BALANCE.dashDuration;
    this.dashCooldown = PLAYER_BALANCE.dashCooldown;
    soundEngine.playDash();
    effects.spawnParticles(this.x, this.y, 10, '#22d3ee', 20, 65, 0.25, 2);
    return true;
  }

  onDashEvade(effects: EffectsManager): void {
    if (!this.isDashing || this.dashEvadeCount >= 3) return;
    this.dashEvadeCount++;
    const gain = this.dashEvadeCount === 1 ? 10 : 3;
    this.energy = Math.min(this.maxEnergy, this.energy + gain);
    this.dashEvadeFlashTimer = 0.22;
    if (this.dashEvadeCount === 1) {
      soundEngine.playJustEvade();
      effects.spawnShockwave(this.x, this.y, 24, '#fde047', 0.2, 1.5);
      effects.spawnParticles(this.x, this.y, 8, '#fde047', 22, 68, 0.24, 2);
      effects.spawnText(this.x, this.y - 12, 'EVADE +10', '#fde047');
    } else {
      effects.spawnParticles(this.x, this.y, 3, '#5eead4', 12, 40, 0.18, 1);
    }
  }

  update(
    dt: number,
    input: InputState,
    projectiles: ProjectileManager,
    effects: EffectsManager
  ): void {
    // Cooldowns & animation timers
    this.idleAnimTimer += dt;
    this.orbitPhase += dt;
    this.aimAngle = Math.atan2(input.mouseY - this.y, input.mouseX - this.x);
    const wasReflectCooling = this.reflectCooldown > 0;
    if (this.fireTimer > 0) this.fireTimer = Math.max(0, this.fireTimer - dt);
    if (this.castAnimTimer > 0) this.castAnimTimer = Math.max(0, this.castAnimTimer - dt);
    if (this.reflectBufferTimer > 0) this.reflectBufferTimer = Math.max(0, this.reflectBufferTimer - dt);
    if (this.dashBufferTimer > 0) this.dashBufferTimer = Math.max(0, this.dashBufferTimer - dt);
    if (this.dashEvadeFlashTimer > 0) this.dashEvadeFlashTimer = Math.max(0, this.dashEvadeFlashTimer - dt);
    if (this.reflectReadyFlashTimer > 0) {
      this.reflectReadyFlashTimer = Math.max(0, this.reflectReadyFlashTimer - dt);
    }
    if (this.reflectCooldown > 0) this.reflectCooldown = Math.max(0, this.reflectCooldown - dt);
    if (wasReflectCooling && this.reflectCooldown === 0) {
      this.reflectReadyFlashTimer = 0.28;
      soundEngine.playReflectReady();
      effects.spawnShockwave(this.x, this.y, 16, '#5eead4', 0.16, 1);
      effects.spawnParticles(this.x, this.y, 4, '#5eead4', 10, 26, 0.2, 1);
    }
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);

    // Consume buffered inputs as soon as cooldown expires
    if (this.reflectBufferTimer > 0 && this.reflectCooldown <= 0 && this.reflectTimer <= 0) {
      this.triggerReflect(effects);
    }
    if (this.dashBufferTimer > 0 && this.dashCooldown <= 0 && this.dashTimer <= 0) {
      this.triggerDash(input, effects);
    }

    if (this.energy >= this.maxEnergy && !this.ultimateReadyNotified) {
      this.ultimateReadyNotified = true;
      effects.spawnShockwave(this.x, this.y, 26, '#fde047', 0.24, 1.5);
      effects.spawnText(this.x, this.y - 14, 'Q READY!', '#fde047');
    } else if (this.energy < this.maxEnergy) {
      this.ultimateReadyNotified = false;
    }
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);

    // Update dash afterimages
    for (let i = this.dashAfterimages.length - 1; i >= 0; i--) {
      this.dashAfterimages[i].life -= dt;
      if (this.dashAfterimages[i].life <= 0) {
        this.dashAfterimages.splice(i, 1);
      }
    }

    // Check reflect window expiration (failed reflect sound if nothing reflected)
    if (this.reflectTimer > 0) {
      this.reflectTimer = Math.max(0, this.reflectTimer - dt);
      if (this.reflectTimer === 0 && !this.reflectHitAnyThisWindow) {
        soundEngine.playReflectFail();
      }
    }

    // Movement
    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.afterimageTimer -= dt;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 0.025;
        this.dashAfterimages.push({
          x: this.x,
          y: this.y,
          facingX: this.facingX,
          life: 0.16,
          maxLife: 0.16,
        });
      }
      this.x += this.dashDirX * this.dashSpeed * dt;
      this.y += this.dashDirY * this.dashSpeed * dt;
      if (Math.random() < 0.7) {
        effects.spawnParticles(this.x, this.y, 1, '#67e8f9', 5, 20, 0.16, 2);
      }
    } else {
      const mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        const nx = mx / len;
        const ny = my / len;
        this.lastMoveX = nx;
        this.lastMoveY = ny;
        this.x += nx * PLAYER_BALANCE.moveSpeed * dt;
        this.y += ny * PLAYER_BALANCE.moveSpeed * dt;
        this.isMoving = true;
        this.walkAnimTimer += dt;
        this.footstepDustTimer -= dt;
        if (this.footstepDustTimer <= 0) {
          this.footstepDustTimer = 0.16;
          effects.spawnParticles(this.x, this.y + 6, 1, '#475569', 6, 14, 0.22, 2);
        }
      } else {
        this.isMoving = false;
        this.footstepDustTimer = 0;
      }
    }

    // Clamp to arena
    const pad = 8;
    this.x = Math.max(ARENA_MARGIN_X + pad, Math.min(GAME_WIDTH - ARENA_MARGIN_X - pad, this.x));
    this.y = Math.max(
      ARENA_MARGIN_TOP + pad,
      Math.min(GAME_HEIGHT - ARENA_MARGIN_BOTTOM - pad, this.y)
    );

    // Aim facing
    this.facingX = input.mouseX >= this.x ? 1 : -1;

    // Basic Attack (launches from the floating mirror prism)
    if (input.shooting && this.fireTimer <= 0 && !this.isDashing) {
      this.fireTimer = PLAYER_BALANCE.basicFireCooldown;
      this.castAnimTimer = 0.09;
      const angle = Math.atan2(input.mouseY - this.y, input.mouseX - this.x);
      const muzzleX = this.x + Math.cos(angle) * 12;
      const muzzleY = this.y + Math.sin(angle) * 12;
      projectiles.spawn({
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(angle) * PLAYER_BALANCE.basicBulletSpeed,
        vy: Math.sin(angle) * PLAYER_BALANCE.basicBulletSpeed,
        owner: 'player',
        element: 'none',
        reflectable: false,
        damage: PLAYER_BALANCE.basicDamage,
        postureDamage: 0.6,
        life: 2.2,
        radius: 3,
      });
      effects.spawnParticles(muzzleX, muzzleY, 3, '#a5f3fc', 12, 34, 0.14, 1);
      soundEngine.playBasicAttack();
    }
  }

  takeDamage(effects: EffectsManager, shakeEnabled: boolean): boolean {
    if (this.isInvulnerable) return false;
    this.hp = Math.max(0, this.hp - 1);
    this.invulnTimer = PLAYER_BALANCE.hitInvulnDuration;
    this.hitFlashTimer = 0.16;
    soundEngine.playPlayerHit();
    if (this.hp === 1) {
      soundEngine.playLowHpWarning();
      effects.spawnText(this.x, this.y - 18, 'DANGER!', '#fca5a5');
    }
    effects.addShake(3.8, 0.22, shakeEnabled);
    effects.addScreenFlash('#ef4444', 0.22);
    effects.spawnParticles(this.x, this.y, 16, '#f87171', 25, 85, 0.38, 2);
    effects.spawnText(this.x, this.y - 10, '-1 HP', '#fca5a5');
    return true;
  }

  render(ctx: CanvasRenderingContext2D, sprites: SpriteBank, input: InputState): void {
    // Dash afterimages (glow brighter on Just Evade)
    const dashFrame = this.dashTimer < PLAYER_BALANCE.dashDuration * 0.5 ? 1 : 0;
    const ghostSprite =
      this.dashEvadeFlashTimer > 0
        ? sprites.playerFlash
        : sprites.playerDash[dashFrame % sprites.playerDash.length];
    for (const ghost of this.dashAfterimages) {
      const alpha = Math.max(0, (ghost.life / ghost.maxLife) * (this.dashEvadeFlashTimer > 0 ? 0.65 : 0.45));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(Math.round(ghost.x), Math.round(ghost.y));
      if (ghost.facingX < 0) ctx.scale(-1, 1);
      ctx.drawImage(ghostSprite, -8, -8);
      ctx.restore();
    }

    // Blink during hit invulnerability
    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 18) % 2 === 1 && !this.isDashing) {
      return;
    }

    // Reflect active aura with 3-stage expanding/snapping mirror bloom
    const reflectElapsed = PLAYER_BALANCE.reflectDuration - this.reflectTimer;
    if (this.isReflecting) {
      const bloomT = Math.min(1, reflectElapsed / 0.06);
      const shrinkT = this.reflectTimer < 0.05 ? this.reflectTimer / 0.05 : 1;
      const curRadius = Math.round(
        (17 + (PLAYER_BALANCE.reflectRadius - 17) * bloomT) * (0.86 + 0.14 * shrinkT)
      );
      const inParryPeak = reflectElapsed <= 0.085;

      ctx.save();
      ctx.fillStyle = inParryPeak ? 'rgba(103, 232, 249, 0.22)' : 'rgba(34, 211, 238, 0.14)';
      fillPixelCircle(ctx, this.x, this.y, curRadius);
      ctx.fillStyle = inParryPeak ? '#e0f2fe' : '#67e8f9';
      drawPixelCircle(ctx, this.x, this.y, curRadius, inParryPeak ? 2 : 1);

      if (inParryPeak) {
        ctx.fillStyle = '#fef08a';
        drawPixelCircle(ctx, this.x, this.y, Math.max(10, curRadius - 6), 1);
      }

      const spin = this.reflectTimer * 20;
      ctx.fillStyle = inParryPeak ? '#fef08a' : '#e0f2fe';
      for (let i = 0; i < 4; i++) {
        const a = spin + (i * Math.PI) / 2;
        const px = Math.round(this.x + Math.cos(a) * curRadius);
        const py = Math.round(this.y + Math.sin(a) * curRadius);
        ctx.fillRect(px - 1, py - 1, 2, 2);
      }
      ctx.restore();
    }

    // Choose sprite frame across expanded multi-frame animations
    let sprite = sprites.player[0];
    let shadowWidth = 10;
    let drawW = 16;
    let drawH = 16;
    if (this.hitFlashTimer > 0) {
      sprite = sprites.playerFlash;
      drawW = 18;
      drawH = 14;
    } else if (this.isDashing) {
      sprite = sprites.playerDash[dashFrame % sprites.playerDash.length];
      shadowWidth = 8;
      if (Math.abs(this.dashDirX) >= Math.abs(this.dashDirY)) {
        drawW = 18;
        drawH = 14;
      } else {
        drawW = 14;
        drawH = 18;
      }
    } else if (this.isReflecting) {
      const reflectFrame = Math.floor(this.reflectTimer * 18) % sprites.playerReflect.length;
      sprite = sprites.playerReflect[reflectFrame];
      shadowWidth = 12;
      if (reflectElapsed <= 0.06) {
        drawW = 18;
        drawH = 15;
      }
    } else if (this.isMoving) {
      const walkFrame = Math.floor(this.walkAnimTimer * 6.5) % sprites.playerWalk.length;
      sprite = sprites.playerWalk[walkFrame];
      shadowWidth = 10;
    } else if (this.castAnimTimer > 0) {
      const castFrame = this.castAnimTimer > 0.045 ? 0 : 1;
      sprite = sprites.playerCast[castFrame % sprites.playerCast.length];
    } else {
      const idleFrame = Math.floor(this.idleAnimTimer * 4.8) % sprites.player.length;
      sprite = sprites.player[idleFrame];
      shadowWidth = idleFrame === 1 || idleFrame === 2 ? 11 : 10;
    }

    const recoilX = this.hitFlashTimer > 0 ? -this.facingX : 0;

    // Dash speed streaks behind player
    if (this.isDashing) {
      ctx.save();
      for (let i = -1; i <= 1; i++) {
        const px = -this.dashDirY * i * 4;
        const py = this.dashDirX * i * 4;
        const sx = this.x + px - this.dashDirX * 5;
        const sy = this.y + py - this.dashDirY * 5;
        const ex = sx - this.dashDirX * (i === 0 ? 11 : 7);
        const ey = sy - this.dashDirY * (i === 0 ? 11 : 7);
        ctx.fillStyle = i === 0 ? '#e0f2fe' : '#22d3ee';
        ctx.globalAlpha = i === 0 ? 0.85 : 0.55;
        drawPixelLine(ctx, sx, sy, ex, ey, 1);
      }
      ctx.restore();
    }

    // Subtle player shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(Math.round(this.x - shadowWidth * 0.5), Math.round(this.y + 6), shadowWidth, 2);

    ctx.save();
    ctx.translate(Math.round(this.x + recoilX), Math.round(this.y));
    if (this.facingX < 0) {
      ctx.scale(-1, 1);
    }
    ctx.drawImage(sprite, -Math.round(drawW * 0.5), -Math.round(drawH * 0.5), drawW, drawH);
    ctx.restore();

    // Small pixel core hitbox dot so bullet-hell precision is crystal clear
    ctx.fillStyle = this.isInvulnerable ? '#ffffff' : '#67e8f9';
    ctx.fillRect(Math.round(this.x) - 1, Math.round(this.y) - 1, 2, 2);

    // Aim-tracking floating mirror focus & orbiting relic mote
    const aimA = Math.atan2(input.mouseY - this.y, input.mouseX - this.x);
    const reflectReady = this.reflectCooldown <= 0.01;
    const ultReady = this.energy >= this.maxEnergy;

    if (this.isReflecting) {
      // During Reflect, expand into spinning twin mirror arcs along the barrier perimeter
      const bloomT = Math.min(1, reflectElapsed / 0.06);
      const spin = this.reflectTimer * 22;
      const bladeR = Math.round(16 + (PLAYER_BALANCE.reflectRadius - 17) * bloomT);
      const bladeHalf = reflectElapsed <= 0.085 ? 3.2 : 2.4;
      for (let i = 0; i < 4; i++) {
        const a = spin + (i * Math.PI) / 2;
        const mx = this.x + Math.cos(a) * bladeR;
        const my = this.y + Math.sin(a) * bladeR;
        const tx = -Math.sin(a);
        const ty = Math.cos(a);
        ctx.fillStyle = '#082f49';
        drawPixelLine(ctx, mx - tx * bladeHalf, my - ty * bladeHalf, mx + tx * bladeHalf, my + ty * bladeHalf, 2);
        ctx.fillStyle = reflectElapsed <= 0.085 ? '#fef08a' : '#e0f2fe';
        drawPixelLine(
          ctx,
          mx - tx * (bladeHalf - 0.8),
          my - ty * (bladeHalf - 0.8),
          mx + tx * (bladeHalf - 0.8),
          my + ty * (bladeHalf - 0.8),
          1
        );
      }
    } else {
      // Orbiting primary mirror prism pointing along mouse aim (splits open on fire)
      const castOpen = this.castAnimTimer > 0 ? this.castAnimTimer / 0.09 : 0;
      const kickDist = castOpen * 2.2 + Math.sin(this.orbitPhase * 4.5) * 0.7;
      const mirrorDist = (this.isDashing ? 9 : 11.5) + kickDist;
      const mx = this.x + Math.cos(aimA) * mirrorDist;
      const my = this.y + Math.sin(aimA) * mirrorDist;
      const tx = -Math.sin(aimA);
      const ty = Math.cos(aimA);
      const fx = Math.cos(aimA);
      const fy = Math.sin(aimA);

      if (castOpen > 0.35) {
        // Split open into twin firing wings + bright star muzzle flash
        const split = 1.6 * castOpen;
        ctx.fillStyle = '#082f49';
        drawPixelLine(
          ctx,
          mx + tx * split - fx,
          my + ty * split - fy,
          mx + tx * (split + 2.2) - fx,
          my + ty * (split + 2.2) - fy,
          2
        );
        drawPixelLine(
          ctx,
          mx - tx * split - fx,
          my - ty * split - fy,
          mx - tx * (split + 2.2) - fx,
          my - ty * (split + 2.2) - fy,
          2
        );
        ctx.fillStyle = '#a5f3fc';
        drawPixelLine(ctx, mx + tx * split, my + ty * split, mx + tx * (split + 2), my + ty * (split + 2), 1);
        drawPixelLine(ctx, mx - tx * split, my - ty * split, mx - tx * (split + 2), my - ty * (split + 2), 1);
        const starX = Math.round(mx + fx * 2);
        const starY = Math.round(my + fy * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(starX - 1, starY, 3, 1);
        ctx.fillRect(starX, starY - 1, 1, 3);
      } else {
        const readyFlash = this.reflectReadyFlashTimer > 0;
        const wingSpan = readyFlash ? 3.0 : 2.2;
        ctx.fillStyle = '#082f49';
        drawPixelLine(
          ctx,
          mx - tx * (wingSpan + 0.3) - fx,
          my - ty * (wingSpan + 0.3) - fy,
          mx + tx * (wingSpan + 0.3) - fx,
          my + ty * (wingSpan + 0.3) - fy,
          2
        );
        ctx.fillStyle =
          readyFlash
            ? '#fef08a'
            : this.castAnimTimer > 0
            ? '#ffffff'
            : ultReady
            ? '#fde047'
            : reflectReady
            ? '#67e8f9'
            : '#64748b';
        drawPixelLine(ctx, mx - tx * wingSpan, my - ty * wingSpan, mx + tx * wingSpan, my + ty * wingSpan, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(mx), Math.round(my), 1, 1);
      }

      // Secondary counter-orbiting 2x2 crystal mote around the player
      const secAngle = aimA + Math.PI + Math.sin(this.orbitPhase * 2.6) * 0.55;
      const sx = Math.round(this.x + Math.cos(secAngle) * 11);
      const sy = Math.round(this.y + Math.sin(secAngle) * 11);
      ctx.fillStyle =
        this.reflectReadyFlashTimer > 0
          ? '#fef08a'
          : ultReady
          ? '#fde047'
          : reflectReady
          ? '#5eead4'
          : '#475569';
      ctx.fillRect(sx - 1, sy - 1, 2, 2);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(sx, sy, 1, 1);
    }

    // Subtle reactive pixel aim reticle at mouse cursor
    const rx = Math.round(input.mouseX);
    const ry = Math.round(input.mouseY);
    const kick = this.castAnimTimer > 0 ? 1 : 0;
    ctx.fillStyle =
      this.reflectReadyFlashTimer > 0
        ? '#fef08a'
        : reflectReady
        ? '#5eead4'
        : '#64748b';
    ctx.fillRect(rx - 4 - kick, ry, 2, 1);
    ctx.fillRect(rx + 3 + kick, ry, 2, 1);
    ctx.fillRect(rx, ry - 4 - kick, 1, 2);
    ctx.fillRect(rx, ry + 3 + kick, 1, 2);
    if (ultReady) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(rx - 3, ry - 3, 1, 1);
      ctx.fillRect(rx + 3, ry - 3, 1, 1);
      ctx.fillRect(rx - 3, ry + 3, 1, 1);
      ctx.fillRect(rx + 3, ry + 3, 1, 1);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(rx, ry, 1, 1);
  }
}
