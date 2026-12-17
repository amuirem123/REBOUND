import { GAME_WIDTH } from './types';
import { SpriteBank } from './sprites';
import { ProjectileManager } from './projectile';
import { EffectsManager } from './effects';
import { Player } from './player';
import { soundEngine } from './audio';
import { drawPixelCircle } from './pixelDraw';

export type TutorialStepIndex = 0 | 1 | 2 | 3 | 4 | 5;

export class TutorialSession {
  x = GAME_WIDTH / 2;
  y = 96;
  radius = 14;

  step: TutorialStepIndex = 0;
  moveAccum = 0;
  shotHits = 0;
  dashCount = 0;
  reflectHits = 0;
  ultUsed = false;

  hitFlashTimer = 0;
  chargeTimer = 0;
  fireTimer = 0.9;
  freePatternIndex = 0;

  private stepAdvanceCooldown = 0;

  reset(): void {
    this.x = GAME_WIDTH / 2;
    this.y = 96;
    this.step = 0;
    this.moveAccum = 0;
    this.shotHits = 0;
    this.dashCount = 0;
    this.reflectHits = 0;
    this.ultUsed = false;
    this.hitFlashTimer = 0;
    this.chargeTimer = 0;
    this.fireTimer = 0.9;
    this.freePatternIndex = 0;
    this.stepAdvanceCooldown = 0;
  }

  get progressText(): string {
    switch (this.step) {
      case 0:
        return `${Math.min(100, Math.round((this.moveAccum / 0.55) * 100))}%`;
      case 1:
        return `${Math.min(3, this.shotHits)}/3`;
      case 2:
        return `${Math.min(1, this.dashCount)}/1`;
      case 3:
        return `${Math.min(2, this.reflectHits)}/2`;
      case 4:
        return this.ultUsed ? '1/1' : '0/1';
      default:
        return '완료';
    }
  }

  private advanceStep(nextStep: TutorialStepIndex, label: string, effects: EffectsManager): void {
    this.step = nextStep;
    this.stepAdvanceCooldown = 0.45;
    this.chargeTimer = 0;
    this.fireTimer = 0.75;
    soundEngine.playReflectSuccess(2);
    effects.spawnShockwave(this.x, this.y, 44, '#5eead4', 0.35, 2);
    effects.spawnParticles(this.x, this.y, 18, '#5eead4', 25, 85, 0.38, 2);
    effects.spawnText(this.x, this.y + 26, label, '#5eead4');
  }

  onBulletEvaded(): void {
    if (this.step === 2) {
      this.dashCount++;
    }
  }

  onTurretHit(isReflected: boolean, effects: EffectsManager): void {
    this.hitFlashTimer = 0.08;
    soundEngine.playBossHit(isReflected, false);

    if (isReflected) {
      effects.spawnText(this.x, this.y + 22, 'REFLECT HIT!', '#67e8f9');
      if (this.step === 3) {
        this.reflectHits++;
      }
    } else {
      if (this.step === 1) {
        this.shotHits++;
        effects.spawnText(this.x, this.y + 22, `HIT ${Math.min(3, this.shotHits)}/3`, '#a5f3fc');
      }
    }
  }

  onUltimateUsed(effects: EffectsManager): void {
    this.hitFlashTimer = 0.14;
    if (this.step === 4) {
      this.ultUsed = true;
      this.advanceStep(5, 'TRAINING COMPLETE!', effects);
      soundEngine.playPhaseTransition();
    }
  }

