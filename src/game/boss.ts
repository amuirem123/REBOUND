import {
  ARENA_MARGIN_BOTTOM,
  ARENA_MARGIN_TOP,
  ARENA_MARGIN_X,
  BossConfig,
  BulletElement,
  GAME_HEIGHT,
  GAME_WIDTH,
} from './types';
import { BOSS_STAGES } from './stages';
import { SpriteBank } from './sprites';
import { ProjectileManager } from './projectile';
import { EffectsManager } from './effects';
import { soundEngine } from './audio';
import { drawPixelCircle, drawPixelLine, drawPixelPolygon, fillPixelCircle } from './pixelDraw';

interface PendingAction {
  timer: number;
  fn: () => void;
}

interface DeathShard {
  sx: number;
  sy: number;
  size: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  delay: number;
  life: number;
  maxLife: number;
}

export class Boss {
  config: BossConfig;
  x = GAME_WIDTH / 2;
  y = 76;
  vx = 0;
  vy = 0;
  radius = 15;

  hp: number;
  maxHp: number;
  posture = 0;
  maxPosture: number;

  phase = 1;
  maxPhases = 2;

  hitFlashTimer = 0;
  groggyTimer = 0;
  slowTimer = 0;
  phaseTransitionTimer = 0;
  shroudTimer = 0;
  mirrorStanceTimer = 0;
  attackAnimTimer = 0;
  deathTimer = 0;
  isDead = false;

  private aiTimer = 1.0;
  private patternIndex = 0;
  private moveTime = 0;
  private spiralAngle = 0;
  private dashTimer = 0;
  private windupLockTimer = 0;
  private dashVx = 0;
  private dashVy = 0;
  private dashAfterimageTimer = 0;
  private deathBurstTimer = 0;
  private fireChargeTimer = 0;
  private fireChargeMax = 0.22;
  private fireChargeColor = '#ffffff';
  private aimX = GAME_WIDTH / 2;
  private aimY = GAME_HEIGHT - 62;
  private static readonly DEATH_DURATION = 1.15;
  private dashAfterimages: { x: number; y: number; life: number; maxLife: number }[] = [];
  private deathShards: DeathShard[] = [];
  private deathShardsBuilt = false;
  private pendingActions: PendingAction[] = [];
  private onBanner?: (text: string) => void;

  constructor(bossId: number, onBanner?: (text: string) => void) {
    this.config = BOSS_STAGES[bossId] ?? BOSS_STAGES[0];
    this.maxHp = this.config.maxHp;
    this.hp = this.maxHp;
    this.maxPosture = this.config.maxPosture;
    this.maxPhases = this.config.id === 3 ? 3 : 2;
    this.onBanner = onBanner;
  }

  get isGroggy(): boolean {
    return this.groggyTimer > 0;
  }

  get isShroudActive(): boolean {
    return this.shroudTimer > 0;
  }

  get isMirrorStance(): boolean {
    return this.mirrorStanceTimer > 0;
  }

  get isSlowed(): boolean {
    return this.slowTimer > 0;
  }

  private clampArena(): void {
    const pad = 20;
    this.x = Math.max(ARENA_MARGIN_X + pad, Math.min(GAME_WIDTH - ARENA_MARGIN_X - pad, this.x));
    this.y = Math.max(
      ARENA_MARGIN_TOP + pad,
      Math.min(GAME_HEIGHT - ARENA_MARGIN_BOTTOM - pad, this.y)
    );
  }

  takeDamage(
    rawDamage: number,
    postureDamage: number,
    isReflected: boolean,
    element: BulletElement,
    fromMirrorSplit: boolean | undefined,
    projectiles: ProjectileManager,
    effects: EffectsManager,
    shakeEnabled: boolean,
    playerX: number,
    playerY: number
  ): { appliedDamage: number; absorbed: boolean; mirrored: boolean } {
    if (this.isDead || this.phaseTransitionTimer > 0) {
      return { appliedDamage: 0, absorbed: false, mirrored: false };
    }

    // Boss 3: Bullet-Absorbing Shroud nullifies reflected & basic shots while active
    if (this.isShroudActive) {
      effects.spawnParticles(this.x, this.y, 6, '#c084fc', 20, 60, 0.25, 2);
      effects.spawnText(this.x, this.y - 18, 'ABSORBED', '#d8b4fe');
      soundEngine.playBulletImpact();
      return { appliedDamage: 0, absorbed: true, mirrored: false };
    }

    // Boss 4 Phase 2: Mirror Stance catches reflected bullets and splits them back!
    if (this.isMirrorStance && isReflected && !fromMirrorSplit) {
      effects.spawnShockwave(this.x, this.y, 28, '#67e8f9', 0.24, 2);
      effects.spawnText(this.x, this.y - 20, 'MIRROR COUNTER!', '#67e8f9');
      soundEngine.playReflectSuccess(2);
      const baseAngle = Math.atan2(playerY - this.y, playerX - this.x);
      for (const offset of [-0.28, 0, 0.28]) {
        const a = baseAngle + offset;
        projectiles.spawn({
          x: this.x + Math.cos(a) * 14,
          y: this.y + Math.sin(a) * 14,
          vx: Math.cos(a) * 155,
          vy: Math.sin(a) * 155,
          owner: 'enemy',
          element: 'none',
          reflectable: true,
          damage: 1,
          life: 4.5,
          fromMirrorSplit: true,
        });
      }
      return { appliedDamage: 0, absorbed: false, mirrored: true };
    }

    // Groggy vulnerability multiplier (1.35x)
    let dmg = this.isGroggy ? rawDamage * 1.35 : rawDamage;

    // Elemental reflection bonuses
    if (isReflected) {
      if (element === 'fire') {
        dmg += 1;
        effects.spawnShockwave(this.x, this.y, 34, '#fb923c', 0.25, 2);
        effects.spawnParticles(this.x, this.y, 16, '#f97316', 35, 110, 0.35, 2);
        effects.spawnText(this.x + 10, this.y - 20, 'BLAST +1!', '#fdba74');
      } else if (element === 'ice') {
        this.slowTimer = 3.2;
        effects.spawnParticles(this.x, this.y, 12, '#38bdf8', 20, 75, 0.32, 2);
        effects.spawnText(this.x + 10, this.y - 20, 'CHILLED!', '#7dd3fc');
      } else if (element === 'lightning') {
        effects.spawnParticles(this.x, this.y, 14, '#facc15', 30, 100, 0.3, 2);
        effects.spawnText(this.x + 10, this.y - 20, 'STAGGER++', '#fde047');
      }
    }

    const wasGroggy = this.isGroggy;
    const finalDmg = Math.round(dmg * 10) / 10;
    this.hp = Math.max(0, this.hp - finalDmg);
    this.hitFlashTimer = 0.08;
    soundEngine.playBossHit(isReflected, wasGroggy);

    if (isReflected) {
      const dmgLabel = Number.isInteger(finalDmg) ? `${finalDmg}` : finalDmg.toFixed(1);
      effects.spawnText(
        this.x,
        this.y - 16,
        wasGroggy ? `CRIT -${dmgLabel}!` : `-${dmgLabel}`,
        wasGroggy ? '#fde047' : '#67e8f9'
      );
    }

    // Posture accumulation (only when not already groggy)
    if (!this.isGroggy) {
      this.posture += postureDamage;
      if (this.posture >= this.maxPosture) {
        this.posture = this.maxPosture;
        this.groggyTimer = 2.8;
        this.dashTimer = 0;
        this.windupLockTimer = 0;
        this.fireChargeTimer = 0;
        this.pendingActions.length = 0;
        this.shroudTimer = 0;
        this.mirrorStanceTimer = 0;
        soundEngine.playBossStagger();
        effects.spawnShockwave(this.x, this.y, 48, '#facc15', 0.35, 2.5);
        effects.addShake(3.2, 0.2, shakeEnabled);
        effects.spawnText(this.x, this.y - 24, 'STAGGERED!', '#fde047');
      }
    }

    // Check phase transitions
    this.checkPhaseTransition(projectiles, effects, shakeEnabled);

    // Check death
    if (this.hp <= 0 && !this.isDead) {
      this.isDead = true;
      this.deathTimer = Boss.DEATH_DURATION;
      this.deathShards = [];
      this.deathShardsBuilt = false;
      this.pendingActions.length = 0;
      this.dashTimer = 0;
      this.windupLockTimer = 0;
      this.fireChargeTimer = 0;
      this.shroudTimer = 0;
      this.mirrorStanceTimer = 0;
      projectiles.clear();
      effects.hazards.length = 0;
      effects.telegraphs.length = 0;
      soundEngine.playBossDeath();
      effects.addShake(4.4, 0.5, shakeEnabled);
      effects.addScreenFlash('#f8fafc', 0.48);
      effects.spawnShockwave(this.x, this.y, 98, '#ffffff', 0.48, 3);
      effects.spawnShockwave(this.x, this.y, 76, this.config.accentColor, 0.56, 2);
      effects.spawnParticles(this.x, this.y, 44, this.config.accentColor, 35, 145, 0.72, 3);
      effects.spawnParticles(this.x, this.y, 20, '#f8fafc', 25, 110, 0.55, 2);
    }

    return { appliedDamage: finalDmg, absorbed: false, mirrored: false };
  }

  private checkPhaseTransition(
    projectiles: ProjectileManager,
    effects: EffectsManager,
    shakeEnabled: boolean
  ): void {
    const ratio = this.hp / this.maxHp;
    let nextPhase = this.phase;
    if (this.config.id === 3) {
      if (this.phase === 1 && ratio <= 0.66) nextPhase = 2;
      else if (this.phase === 2 && ratio <= 0.33) nextPhase = 3;
    } else {
      if (this.phase === 1 && ratio <= 0.55) nextPhase = 2;
    }

    if (nextPhase !== this.phase && this.hp > 0) {
      this.phase = nextPhase;
      this.phaseTransitionTimer = 0.85;
      this.aiTimer = 0.9;
      this.dashTimer = 0;
      this.windupLockTimer = 0;
      this.fireChargeTimer = 0;
      this.pendingActions.length = 0;
      this.shroudTimer = 0;
      this.mirrorStanceTimer = 0;
      // Clear enemy bullets on phase transition for fair reset
      for (let i = projectiles.bullets.length - 1; i >= 0; i--) {
        if (projectiles.bullets[i].owner === 'enemy') {
          effects.spawnParticles(
            projectiles.bullets[i].x,
            projectiles.bullets[i].y,
            2,
            this.config.accentColor,
            10,
            30,
            0.2,
            1
          );
          projectiles.bullets.splice(i, 1);
        }
      }
      soundEngine.playPhaseTransition();
      soundEngine.setBgmPhase(this.phase);
      effects.spawnShockwave(this.x, this.y, 76, this.config.accentColor, 0.4, 2.5);
      effects.spawnParticles(this.x, this.y, 26, this.config.accentColor, 35, 120, 0.45, 2);
      effects.addShake(3.4, 0.25, shakeEnabled);
      this.onBanner?.(`PHASE ${this.phase} — ${this.config.name}의 기세가 격렬해집니다`);
    }
  }

  update(
    dt: number,
    playerX: number,
    playerY: number,
    projectiles: ProjectileManager,
    effects: EffectsManager
  ): void {
    this.aimX = playerX;
    this.aimY = playerY;
    // Update boss dash afterimages
    for (let i = this.dashAfterimages.length - 1; i >= 0; i--) {
      this.dashAfterimages[i].life -= dt;
      if (this.dashAfterimages[i].life <= 0) {
        this.dashAfterimages.splice(i, 1);
      }
    }

    if (this.isDead) {
      this.deathTimer = Math.max(0, this.deathTimer - dt);
      this.deathBurstTimer -= dt;
      if (this.deathTimer > 0 && this.deathBurstTimer <= 0) {
        this.deathBurstTimer = 0.18;
        const bx = this.x + (Math.random() - 0.5) * 22;
        const by = this.y + (Math.random() - 0.5) * 22;
        effects.spawnShockwave(bx, by, 28, this.config.accentColor, 0.24, 1.5);
        effects.spawnParticles(bx, by, 7, '#f8fafc', 25, 95, 0.35, 2);
      }
      for (let i = this.deathShards.length - 1; i >= 0; i--) {
        const s = this.deathShards[i];
        if (s.delay > 0) {
          s.delay = Math.max(0, s.delay - dt);
          continue;
        }
        s.life -= dt;
        if (s.life <= 0) {
          this.deathShards.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const drag = Math.pow(0.93, dt * 60);
        s.vx *= drag;
        s.vy *= drag;
      }
      if (this.deathTimer > 0 && Math.random() < 0.4) {
        effects.spawnParticles(
          this.x + (Math.random() - 0.5) * 24,
          this.y + (Math.random() - 0.5) * 24,
          2,
          this.config.accentColor,
          20,
          75,
          0.35,
          2
        );
      }
      return;
    }

    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);
    if (this.shroudTimer > 0) this.shroudTimer = Math.max(0, this.shroudTimer - dt);
    if (this.mirrorStanceTimer > 0) this.mirrorStanceTimer = Math.max(0, this.mirrorStanceTimer - dt);
    if (this.attackAnimTimer > 0) this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dt);
    if (this.fireChargeTimer > 0) this.fireChargeTimer = Math.max(0, this.fireChargeTimer - dt);
    if (this.windupLockTimer > 0) {
      this.windupLockTimer = Math.max(0, this.windupLockTimer - dt);
      if (Math.random() < 0.4) {
        const a = Math.random() * Math.PI * 2;
        const r = 18;
        effects.spawnParticles(
          this.x + Math.cos(a) * r,
          this.y + Math.sin(a) * r,
          1,
          this.config.accentColor,
          4,
          14,
          0.18,
          1
        );
      }
    }
    if (this.phaseTransitionTimer > 0) {
      this.phaseTransitionTimer = Math.max(0, this.phaseTransitionTimer - dt);
      return;
    }

    // Groggy state
    if (this.groggyTimer > 0) {
      this.groggyTimer = Math.max(0, this.groggyTimer - dt);
      if (Math.random() < 0.2) {
        effects.spawnParticles(this.x, this.y - 12, 1, '#fde047', 10, 30, 0.25, 2);
      }
      if (this.groggyTimer === 0) {
        this.posture = 0;
        this.aiTimer = 0.45;
      }
      return;
    }

    const speedFactor = this.isSlowed ? 0.55 : 1.0;
    this.moveTime += dt * speedFactor;

    // Pending telegraphed actions
    for (let i = this.pendingActions.length - 1; i >= 0; i--) {
      this.pendingActions[i].timer -= dt;
      if (this.pendingActions[i].timer <= 0) {
        const fn = this.pendingActions[i].fn;
        this.pendingActions.splice(i, 1);
        fn();
      }
    }