  update(
    dt: number,
    player: Player,
    projectiles: ProjectileManager,
    effects: EffectsManager
  ): void {
    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    if (this.stepAdvanceCooldown > 0) {
      this.stepAdvanceCooldown = Math.max(0, this.stepAdvanceCooldown - dt);
      return;
    }

    // Step 0: WASD movement
    if (this.step === 0) {
      if (player.isMoving) {
        this.moveAccum += dt;
      }
      if (this.moveAccum >= 0.55) {
        this.advanceStep(1, 'STEP 2 · 공격!', effects);
      }
      return;
    }

    // Step 1: Basic attack (shoot turret 3 times)
    if (this.step === 1) {
      if (this.shotHits >= 3) {
        this.advanceStep(2, 'STEP 3 · 회피!', effects);
      }
      return;
    }

    // Step 2: Shift Dash through unreflectable crimson bullets
    if (this.step === 2) {
      if (player.dashCooldown > 0.85) {
        player.dashCooldown = 0.85;
      }
      if (this.dashCount >= 1) {
        this.advanceStep(3, 'STEP 4 · 반사!', effects);
        return;
      }
      this.updateTurretFire(dt, player, projectiles, false, 1.15);
      return;
    }

    // Step 3: Space Reflect cyan bullets back at the turret (shorten cooldown in tutorial for smooth practice)
    if (this.step === 3) {
      if (player.reflectCooldown > 1.0) {
        player.reflectCooldown = 1.0;
      }
      if (this.reflectHits >= 2) {
        player.energy = player.maxEnergy;
        this.advanceStep(4, 'STEP 5 · Q 궁극기!', effects);
        return;
      }
      this.updateTurretFire(dt, player, projectiles, true, 1.15);
      return;
    }

    // Step 4: Q Ultimate (keep mana topped up & emit gentle reflectable rings to absorb)
    if (this.step === 4) {
      if (player.energy < player.maxEnergy) {
        player.energy = player.maxEnergy;
      }
      this.fireTimer -= dt;
      if (this.fireTimer <= 0) {
        this.fireTimer = 1.45;
        this.chargeTimer = 0.24;
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI * 2 * i) / 6 + 0.25;
          projectiles.spawn({
            x: this.x,
            y: this.y,
            vx: Math.cos(a) * 86,
            vy: Math.sin(a) * 86,
            owner: 'enemy',
            element: 'none',
            reflectable: true,
          });
        }
        soundEngine.playEnemyFire();
      }
      if (this.chargeTimer > 0) this.chargeTimer = Math.max(0, this.chargeTimer - dt);
      return;
    }

    // Step 5: Free Practice Sandbox (alternates reflectable & unreflectable shots, regenerates mana)
    if (player.energy < player.maxEnergy) {
      player.energy = Math.min(player.maxEnergy, player.energy + dt * 16);
    }
    if (player.reflectCooldown > 1.3) {
      player.reflectCooldown = 1.3;
    }
    this.fireTimer -= dt;
    if (this.chargeTimer > 0) this.chargeTimer = Math.max(0, this.chargeTimer - dt);
    if (this.fireTimer <= 0) {
      this.fireTimer = 1.25;
      this.chargeTimer = 0.22;
      this.freePatternIndex++;
      const reflectable = this.freePatternIndex % 3 !== 0;
      const baseAngle = Math.atan2(player.y - this.y, player.x - this.x);
      for (const offset of [-0.18, 0, 0.18]) {
        const a = baseAngle + offset;
        projectiles.spawn({
          x: this.x,
          y: this.y,
          vx: Math.cos(a) * (reflectable ? 105 : 112),
          vy: Math.sin(a) * (reflectable ? 105 : 112),
          owner: 'enemy',
          element: reflectable ? 'none' : 'none',
          reflectable,
        });
      }
      soundEngine.playEnemyFire();
    }
  }

  private updateTurretFire(
    dt: number,
    player: Player,
    projectiles: ProjectileManager,
    reflectable: boolean,
    interval: number
  ): void {
    if (this.chargeTimer > 0) {
      this.chargeTimer = Math.max(0, this.chargeTimer - dt);
    }
    this.fireTimer -= dt;
    if (this.fireTimer <= 0) {
      this.fireTimer = interval;
      this.chargeTimer = 0.22;
      const baseAngle = Math.atan2(player.y - this.y, player.x - this.x);
      const offsets = reflectable ? [0] : [-0.22, 0, 0.22];
      for (const offset of offsets) {
        const a = baseAngle + offset;
        projectiles.spawn({
          x: this.x,
          y: this.y,
          vx: Math.cos(a) * (reflectable ? 98 : 108),
          vy: Math.sin(a) * (reflectable ? 98 : 108),
          owner: 'enemy',
          element: 'none',
          reflectable,
        });
      }
      soundEngine.playEnemyFire();
    }
  }

  render(ctx: CanvasRenderingContext2D, sprites: SpriteBank, time: number): void {
    const bank = sprites.tutorialTurret;
    const sprite =
      this.hitFlashTimer > 0
        ? bank.flash
        : this.chargeTimer > 0
        ? bank.charge
        : bank.idle[Math.floor(time * 3.8) % bank.idle.length];

    const sx = Math.round(this.x);
    const sy = Math.round(this.y);

    // Pedestal shadow & rune circle
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(sx - 10, sy + 9, 20, 4);

    ctx.save();
    ctx.fillStyle = this.step === 2 ? '#fb7185' : '#5eead4';
    ctx.globalAlpha = 0.32;
    drawPixelCircle(ctx, sx, sy + 3, 18, 1);
    for (let i = 0; i < 4; i++) {
      const a = time * 1.4 + (Math.PI * i) / 2;
      ctx.fillRect(Math.round(sx + Math.cos(a) * 18) - 1, Math.round(sy + 3 + Math.sin(a) * 18) - 1, 2, 2);
    }
    ctx.restore();

    const bob = this.chargeTimer > 0 ? 0 : Math.round(Math.sin(time * 3.2) * 0.6);
    ctx.drawImage(sprite, sx - Math.round(sprite.width * 0.5), sy - Math.round(sprite.height * 0.5) + bob);
  }
}