    // Dash movement override (paused during telegraphed wind-up so telegraphs stay aligned)
    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.dashAfterimageTimer -= dt;
      if (this.dashAfterimageTimer <= 0) {
        this.dashAfterimageTimer = 0.036;
        this.dashAfterimages.push({
          x: this.x,
          y: this.y,
          life: 0.2,
          maxLife: 0.2,
        });
      }
      this.x += this.dashVx * dt * speedFactor;
      this.y += this.dashVy * dt * speedFactor;
      this.clampArena();
      if (Math.random() < 0.65) {
        effects.spawnParticles(this.x, this.y, 1, this.config.accentColor, 8, 28, 0.22, 2);
      }
    } else if (this.windupLockTimer <= 0) {
      this.updateMovement(dt * speedFactor, playerX, playerY);
    }

    // Pattern scheduler (brisker cadence across phases for tighter combat pressure)
    const paceMult = this.phase >= 3 ? 1.22 : this.phase >= 2 ? 1.15 : 1.08;
    this.aiTimer -= dt * paceMult * (this.isSlowed ? 0.72 : 1.0);
    if (this.aiTimer <= 0 && this.dashTimer <= 0 && this.windupLockTimer <= 0) {
      this.executeNextPattern(playerX, playerY, projectiles, effects);
    }
  }

  private updateMovement(dt: number, playerX: number, playerY: number): void {
    const cx = GAME_WIDTH / 2;
    const cy = 92;

    if (this.config.id === 0) {
      // Ashen Warden stalks toward medium range
      const dx = playerX - this.x;
      const dy = playerY - this.y;
      const dist = Math.hypot(dx, dy) || 1;
      const desired = 96;
      const strafe = Math.sin(this.moveTime * 1.4) * 28;
      const dirX = dx / dist;
      const dirY = dy / dist;
      const radialPush = dist > desired + 12 ? 36 : dist < desired - 18 ? -24 : 0;
      this.x += (dirX * radialPush - dirY * strafe) * dt;
      this.y += (dirY * radialPush + dirX * strafe) * dt;
    } else if (this.config.id === 1) {
      // Frost Witch glides in wide upper arcs
      const tx = cx + Math.sin(this.moveTime * 0.9) * 125;
      const ty = 78 + Math.cos(this.moveTime * 1.3) * 24;
      this.x += (tx - this.x) * 2.2 * dt;
      this.y += (ty - this.y) * 2.2 * dt;
    } else if (this.config.id === 2) {
      // Abyssal Watcher hovers calmly in figure-8 near upper-center
      const tx = cx + Math.sin(this.moveTime * 0.65) * 90;
      const ty = cy + Math.sin(this.moveTime * 1.3) * 22;
      this.x += (tx - this.x) * 1.6 * dt;
      this.y += (ty - this.y) * 1.6 * dt;
    } else {
      // Mirror King glides with regal precision
      const tx = cx + Math.sin(this.moveTime * 1.1) * 110;
      const ty = 86 + Math.cos(this.moveTime * 0.8) * 26;
      this.x += (tx - this.x) * 2.4 * dt;
      this.y += (ty - this.y) * 2.4 * dt;
    }
    this.clampArena();
  }

  private startFireCharge(duration = 0.22, unreflectable = false): void {
    this.fireChargeTimer = duration;
    this.fireChargeMax = duration;
    this.fireChargeColor = unreflectable ? '#fb7185' : this.config.accentColor;
    this.attackAnimTimer = Math.max(this.attackAnimTimer, duration + 0.14);
  }

  private schedule(delay: number, fn: () => void): void {
    this.pendingActions.push({
      timer: delay,
      fn: () => {
        this.attackAnimTimer = Math.max(this.attackAnimTimer, 0.35);
        fn();
      },
    });
  }

  private executeNextPattern(
    playerX: number,
    playerY: number,
    projectiles: ProjectileManager,
    effects: EffectsManager
  ): void {
    const id = this.config.id;
    const p = this.patternIndex;
    this.patternIndex++;
    this.attackAnimTimer = 0.45;

    if (id === 0) {
      this.runWardenPattern(p % 4, playerX, playerY, projectiles, effects);
    } else if (id === 1) {
      this.runWitchPattern(p % 4, playerX, playerY, projectiles, effects);
    } else if (id === 2) {
      this.runWatcherPattern(p % 4, playerX, playerY, projectiles, effects);
    } else {
      this.runMirrorKingPattern(p, playerX, playerY, projectiles, effects);
    }
  }

  // ============================================================
  // BOSS 1: ASHEN WARDEN (잿불의 수호자)
  // ============================================================
  private runWardenPattern(
    slot: number,
    playerX: number,
    playerY: number,
    projectiles: ProjectileManager,
    effects: EffectsManager
  ): void {
    const p2 = this.phase >= 2;
    if (slot === 0) {
      // Aimed fireballs burst (with pre-fire glint cue)
      this.startFireCharge(0.22);
      const count = p2 ? 4 : 3;
      for (let i = 0; i < count; i++) {
        this.schedule(0.22 + i * 0.24, () => {
          if (this.isDead || this.isGroggy) return;
          const a = Math.atan2(playerY - this.y, playerX - this.x);
          const spd = p2 ? 132 : 114;
          projectiles.spawn({
            x: this.x,
            y: this.y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            owner: 'enemy',
            element: 'fire',
            reflectable: true,
          });
          soundEngine.playEnemyFire();
        });
      }
      this.aiTimer = p2 ? 1.7 : 2.0;
    } else if (slot === 1) {
      // Fan ember barrage (with pre-fire glint cue)
      this.startFireCharge(0.22);
      this.schedule(0.22, () => {
        if (this.isDead || this.isGroggy) return;
        const ways = p2 ? 7 : 5;
        const spread = p2 ? 1.35 : 1.05;
        const base = Math.atan2(playerY - this.y, playerX - this.x);
        for (let i = 0; i < ways; i++) {
          const a = base - spread / 2 + (spread * i) / (ways - 1);
          projectiles.spawn({
            x: this.x,
            y: this.y,
            vx: Math.cos(a) * (p2 ? 115 : 100),
            vy: Math.sin(a) * (p2 ? 115 : 100),
            owner: 'enemy',
            element: 'fire',
            motion: 'spread',
            reflectable: true,
          });
        }
        soundEngine.playEnemyFire();
      });
      this.aiTimer = p2 ? 1.65 : 1.9;
    } else if (slot === 2) {
      // Telegraphed Flame Sword Charge (unreflectable)
      const originX = this.x;
      const originY = this.y;
      const angle = Math.atan2(playerY - originY, playerX - originX);
      const dist = 135;
      const tx = Math.max(ARENA_MARGIN_X + 20, Math.min(GAME_WIDTH - ARENA_MARGIN_X - 20, originX + Math.cos(angle) * dist));
      const ty = Math.max(ARENA_MARGIN_TOP + 20, Math.min(GAME_HEIGHT - ARENA_MARGIN_BOTTOM - 20, originY + Math.sin(angle) * dist));
      this.windupLockTimer = 0.72;
      effects.telegraphs.push({
        kind: 'line',
        x: originX,
        y: originY,
        x2: tx,
        y2: ty,
        radius: 12,
        width: 14,
        timer: 0.72,
        duration: 0.72,
        color: '#f97316',
      });
      this.schedule(0.72, () => {
        if (this.isDead || this.isGroggy) return;
        this.x = originX;
        this.y = originY;
        const dx = tx - originX;
        const dy = ty - originY;
        const dur = 0.32;
        this.dashTimer = dur;
        this.dashVx = dx / dur;
        this.dashVy = dy / dur;
        soundEngine.playDash();
        // Leave unreflectable ember spikes behind
        for (let s = 0; s < (p2 ? 4 : 3); s++) {
          this.schedule(s * 0.08, () => {
            if (this.isDead || this.isGroggy) return;
            const perp = angle + Math.PI / 2;
            const sign = s % 2 === 0 ? 1 : -1;
            projectiles.spawn({
              x: this.x,
              y: this.y,
              vx: Math.cos(perp) * 42 * sign,
              vy: Math.sin(perp) * 42 * sign,
              owner: 'enemy',
              element: 'fire',
              reflectable: false,
              life: 2.2,
            });
          });
        }
      });
      this.aiTimer = 1.9;
    } else {
      // Wide Flame Shockwave (unreflectable ring) + outer reflectable orbs
      const originX = this.x;
      const originY = this.y;
      const maxR = p2 ? 105 : 88;
      this.windupLockTimer = 0.8;
      effects.telegraphs.push({
        kind: 'ring',
        x: originX,
        y: originY,
        radius: maxR,
        timer: 0.8,
        duration: 0.8,
        color: '#ef4444',
      });
      this.schedule(0.8, () => {
        if (this.isDead || this.isGroggy) return;
        effects.hazards.push({
          kind: 'shockwave_ring',
          x: originX,
          y: originY,
          radius: 14,
          maxRadius: maxR,
          width: 7,
          life: 0.45,
          maxLife: 0.45,
          color: '#f97316',
          damageAppliedToPlayer: false,
        });
        soundEngine.playPhaseTransition();
        // Also emit 6 reflectable fire orbs outward
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI * 2 * i) / 6 + 0.25;
          projectiles.spawn({
            x: originX,
            y: originY,
            vx: Math.cos(a) * 95,
            vy: Math.sin(a) * 95,
            owner: 'enemy',
            element: 'fire',
            reflectable: true,
          });
        }
      });
      this.aiTimer = 2.05;
    }
  }

  // ============================================================
  // BOSS 2: FROST WITCH (서리의 마녀)
  // ============================================================
  private runWitchPattern(
    slot: number,
    playerX: number,
    playerY: number,
    projectiles: ProjectileManager,
    effects: EffectsManager
  ): void {
    const p2 = this.phase >= 2;
    if (slot === 0) {
      // Multi-directional ice shard bursts
      this.startFireCharge(0.22);
      this.schedule(0.22, () => {
        if (this.isDead || this.isGroggy) return;
        const count = p2 ? 14 : 10;
        const offset = Math.random() * Math.PI;
        for (let i = 0; i < count; i++) {
          const a = offset + (Math.PI * 2 * i) / count;
          projectiles.spawn({
            x: this.x,
            y: this.y,
            vx: Math.cos(a) * (p2 ? 108 : 94),
            vy: Math.sin(a) * (p2 ? 108 : 94),
            owner: 'enemy',
            element: 'ice',
            reflectable: true,
          });
        }
        soundEngine.playEnemyFire();
      });
      this.aiTimer = p2 ? 1.6 : 1.85;
    } else if (slot === 1) {
      // Homing freezing orbs (prime reflect targets!)
      this.startFireCharge(0.22);
      this.schedule(0.22, () => {
        if (this.isDead || this.isGroggy) return;
        const orbs = p2 ? 3 : 2;
        for (let i = 0; i < orbs; i++) {
          const spreadAngle = Math.atan2(playerY - this.y, playerX - this.x) + (i - (orbs - 1) / 2) * 0.7;
          projectiles.spawn({
            x: this.x,
            y: this.y,
            vx: Math.cos(spreadAngle) * 84,
            vy: Math.sin(spreadAngle) * 84,
            owner: 'enemy',
            element: 'ice',
            motion: 'homing',
            homingTurnRate: 2.3,
            reflectable: true,
            life: 5.0,
          });
        }
        soundEngine.playEnemyFire();
      });
      this.aiTimer = 2.0;
    } else if (slot === 2) {
      // Telegraphed ground ice zones
      const zones = p2 ? 4 : 3;
      for (let i = 0; i < zones; i++) {
        const zx = i === 0 ? playerX : ARENA_MARGIN_X + 45 + Math.random() * (GAME_WIDTH - ARENA_MARGIN_X * 2 - 90);
        const zy = i === 0 ? playerY : ARENA_MARGIN_TOP + 35 + Math.random() * (GAME_HEIGHT - ARENA_MARGIN_TOP - ARENA_MARGIN_BOTTOM - 70);
        const radius = 24;
        effects.telegraphs.push({
          kind: 'circle',
          x: zx,
          y: zy,
          radius,
          timer: 0.9,
          duration: 0.9,
          color: '#38bdf8',
        });
        this.schedule(0.9, () => {
          if (this.isDead || this.isGroggy) return;
          effects.hazards.push({
            kind: 'ice_zone',
            x: zx,
            y: zy,
            radius,
            life: 2.6,
            maxLife: 2.6,
            color: '#38bdf8',
            damageAppliedToPlayer: false,
          });
          effects.spawnParticles(zx, zy, 12, '#bae6fd', 15, 55, 0.35, 2);
          soundEngine.playBulletImpact();
        });
      }
      this.aiTimer = 1.9;
    } else {
      // Teleport + rapid follow-up fan
      const destX = this.x < GAME_WIDTH / 2 ? GAME_WIDTH - 90 : 90;
      const destY = 66 + Math.random() * 68;
      this.windupLockTimer = 0.55;
      effects.telegraphs.push({
        kind: 'circle',
        x: destX,
        y: destY,
        radius: 18,
        timer: 0.55,
        duration: 0.55,
        color: '#7dd3fc',
      });
      this.schedule(0.55, () => {
        if (this.isDead || this.isGroggy) return;
        effects.spawnParticles(this.x, this.y, 16, '#bae6fd', 20, 75, 0.32, 2);
        this.x = destX;
        this.y = destY;
        effects.spawnShockwave(this.x, this.y, 30, '#38bdf8', 0.25, 2);
        soundEngine.playDash();
        this.startFireCharge(0.2);

        const waves = p2 ? 2 : 1;
        for (let w = 0; w < waves; w++) {
          this.schedule(0.2 + w * 0.28, () => {
            if (this.isDead || this.isGroggy) return;
            const base = Math.atan2(playerY - this.y, playerX - this.x);
            for (let k = -2; k <= 2; k++) {
              const a = base + k * 0.22;
              projectiles.spawn({
                x: this.x,
                y: this.y,
                vx: Math.cos(a) * 124,
                vy: Math.sin(a) * 124,
                owner: 'enemy',
                element: 'ice',
                reflectable: k !== 0, // center spike unreflectable in burst, flanks reflectable!
              });
            }
            soundEngine.playEnemyFire();
          });
        }
      });
      this.aiTimer = 2.05;
    }
  }

  // ============================================================
  // BOSS 3: ABYSSAL WATCHER (심연의 감시자)
  // ============================================================
  private runWatcherPattern(
    slot: number,
    playerX: number,
    playerY: number,
    projectiles: ProjectileManager,
    effects: EffectsManager
  ): void {
    const p2 = this.phase >= 2;
    if (slot === 0) {
      // Circular Void Bullet Ring (great for Void pull!)
      this.startFireCharge(0.22);
      const rings = p2 ? 2 : 1;
      for (let r = 0; r < rings; r++) {
        if (r > 0) {
          this.schedule(0.22 + r * 0.4 - 0.18, () => {
            if (!this.isDead && !this.isGroggy) this.startFireCharge(0.18);
          });
        }
        this.schedule(0.22 + r * 0.4, () => {
          if (this.isDead || this.isGroggy) return;
          const count = p2 ? 14 : 11;
          this.spiralAngle += 0.32;
          for (let i = 0; i < count; i++) {
            const a = this.spiralAngle + (Math.PI * 2 * i) / count;
            projectiles.spawn({
              x: this.x,
              y: this.y,
              vx: Math.cos(a) * 92,
              vy: Math.sin(a) * 92,
              owner: 'enemy',
              element: 'void',
              reflectable: true,
            });
          }
          soundEngine.playEnemyFire();
        });
      }
      this.aiTimer = 1.9;
    } else if (slot === 1) {
      // Void explosion marker at player position
      const markers = p2 ? 2 : 1;
      for (let m = 0; m < markers; m++) {
        this.schedule(m * 0.45, () => {
          if (this.isDead || this.isGroggy) return;
          const mx = playerX;
          const my = playerY;
          const rad = 26;
          effects.telegraphs.push({
            kind: 'circle',
            x: mx,
            y: my,
            radius: rad,
            timer: 0.85,
            duration: 0.85,
            color: '#c084fc',
          });
          this.schedule(0.85, () => {
            if (this.isDead || this.isGroggy) return;
            effects.hazards.push({
              kind: 'void_blast',
              x: mx,
              y: my,
              radius: rad,
              life: 0.25,
              maxLife: 0.25,
              color: '#a855f7',
              damageAppliedToPlayer: false,
            });
            effects.spawnParticles(mx, my, 18, '#e879f9', 30, 95, 0.35, 2);
            soundEngine.playBossHit(true);
          });
        });
      }
      this.aiTimer = 2.05;
    } else if (slot === 2) {
      // Bullet-Absorbing Shroud!
      this.shroudTimer = p2 ? 3.8 : 3.2;
      effects.spawnShockwave(this.x, this.y, 44, '#a855f7', 0.35, 2);
      soundEngine.playPhaseTransition();

      // Fires unreflectable abyssal darts while shrouded (crimson pre-fire glint before each volley)
      for (let w = 0; w < 3; w++) {
        this.schedule(0.45 + w * 0.85, () => {
          if (!this.isDead && !this.isGroggy) this.startFireCharge(0.2, true);
        });
        this.schedule(0.65 + w * 0.85, () => {
          if (this.isDead || this.isGroggy) return;
          const base = Math.atan2(playerY - this.y, playerX - this.x);
          for (let k = -1; k <= 1; k++) {
            const a = base + k * 0.3;
            projectiles.spawn({
              x: this.x,
              y: this.y,
              vx: Math.cos(a) * 126,
              vy: Math.sin(a) * 126,
              owner: 'enemy',
              element: 'void',
              reflectable: false,
            });
          }
          soundEngine.playEnemyFire();
        });
      }
      this.aiTimer = this.shroudTimer + 0.4;
    } else {
      // Cross-Arena Void Beam
      const originX = this.x;
      const originY = this.y;
      const angle = Math.atan2(playerY - originY, playerX - originX);
      const len = 520;
      const x2 = originX + Math.cos(angle) * len;
      const y2 = originY + Math.sin(angle) * len;
      this.windupLockTimer = 0.9;
      effects.telegraphs.push({
        kind: 'line',
        x: originX,
        y: originY,
        x2,
        y2,
        radius: 14,
        width: 16,
        timer: 0.9,
        duration: 0.9,
        color: '#e879f9',
      });
      this.schedule(0.9, () => {
        if (this.isDead || this.isGroggy) return;
        effects.hazards.push({
          kind: 'beam',
          x: originX,
          y: originY,
          x2,
          y2,
          radius: 8,
          width: 16,
          life: 0.42,
          maxLife: 0.42,
          color: '#a855f7',
          damageAppliedToPlayer: false,
        });
        soundEngine.playUltimateRelease();
      });
      this.aiTimer = 1.95;
    }
  }

  // ============================================================
  // BOSS 4: THE MIRROR KING (거울의 왕 - 3 PHASES)
  // ============================================================
  private runMirrorKingPattern(
    step: number,
    playerX: number,
    playerY: number,
    projectiles: ProjectileManager,
    effects: EffectsManager
  ): void {
    if (this.phase === 1) {
      const slot = step % 3;
      if (slot === 0) {
        // Geometric cross-fan of reflectable bolts
        this.startFireCharge(0.22);
        this.schedule(0.22, () => {
          if (this.isDead || this.isGroggy) return;
          const base = Math.atan2(playerY - this.y, playerX - this.x);
          for (let k = -3; k <= 3; k++) {
            const a = base + k * 0.2;
            projectiles.spawn({
              x: this.x,
              y: this.y,
              vx: Math.cos(a) * 112,
              vy: Math.sin(a) * 112,
              owner: 'enemy',
              element: 'none',
              reflectable: true,
            });
          }
          soundEngine.playEnemyFire();
        });
        this.aiTimer = 1.65;
      } else if (slot === 1) {
        // Aimed salvo + flanking unreflectable lances
        this.startFireCharge(0.22);
        for (let w = 0; w < 3; w++) {
          this.schedule(0.22 + w * 0.25, () => {
            if (this.isDead || this.isGroggy) return;
            const a = Math.atan2(playerY - this.y, playerX - this.x);
            projectiles.spawn({
              x: this.x,
              y: this.y,
              vx: Math.cos(a) * 135,
              vy: Math.sin(a) * 135,
              owner: 'enemy',
              element: 'none',
              reflectable: true,
            });
            for (const s of [-0.42, 0.42]) {
              projectiles.spawn({
                x: this.x,
                y: this.y,
                vx: Math.cos(a + s) * 118,
                vy: Math.sin(a + s) * 118,
                owner: 'enemy',
                element: 'none',
                reflectable: false,
              });
            }
            soundEngine.playEnemyFire();
          });
        }
        this.aiTimer = 1.9;
      } else {
        // Telegraphed Mirror-Blade Dash
        const originX = this.x;
        const originY = this.y;
        const angle = Math.atan2(playerY - originY, playerX - originX);
        const dist = 140;
        const tx = Math.max(ARENA_MARGIN_X + 20, Math.min(GAME_WIDTH - ARENA_MARGIN_X - 20, originX + Math.cos(angle) * dist));
        const ty = Math.max(ARENA_MARGIN_TOP + 20, Math.min(GAME_HEIGHT - ARENA_MARGIN_BOTTOM - 20, originY + Math.sin(angle) * dist));
        this.windupLockTimer = 0.65;
        effects.telegraphs.push({
          kind: 'line',
          x: originX,
          y: originY,
          x2: tx,
          y2: ty,
          radius: 10,
          width: 12,
          timer: 0.65,
          duration: 0.65,
          color: '#67e8f9',
        });
        this.schedule(0.65, () => {
          if (this.isDead || this.isGroggy) return;
          this.x = originX;
          this.y = originY;
          const dur = 0.28;
          this.dashTimer = dur;
          this.dashVx = (tx - originX) / dur;
          this.dashVy = (ty - originY) / dur;
          soundEngine.playDash();
        });
        this.aiTimer = 1.65;
      }
    } else if (this.phase === 2) {
      const slot = step % 3;
      if (slot === 0) {
        // Activate Mirror Stance + Spiral Stream!
        this.mirrorStanceTimer = 3.2;
        this.startFireCharge(0.22);
        effects.spawnShockwave(this.x, this.y, 40, '#67e8f9', 0.3, 2);
        for (let w = 0; w < 6; w++) {
          this.schedule(0.22 + w * 0.32, () => {
            if (this.isDead || this.isGroggy) return;
            this.spiralAngle += 0.45;
            for (let i = 0; i < 6; i++) {
              const a = this.spiralAngle + (Math.PI * 2 * i) / 6;
              projectiles.spawn({
                x: this.x,
                y: this.y,
                vx: Math.cos(a) * 98,
                vy: Math.sin(a) * 98,
                owner: 'enemy',
                element: i % 2 === 0 ? 'void' : 'none',
                reflectable: true,
              });
            }
            soundEngine.playEnemyFire();
          });
        }
        this.aiTimer = 2.75;
      } else if (slot === 1) {
        // Mirror Stance drops -> prime open window with fast converging shards
        this.startFireCharge(0.22);
        this.schedule(0.22, () => {
          if (this.isDead || this.isGroggy) return;
          const base = Math.atan2(playerY - this.y, playerX - this.x);
          for (let i = 0; i < 10; i++) {
            const a = (Math.PI * 2 * i) / 10 + base;
            projectiles.spawn({
              x: this.x,
              y: this.y,
              vx: Math.cos(a) * 114,
              vy: Math.sin(a) * 114,
              owner: 'enemy',
              element: 'none',
              reflectable: true,
            });
          }
          soundEngine.playEnemyFire();
        });
        this.aiTimer = 1.68;
      } else {
        // Cross mirror beam + reflectable flankers
        const originX = this.x;
        const originY = this.y;
        const angle = Math.atan2(playerY - originY, playerX - originX);
        const x2 = originX + Math.cos(angle) * 520;
        const y2 = originY + Math.sin(angle) * 520;
        this.windupLockTimer = 0.78;
        effects.telegraphs.push({
          kind: 'line',
          x: originX,
          y: originY,
          x2,
          y2,
          radius: 12,
          width: 14,
          timer: 0.78,
          duration: 0.78,
          color: '#38bdf8',
        });
        this.schedule(0.78, () => {
          if (this.isDead || this.isGroggy) return;
          effects.hazards.push({
            kind: 'beam',
            x: originX,
            y: originY,
            x2,
            y2,
            radius: 7,
            width: 14,
            life: 0.38,
            maxLife: 0.38,
            color: '#06b6d4',
            damageAppliedToPlayer: false,
          });
          soundEngine.playUltimateRelease();
        });
        this.aiTimer = 1.8;
      }
    } else {
      // PHASE 3: ELEMENTAL CONVERGENCE (Fire + Ice + Lightning)
      const slot = step % 4;
      if (slot === 0) {
        // Tri-Elemental Volley (Fire, Ice, Lightning!)
        this.startFireCharge(0.22);
        this.schedule(0.22, () => {
          if (this.isDead || this.isGroggy) return;
          const base = Math.atan2(playerY - this.y, playerX - this.x);
          const elems: BulletElement[] = ['fire', 'ice', 'lightning', 'fire', 'ice'];
          for (let i = 0; i < elems.length; i++) {
            const a = base + (i - 2) * 0.25;
            projectiles.spawn({
              x: this.x,
              y: this.y,
              vx: Math.cos(a) * 124,
              vy: Math.sin(a) * 124,
              owner: 'enemy',
              element: elems[i],
              motion: elems[i] === 'ice' ? 'homing' : 'straight',
              homingTurnRate: 1.8,
              reflectable: true,
            });
          }
          soundEngine.playEnemyFire();
        });
        this.aiTimer = 1.62;
      } else if (slot === 1) {
        // Lightning Barrage (high speed, high posture reward when reflected!)
        this.startFireCharge(0.22);
        for (let w = 0; w < 3; w++) {
          this.schedule(0.22 + w * 0.24, () => {
            if (this.isDead || this.isGroggy) return;
            const base = Math.atan2(playerY - this.y, playerX - this.x);
            for (const off of [-0.24, 0, 0.24]) {
              projectiles.spawn({
                x: this.x,
                y: this.y,
                vx: Math.cos(base + off) * 145,
                vy: Math.sin(base + off) * 145,
                owner: 'enemy',
                element: 'lightning',
                reflectable: true,
              });
            }
            soundEngine.playEnemyFire();
          });
        }
        this.aiTimer = 1.85;
      } else if (slot === 2) {
        // Frost Zone + Fire Shockwave combo
        const originX = this.x;
        const originY = this.y;
        const zx = playerX;
        const zy = playerY;
        this.windupLockTimer = 0.78;
        effects.telegraphs.push({
          kind: 'circle',
          x: zx,
          y: zy,
          radius: 24,
          timer: 0.78,
          duration: 0.78,
          color: '#38bdf8',
        });
        effects.telegraphs.push({
          kind: 'ring',
          x: originX,
          y: originY,
          radius: 95,
          timer: 0.78,
          duration: 0.78,
          color: '#f97316',
        });
        this.schedule(0.78, () => {
          if (this.isDead || this.isGroggy) return;
          effects.hazards.push({
            kind: 'ice_zone',
            x: zx,
            y: zy,
            radius: 24,
            life: 2.2,
            maxLife: 2.2,
            color: '#38bdf8',
            damageAppliedToPlayer: false,
          });
          effects.hazards.push({
            kind: 'shockwave_ring',
            x: originX,
            y: originY,
            radius: 14,
            maxRadius: 95,
            width: 6,
            life: 0.4,
            maxLife: 0.4,
            color: '#f97316',
            damageAppliedToPlayer: false,
          });
          soundEngine.playPhaseTransition();
        });
        this.aiTimer = 1.85;
      } else {
        // Grand Elemental Wheel (Fire + Lightning + Unreflectable core spikes)
        this.startFireCharge(0.22);
        this.schedule(0.22, () => {
          if (this.isDead || this.isGroggy) return;
          this.spiralAngle += 0.3;
          for (let i = 0; i < 12; i++) {
            const a = this.spiralAngle + (Math.PI * 2 * i) / 12;
            const isUnref = i % 4 === 0;
            const elem: BulletElement = isUnref ? 'none' : i % 2 === 0 ? 'fire' : 'lightning';
            projectiles.spawn({
              x: this.x,
              y: this.y,
              vx: Math.cos(a) * 108,
              vy: Math.sin(a) * 108,
              owner: 'enemy',
              element: elem,
              reflectable: !isUnref,
            });
          }
          soundEngine.playEnemyFire();
        });
        this.aiTimer = 1.82;
      }
    }
  }

  render(
    ctx: CanvasRenderingContext2D,
    sprites: SpriteBank,
    time: number,
    introProgress = 1
  ): void {
    if (this.isDead && this.deathTimer <= 0) return;

    const bank = sprites.bosses[this.config.id] ?? sprites.bosses[0];
    let sprite: HTMLCanvasElement;
    let proceduralOffsetX = 0;
    let proceduralOffsetY = 0;
    let bobY = Math.round(Math.sin(time * 3.2) * 1.5);

    const aimDx = this.aimX - this.x;
    const aimDy = this.aimY - this.y;
    const aimLen = Math.hypot(aimDx, aimDy) || 1;
    const dirX = aimDx / aimLen;
    const dirY = aimDy / aimLen;

    const isIntro = introProgress < 1;
    const isPhaseBurst = this.phaseTransitionTimer > 0;
    const isWindingUp = this.windupLockTimer > 0 || this.fireChargeTimer > 0;
    const isAttacking = this.attackAnimTimer > 0 || this.dashTimer > 0;

    if (this.hitFlashTimer > 0) {
      sprite = bank.flash;
      proceduralOffsetX = Math.round(-dirX);
      proceduralOffsetY = Math.round(-dirY);
    } else if (isIntro) {
      if (this.config.id === 0) {
        sprite = introProgress < 0.56 ? bank.attack[0] : introProgress < 0.78 ? bank.windup[0] : bank.idle[0];
      } else {
        sprite = introProgress < 0.58 ? bank.windup[0] : bank.idle[Math.floor(time * 6) % bank.idle.length];
      }
      bobY = 0;
    } else if (isPhaseBurst) {
      const pIdx = Math.floor(time * 16) % 2;
      sprite = this.phaseTransitionTimer > 0.32 ? bank.windup[pIdx] : bank.attack[pIdx];
      bobY = -2 + Math.round(Math.sin(time * 40));
    } else if (this.isGroggy) {
      const groggyIdx = Math.floor(time * 4.2) % bank.groggy.length;
      sprite = bank.groggy[groggyIdx];
      bobY = 2 + (groggyIdx % 2);
    } else if (isWindingUp) {
      const windupIdx = Math.floor(time * 10) % bank.windup.length;
      sprite = bank.windup[windupIdx];
      bobY = 0;
      const inPeakCharge =
        (this.windupLockTimer > 0 && this.windupLockTimer < 0.28) ||
        (this.fireChargeTimer > 0 && this.fireChargeTimer < 0.14);
      const tremble = inPeakCharge ? Math.round(Math.sin(time * 68)) : 0;
      proceduralOffsetX = Math.round(-dirX) + tremble;
      proceduralOffsetY = Math.round(-dirY);
    } else if (isAttacking) {
      const atkIdx = Math.floor(time * 12) % bank.attack.length;
      sprite = bank.attack[atkIdx];
      bobY = 0;
      if (this.attackAnimTimer > 0.14 && this.dashTimer <= 0) {
        proceduralOffsetX = Math.round(dirX * 1.5);
        proceduralOffsetY = Math.round(dirY * 1.5);
      }
    } else {
      const idleIdx = Math.floor(time * 5.5) % bank.idle.length;
      sprite = bank.idle[idleIdx];
    }

    // Integer pixel squash & stretch per animation state
    let drawW = sprite.width;
    let drawH = sprite.height;
    if (this.hitFlashTimer > 0) {
      drawW += 2;
      drawH -= 2;
    } else if (isIntro && this.config.id === 0) {
      if (introProgress < 0.56) {
        drawW -= 2;
        drawH += 3;
      } else if (introProgress < 0.76) {
        drawW += 4;
        drawH -= 3;
      }
    } else if (isPhaseBurst) {
      drawW -= 2;
      drawH += 2;
    } else if (this.dashTimer > 0) {
      if (Math.abs(this.dashVx) >= Math.abs(this.dashVy)) {
        drawW += 2;
        drawH -= 2;
      } else {
        drawW -= 2;
        drawH += 2;
      }
    } else if (this.windupLockTimer > 0) {
      drawW += 2;
      drawH -= 2;
    } else if (this.attackAnimTimer > 0.14) {
      drawW -= 1;
      drawH += 1;
    } else if (this.isGroggy) {
      const slump = Math.floor(time * 4.2) % 2;
      drawW += 2;
      drawH -= 2 + slump;
    }

    // Intro entrance spatial offsets
    let introY = 0;
    if (isIntro && this.config.id === 0 && introProgress < 0.56) {
      const fallT = introProgress / 0.56;
      introY = Math.round(-54 * (1 - fallT * fallT));
    }

    const drawX = Math.round(this.x - drawW * 0.5 + proceduralOffsetX);
    const drawY = Math.round(this.y - drawH * 0.5 + bobY + proceduralOffsetY + introY);

    // Boss dash afterimages (chromatic cyan/gold echo for Mirror King P2+)
    const ghostAttackSprite = bank.attack[0];
    for (const ghost of this.dashAfterimages) {
      const alpha = Math.max(0, (ghost.life / ghost.maxLife) * 0.44);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(
        ghostAttackSprite,
        Math.round(ghost.x - ghostAttackSprite.width * 0.5),
        Math.round(ghost.y - ghostAttackSprite.height * 0.5)
      );
      ctx.restore();
    }

    // Boss shadow (scales down during Warden high drop)
    const shadowScale = isIntro && this.config.id === 0 && introProgress < 0.56 ? Math.max(0.35, introProgress / 0.56) : 1;
    const shadowW = Math.round(20 * shadowScale);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(Math.round(this.x - shadowW * 0.5), Math.round(this.y + 12), shadowW, 4);

    // Distinct thematic pixel ground sigil per boss
    const sx = Math.round(this.x);
    const sy = Math.round(this.y + 4);
    ctx.save();
    ctx.fillStyle = this.config.accentColor;
    ctx.globalAlpha = this.isGroggy ? 0.14 : isPhaseBurst ? 0.65 : 0.36;
    drawPixelCircle(ctx, sx, sy, isPhaseBurst ? 23 : 19, 1);

    if (this.config.id === 0) {
      // Ashen Warden: rotating ember diamond ticks
      for (let i = 0; i < 4; i++) {
        const a = time * (isAttacking ? 2.6 : 1.1) + (Math.PI * i) / 2;
        ctx.fillRect(Math.round(sx + Math.cos(a) * 21) - 1, Math.round(sy + Math.sin(a) * 21) - 1, 2, 2);
      }
    } else if (this.config.id === 1) {
      // Frost Witch: 6-point crystal star vertices
      for (let i = 0; i < 6; i++) {
        const a = -time * (isAttacking ? 1.8 : 0.8) + (Math.PI * i) / 3;
        ctx.fillRect(Math.round(sx + Math.cos(a) * 21) - 1, Math.round(sy + Math.sin(a) * 21) - 1, 2, 2);
      }
    } else if (this.config.id === 2) {
      // Abyssal Watcher: orbiting void nodes
      drawPixelCircle(ctx, sx, sy, 23, 1);
      for (let i = 0; i < 4; i++) {
        const a = time * (isAttacking ? 3.2 : 1.6) + (Math.PI * i) / 2;
        ctx.fillRect(Math.round(sx + Math.cos(a) * 23) - 1, Math.round(sy + Math.sin(a) * 23) - 1, 2, 2);
      }
    } else {
      // Mirror King: rotating pixel diamond square
      const speed = this.phase >= 3 ? 1.8 : 0.9;
      const verts: Array<[number, number]> = [];
      for (let i = 0; i < 4; i++) {
        const a = time * speed + (Math.PI * i) / 2;
        verts.push([Math.round(sx + Math.cos(a) * 22), Math.round(sy + Math.sin(a) * 22)]);
      }
      drawPixelPolygon(ctx, verts, true, 1);
    }
    ctx.restore();

    if (this.isDead) {
      const shardSprite = bank.groggy[0];
      if (!this.deathShardsBuilt) {
        this.deathShardsBuilt = true;
        const sctx = shardSprite.getContext('2d');
        const chunk = 4;
        const w = shardSprite.width;
        const h = shardSprite.height;
        const imgData = sctx ? sctx.getImageData(0, 0, w, h).data : null;
        for (let sy = 0; sy < h; sy += chunk) {
          for (let sx = 0; sx < w; sx += chunk) {
            let hasPixel = !imgData;
            if (imgData) {
              for (let py = sy; py < Math.min(h, sy + chunk) && !hasPixel; py++) {
                for (let px = sx; px < Math.min(w, sx + chunk); px++) {
                  if (imgData[(py * w + px) * 4 + 3] > 20) {
                    hasPixel = true;
                    break;
                  }
                }
              }
            }
            if (!hasPixel) continue;
            const cx = sx + chunk * 0.5 - w * 0.5;
            const cy = sy + chunk * 0.5 - h * 0.5;
            const angle = Math.atan2(cy, cx) + (Math.random() - 0.5) * 0.75;
            const dist = Math.hypot(cx, cy);
            const speed = 42 + dist * 3.4 + Math.random() * 54;
            const maxLife = 0.62 + Math.random() * 0.28;
            this.deathShards.push({
              sx,
              sy,
              size: chunk,
              x: this.x - w * 0.5 + sx,
              y: this.y - h * 0.5 + sy,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 12,
              delay: 0.08 + (dist / 24) * 0.12 + Math.random() * 0.05,
              life: maxLife,
              maxLife,
            });
          }
        }
      }

      const progress = 1 - this.deathTimer / Boss.DEATH_DURATION;
      // Phase 1: Luminous backlight silhouette + fracture seams
      if (progress < 0.26) {
        const backFade = 1 - progress / 0.26;
        ctx.save();
        ctx.globalAlpha = 0.34 * backFade;
        ctx.fillStyle = '#ffffff';
        fillPixelCircle(ctx, this.x, this.y, Math.round(16 + progress * 44));
        ctx.globalAlpha = 0.55 * backFade;
        ctx.fillStyle = this.config.accentColor;
        drawPixelCircle(ctx, this.x, this.y, Math.round(18 + progress * 50), 2);
        ctx.restore();

        const jitter = Math.round(Math.sin(time * 95) * 1.5);
        ctx.drawImage(bank.flash, drawX + jitter, drawY);
        ctx.save();
        ctx.fillStyle = '#04050a';
        drawPixelLine(ctx, this.x - 14, this.y - 10, this.x + 14, this.y + 11, 1);
        if (progress > 0.06) {
          drawPixelLine(ctx, this.x + 12, this.y - 12, this.x - 12, this.y + 9, 1);
        }
        if (progress > 0.13) {
          drawPixelLine(ctx, this.x - 3, this.y - 15, this.x + 4, this.y + 14, 1);
        }
        ctx.fillStyle = this.config.accentColor;
        drawPixelLine(ctx, this.x - 13, this.y - 9, this.x + 13, this.y + 12, 1);
        ctx.restore();
      } else {
        // Phase 2: Flying pixel-art fragments
        for (const s of this.deathShards) {
          const alpha = Math.max(0, Math.min(1, s.life / (s.maxLife * 0.65)));
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.drawImage(
            shardSprite,
            s.sx,
            s.sy,
            s.size,
            s.size,
            Math.round(s.x),
            Math.round(s.y),
            s.size,
            s.size
          );
          if (s.life > s.maxLife * 0.72) {
            ctx.globalAlpha = alpha * 0.5;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
          }
          ctx.restore();
        }
      }
      return;
    }

    // Per-boss animated background aura / echoes before main sprite
    const centerX = Math.round(drawX + drawW * 0.5);
    const centerY = Math.round(drawY + drawH * 0.5);

    if (this.config.id === 0 && (isWindingUp || isAttacking || this.dashTimer > 0) && !this.isGroggy) {
      // Ashen Warden: flaring crimson cape wings behind armor
      const flare = this.dashTimer > 0 ? 4 : isAttacking ? 3 : 2;
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(centerX - 12 - flare, centerY - 2, 3, 9);
      ctx.fillRect(centerX + 9 + flare, centerY - 2, 3, 9);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(centerX - 11 - flare, centerY - 1, 2, 7);
      ctx.fillRect(centerX + 9 + flare, centerY - 1, 2, 7);
    }

    if (isIntro && this.config.id === 3 && introProgress < 0.62) {
      // Mirror King intro: 3 prismatic mirror reflections converging inward
      const spread = Math.round(24 * (1 - introProgress / 0.62));
      ctx.save();
      ctx.globalAlpha = 0.45 * (introProgress / 0.62);
      ctx.drawImage(sprite, drawX - spread, drawY, drawW, drawH);
      ctx.drawImage(sprite, drawX + spread, drawY, drawW, drawH);
      ctx.restore();
    } else if (this.config.id === 3 && this.phase >= 2 && (isAttacking || this.dashTimer > 0)) {
      // Mirror King P2/P3 subtle mirror echo during strikes
      const echoOffset = Math.round(Math.sin(time * 28) * 2);
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.drawImage(sprite, drawX + echoOffset, drawY, drawW, drawH);
      ctx.restore();
    }

    // Render boss pixel sprite (with custom intro effects for Witch & Watcher)
    if (isIntro && this.config.id === 1 && introProgress < 0.62) {
      // Frost Witch: crystal scanline materialization
      const matT = introProgress / 0.62;
      const sliceH = 2;
      for (let y = 0; y < sprite.height; y += sliceH) {
        const wave = Math.round(Math.sin(y * 0.65 + time * 24) * 8 * (1 - matT));
        ctx.save();
        ctx.globalAlpha = 0.35 + 0.65 * matT;
        ctx.drawImage(
          sprite,
          0,
          y,
          sprite.width,
          sliceH,
          drawX + wave,
          drawY + y,
          drawW,
          sliceH
        );
        ctx.restore();
      }
    } else if (isIntro && this.config.id === 2 && introProgress < 0.6) {
      // Abyssal Watcher: emerging from collapsing void rift
      const riftT = introProgress / 0.6;
      const riftR = Math.round(22 * (1 - riftT * 0.45));
      ctx.save();
      ctx.fillStyle = '#3b0764';
      fillPixelCircle(ctx, centerX, centerY, riftR);
      ctx.fillStyle = '#e879f9';
      drawPixelCircle(ctx, centerX, centerY, riftR, 1);
      ctx.globalAlpha = riftT;
      ctx.drawImage(sprite, drawX, drawY, drawW, drawH);
      ctx.restore();
    } else {
      ctx.drawImage(sprite, drawX, drawY, drawW, drawH);
    }

    // Per-boss dynamic foreground details (weapons, floating shards, live tracking pupil)
    if (this.hitFlashTimer <= 0 && !this.isGroggy) {
      if (this.config.id === 0) {
        // Ashen Warden: glowing sword ember tip pulse
        const tipX = centerX + 9 + (isAttacking ? 2 : 0);
        const tipY = centerY - (isWindingUp ? 7 : isAttacking ? 1 : 3);
        ctx.fillStyle = isWindingUp || isAttacking ? '#fef08a' : '#fb923c';
        ctx.fillRect(tipX, tipY, 2, 2);
        if (isWindingUp) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(tipX, tipY - 1, 1, 1);
        }
      } else if (this.config.id === 1) {
        // Frost Witch: 3 orbiting crystal shards around crown/shoulders
        const orbitR = isWindingUp ? 12 : isAttacking ? 17 : 15;
        const orbitSpd = isWindingUp ? 5.2 : isAttacking ? 6.5 : 2.2;
        for (let i = 0; i < 3; i++) {
          const a = time * orbitSpd + (Math.PI * 2 * i) / 3;
          const ix = Math.round(centerX + Math.cos(a) * orbitR);
          const iy = Math.round(centerY - 2 + Math.sin(a) * 6);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(ix - 1, iy - 1, 2, 2);
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(ix, iy, 1, 1);
        }
      } else if (this.config.id === 2) {
        // Abyssal Watcher: live player-tracking eye pupil!
        const eyeBaseX = centerX;
        const eyeBaseY = centerY - 1;
        const px = Math.round(eyeBaseX + dirX * 2.2);
        const py = Math.round(eyeBaseY + dirY * 1.6);
        if (isWindingUp) {
          // Razor glowing slit during windup
          ctx.fillStyle = '#fdf4ff';
          ctx.fillRect(eyeBaseX - 3, py, 7, 1);
          ctx.fillStyle = '#f0abfc';
          ctx.fillRect(px, py - 1, 1, 3);
        } else {
          ctx.fillStyle = '#c026d3';
          ctx.fillRect(px - 1, py - 1, 3, 3);
          ctx.fillStyle = '#fdf4ff';
          ctx.fillRect(px, py, 1, 1);
        }
      } else {
        // Mirror King: twin orbiting shoulder prism blades
        const spreadX = this.isMirrorStance ? 14 : isAttacking ? 18 : 16;
        const floatY = Math.round(Math.sin(time * 4.5) * 1.5);
        const bladeColor = this.phase >= 3 ? '#fde047' : '#67e8f9';
        for (const side of [-1, 1]) {
          const bx = centerX + side * spreadX;
          const by = centerY - 2 + floatY * side;
          ctx.fillStyle = '#082f49';
          ctx.fillRect(bx - 1, by - 3, 3, 6);
          ctx.fillStyle = bladeColor;
          ctx.fillRect(bx, by - 2, 1, 4);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(bx, by, 1, 1);
        }
      }
    }

    // Phase transition radiant ring
    if (isPhaseBurst) {
      const p = 1 - this.phaseTransitionTimer / 0.85;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - p) * 0.7);
      ctx.fillStyle = '#ffffff';
      drawPixelCircle(ctx, centerX, centerY, Math.round(14 + p * 26), 1);
      ctx.restore();
    }

    // Chill / Ice slow visual dashed pixel ring
    if (this.isSlowed && !this.isDead) {
      ctx.save();
      ctx.fillStyle = '#7dd3fc';
      drawPixelCircle(ctx, this.x, this.y, 18, 1, 3, 3, Math.floor(time * 24));
      ctx.restore();
    }

    // Boss 3 Bullet-Absorbing Shroud visual
    if (this.isShroudActive && !this.isDead) {
      ctx.save();
      ctx.fillStyle = 'rgba(168, 85, 247, 0.22)';
      fillPixelCircle(ctx, this.x, this.y, 23);
      ctx.fillStyle = '#e879f9';
      drawPixelCircle(ctx, this.x, this.y, 23, 2, 5, 3, -Math.floor(time * 36));
      ctx.restore();
    }

    // Boss 4 Mirror Stance visual
    if (this.isMirrorStance && !this.isDead) {
      ctx.save();
      ctx.fillStyle = '#67e8f9';
      const r = 22;
      const verts: Array<[number, number]> = [];
      for (let i = 0; i < 6; i++) {
        const a = time * 2.2 + (Math.PI * 2 * i) / 6;
        verts.push([Math.round(this.x + Math.cos(a) * r), Math.round(this.y + Math.sin(a) * r)]);
      }
      drawPixelPolygon(ctx, verts, true, 1);
      ctx.restore();
    }

    // Pre-fire charge-up telegraph ring + crisp star glint
    if (this.fireChargeTimer > 0 && !this.isDead && !this.isGroggy) {
      const p = 1 - this.fireChargeTimer / Math.max(0.01, this.fireChargeMax);
      const bx = Math.round(this.x);
      const by = Math.round(this.y);
      const ringR = Math.max(5, Math.round(21 - p * 15));
      ctx.save();
      ctx.globalAlpha = 0.45 + 0.5 * p;
      ctx.fillStyle = this.fireChargeColor;
      drawPixelCircle(ctx, bx, by, ringR, 1);

      const arm = Math.round(3 + (1 - p) * 4);
      ctx.fillRect(bx - arm, by, arm * 2 + 1, 1);
      ctx.fillRect(bx, by - arm, 1, arm * 2 + 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx - 1, by - 1, 3, 3);
      ctx.restore();
    }

    // Groggy Stun Stars
    if (this.isGroggy && !this.isDead) {
      for (let i = 0; i < 3; i++) {
        const a = time * 5 + (Math.PI * 2 * i) / 3;
        const sx = Math.round(this.x + Math.cos(a) * 11);
        const sy = Math.round(this.y - 16 + Math.sin(a) * 3);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(sx - 1, sy - 1, 2, 2);
      }
    }
  }
}
