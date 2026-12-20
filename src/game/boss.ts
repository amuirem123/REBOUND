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
  private patternBag: number[] = [];
  private lastPatternSlot = -1;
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

  // Leap / jump kinematics (shared by Leap Slam, Warden P2 jump, and Watcher P2 center domain)
  private p2SequenceTimer = 0;
  private p2InvulnActive = false;
  private pillarCoverCooldown = 0;
  private magneticFieldCooldown = 0;
  lastStandTriggered = false;
  lastStandActive = false;
  private lastStandSwallowing = false;
  private swallowStartX = 0;
  private swallowStartY = 0;
  private lastStandAttackTimer = 0;
  private lastStandWaveCount = 0;
  private reflectPostureDecayTimer = 0;
  private mirrorFinaleTimer = 0;
  private mirrorCoreFired = false;
  shouldRefreshPlayerReflect = false;
  private mirrorClones: Array<{
    x: number;
    y: number;
    life: number;
    maxLife: number;
    shimmerOffset: number;
  }> = [];
  private echoPhantom: {
    bossId: number;
    elapsed: number;
    duration: number;
    attackAt: number;
    rimColor: string;
  } | null = null;
  private echoScratch: HTMLCanvasElement | null = null;
  private shakeEnabled = true;
  private jumpActive = false;
  private jumpTimer = 0;
  private jumpDuration = 0.68;
  private jumpStartX = 0;
  private jumpStartY = 0;
  private jumpTargetX = 0;
  private jumpTargetY = 0;
  private jumpPeakHeight = 50;
  private jumpHeight = 0;
  private jumpTrackLockT = 0;
  private jumpLockTelegraphSpawned = false;
  private jumpOnLand: (() => void) | null = null;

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

  get isAirborne(): boolean {
    return this.jumpHeight > 12;
  }

  private clampArena(): void {
    const pad = 20;
    this.x = Math.max(ARENA_MARGIN_X + pad, Math.min(GAME_WIDTH - ARENA_MARGIN_X - pad, this.x));
    this.y = Math.max(
      ARENA_MARGIN_TOP + pad,
      Math.min(GAME_HEIGHT - ARENA_MARGIN_BOTTOM - pad, this.y)
    );
  }

  private startJump(
    targetX: number,
    targetY: number,
    duration: number,
    peakHeight: number,
    trackLockT: number,
    onLand: () => void
  ): void {
    this.jumpActive = true;
    this.jumpTimer = 0;
    this.jumpDuration = duration;
    this.jumpStartX = this.x;
    this.jumpStartY = this.y;
    this.jumpTargetX = targetX;
    this.jumpTargetY = targetY;
    this.jumpPeakHeight = peakHeight;
    this.jumpHeight = 0;
    this.jumpTrackLockT = trackLockT;
    this.jumpLockTelegraphSpawned = false;
    this.jumpOnLand = onLand;
    soundEngine.playDash();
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
    this.shakeEnabled = shakeEnabled;
    if (this.isDead || this.phaseTransitionTimer > 0) {
      return { appliedDamage: 0, absorbed: false, mirrored: false };
    }
    if (this.lastStandActive) {
      effects.spawnParticles(this.x, this.y, 4, '#c084fc', 14, 42, 0.2, 1);
      soundEngine.playBulletImpact();
      return { appliedDamage: 0, absorbed: true, mirrored: false };
    }
    if ((this.p2SequenceTimer > 0 && this.p2InvulnActive) || (this.jumpActive && this.isAirborne)) {
      effects.spawnParticles(this.x, this.y - this.jumpHeight, 4, this.config.accentColor, 14, 42, 0.2, 1);
      soundEngine.playBulletImpact();
      return { appliedDamage: 0, absorbed: true, mirrored: false };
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
      let appliedPosture = postureDamage;
      if (this.config.id === 2 && isReflected) {
        if (this.reflectPostureDecayTimer > 0) {
          appliedPosture *= 0.45;
        }
        this.reflectPostureDecayTimer = 0.45;
      }
      // Shatter all Mirror King mirage clones on reflected hit to the real King!
      if (this.config.id === 3 && isReflected && this.mirrorClones.length > 0) {
        for (const cl of this.mirrorClones) {
          effects.spawnShockwave(cl.x, cl.y, 32, '#67e8f9', 0.28, 2);
          effects.spawnParticles(cl.x, cl.y, 16, '#a5f3fc', 24, 96, 0.34, 2);
          effects.spawnParticles(cl.x, cl.y, 6, '#ffffff', 16, 60, 0.22, 1);
        }
        this.mirrorClones.length = 0;
        appliedPosture += 14;
        soundEngine.playReflectSuccess(3);
        effects.addShake(3.2, 0.18, shakeEnabled);
        effects.spawnText(this.x, this.y - 26, 'MIRAGE SHATTERED!', '#fde047');
      }
      this.posture += appliedPosture;
      if (this.posture >= this.maxPosture) {
        this.posture = this.maxPosture;
        this.groggyTimer = 2.8;
        this.dashTimer = 0;
        this.windupLockTimer = 0;
        this.fireChargeTimer = 0;
        this.p2SequenceTimer = 0;
        this.p2InvulnActive = false;
        this.pendingActions.length = 0;
        this.shroudTimer = 0;
        this.mirrorStanceTimer = 0;
        effects.telegraphs.length = 0;
        for (const pil of effects.pillars) {
          if (pil.state !== 'crumbling') {
            pil.state = 'crumbling';
            pil.duration = 0.25;
            pil.timer = 0.25;
          }
        }
        for (const ip of effects.icePillars) {
          effects.spawnParticles(ip.x, ip.y, 10, '#bae6fd', 15, 55, 0.3, 2);
        }
        effects.icePillars.length = 0;
        for (const iw of effects.iceWalls) {
          effects.spawnParticles(iw.x, (iw.yTop + iw.yBottom) * 0.5, 14, '#bae6fd', 24, 85, 0.32, 2);
        }
        effects.iceWalls.length = 0;
        effects.voidRifts.length = 0;
        effects.prismNodes.length = 0;
        effects.frostBlossoms.length = 0;
        this.mirrorClones.length = 0;
        if (this.echoPhantom) {
          const py = Math.max(30, this.y - 22);
          effects.spawnParticles(this.x, py, 16, '#67e8f9', 20, 78, 0.34, 2);
          effects.spawnParticles(this.x, py, 8, this.echoPhantom.rimColor, 15, 62, 0.28, 2);
          this.echoPhantom = null;
        }
        if (effects.magneticField && effects.magneticField.state !== 'fading') {
          effects.magneticField.state = 'fading';
          effects.magneticField.duration = 0.5;
          effects.magneticField.timer = 0.5;
        }
        for (let i = projectiles.bullets.length - 1; i >= 0; i--) {
          const b = projectiles.bullets[i];
          if (b.owner === 'enemy' && b.motion === 'orbiter') {
            effects.spawnParticles(b.x, b.y, 4, '#67e8f9', 12, 42, 0.24, 1);
            projectiles.bullets.splice(i, 1);
          }
        }
        soundEngine.playBossStagger();
        effects.spawnShockwave(this.x, this.y, 48, '#facc15', 0.35, 2.5);
        effects.addShake(3.2, 0.2, shakeEnabled);
        effects.spawnText(this.x, this.y - 24, 'STAGGERED!', '#fde047');
      }
    }

    // Check phase transitions
    this.checkPhaseTransition(projectiles, effects, shakeEnabled);

    // Abyssal Watcher Last Stand: survive at 1 HP unconditionally and trigger Reverse Black Hole
    if (
      this.config.id === 2 &&
      !this.lastStandTriggered &&
      !this.isDead &&
      this.hp <= 1
    ) {
      this.startWatcherBlackHoleLastStand(projectiles, effects, shakeEnabled);
      return { appliedDamage: finalDmg, absorbed: false, mirrored: false };
    }

    // Mirror King Last Stand: survive at 1 HP unconditionally and trigger Kaleidoscope Judgment finale
    if (
      this.config.id === 3 &&
      !this.lastStandTriggered &&
      !this.isDead &&
      this.hp <= 1
    ) {
      this.startMirrorKingLastStand(projectiles, effects, shakeEnabled);
      return { appliedDamage: finalDmg, absorbed: false, mirrored: false };
    }

    // Check death
    if (this.hp <= 0 && !this.isDead) {
      this.triggerDeath(projectiles, effects, shakeEnabled);
    }

    return { appliedDamage: finalDmg, absorbed: false, mirrored: false };
  }

  private triggerDeath(
    projectiles: ProjectileManager,
    effects: EffectsManager,
    shakeEnabled: boolean
  ): void {
    this.isDead = true;
    this.deathTimer = Boss.DEATH_DURATION;
    this.deathShards = [];
    this.deathShardsBuilt = false;
    this.pendingActions.length = 0;
    this.jumpActive = false;
    this.jumpHeight = 0;
    this.p2SequenceTimer = 0;
    this.dashTimer = 0;
    this.windupLockTimer = 0;
    this.fireChargeTimer = 0;
    this.shroudTimer = 0;
    this.mirrorStanceTimer = 0;
    this.lastStandActive = false;
    this.lastStandSwallowing = false;
    projectiles.clear();
    effects.hazards.length = 0;
    effects.telegraphs.length = 0;
    effects.pillars.length = 0;
    effects.icePillars.length = 0;
    effects.iceWalls.length = 0;
    effects.magneticField = null;
    effects.voidRifts.length = 0;
    effects.blackHole = null;
    effects.prismNodes.length = 0;
    effects.frostBlossoms.length = 0;
    effects.mirrorFinaleBorderActive = false;
    this.mirrorClones.length = 0;
    this.echoPhantom = null;
    soundEngine.playBossDeath();
      effects.addShake(4.4, 0.5, shakeEnabled);
      effects.addScreenFlash('#f8fafc', 0.48);
      effects.spawnShockwave(this.x, this.y, 98, '#ffffff', 0.48, 3);
      effects.spawnShockwave(this.x, this.y, 76, this.config.accentColor, 0.56, 2);
      effects.spawnParticles(this.x, this.y, 44, this.config.accentColor, 35, 145, 0.72, 3);
      effects.spawnParticles(this.x, this.y, 20, '#f8fafc', 25, 110, 0.55, 2);
  }

  private startWatcherBlackHoleLastStand(
    projectiles: ProjectileManager,
    effects: EffectsManager,
    shakeEnabled: boolean
  ): void {
    this.lastStandTriggered = true;
    this.lastStandActive = true;
    this.lastStandSwallowing = false;
    this.lastStandAttackTimer = 1.05;
    this.lastStandWaveCount = 0;
    this.phase = 2;
    this.hp = 1;
    this.groggyTimer = 0;
    this.slowTimer = 0;
    this.p2SequenceTimer = 0;
    this.p2InvulnActive = false;
    this.phaseTransitionTimer = 0;
    this.dashTimer = 0;
    this.windupLockTimer = 0;
    this.fireChargeTimer = 0;
    this.shroudTimer = 0;
    this.pendingActions.length = 0;

    // Clear arena cleanly for the Black Hole climax
    for (let i = projectiles.bullets.length - 1; i >= 0; i--) {
      if (projectiles.bullets[i].owner === 'enemy') {
        effects.spawnParticles(projectiles.bullets[i].x, projectiles.bullets[i].y, 2, '#c084fc', 8, 28, 0.2, 1);
        projectiles.bullets.splice(i, 1);
      }
    }
    effects.telegraphs.length = 0;
    effects.hazards.length = 0;
    effects.magneticField = null;
    effects.voidRifts.length = 0;

    const anchorX = GAME_WIDTH / 2;
    const anchorY = 58;
    this.startJump(anchorX, anchorY, 0.75, 0, 0, () => {
      if (this.isDead) return;
      effects.spawnShockwave(anchorX, anchorY, 44, '#c084fc', 0.35, 2);
    });

    effects.blackHole = {
      x: GAME_WIDTH / 2,
      y: 148,
      radius: 4,
      charge: 0,
      maxCharge: 100,
      state: 'spawning',
      timer: 0.48,
      duration: 0.48,
      pulseTime: 0,
      flashTimer: 0,
      swallowStartRadius: 38,
      swallowTargetX: anchorX,
      swallowTargetY: anchorY + 12,
    };

    soundEngine.playPhaseTransition();
    soundEngine.setBgmPhase(3);
    effects.addShake(3.8, 0.35, shakeEnabled);
    effects.addScreenFlash('#a855f7', 0.28);
    effects.spawnShockwave(GAME_WIDTH / 2, 148, 86, '#e879f9', 0.45, 2.5);
    this.onBanner?.('');
  }

  beginBlackHoleSwallow(
    projectiles: ProjectileManager,
    effects: EffectsManager,
    shakeEnabled: boolean
  ): void {
    if (!effects.blackHole || this.lastStandSwallowing) return;
    this.lastStandSwallowing = true;
    this.swallowStartX = this.x;
    this.swallowStartY = this.y;
    this.pendingActions.length = 0;
    this.fireChargeTimer = 0;
    this.windupLockTimer = 0;
    this.attackAnimTimer = 1.4;

    for (let i = projectiles.bullets.length - 1; i >= 0; i--) {
      if (projectiles.bullets[i].owner === 'enemy') {
        effects.spawnParticles(projectiles.bullets[i].x, projectiles.bullets[i].y, 3, '#c084fc', 12, 42, 0.24, 2);
        projectiles.bullets.splice(i, 1);
      }
    }
    effects.telegraphs.length = 0;
    effects.hazards.length = 0;

    effects.blackHole.state = 'swallowing';
    effects.blackHole.swallowStartRadius = effects.blackHole.radius;
    effects.blackHole.duration = 1.35;
    effects.blackHole.timer = 1.35;
    effects.blackHole.swallowTargetX = this.x;
    effects.blackHole.swallowTargetY = this.y + 8;

    soundEngine.playBlackHoleSwallow();
    effects.addShake(4.2, 1.1, shakeEnabled);
    effects.addScreenFlash('#e879f9', 0.32);
    effects.spawnShockwave(effects.blackHole.x, effects.blackHole.y, 110, '#67e8f9', 0.5, 3);
  }

  completeBlackHoleExecution(
    projectiles: ProjectileManager,
    effects: EffectsManager,
    shakeEnabled: boolean
  ): void {
    if (this.isDead) return;
    this.hp = 0;
    this.triggerDeath(projectiles, effects, shakeEnabled);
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
      this.dashTimer = 0;
      this.windupLockTimer = 0;
      this.fireChargeTimer = 0;
      this.jumpActive = false;
      this.jumpHeight = 0;
      this.pendingActions.length = 0;
      this.shroudTimer = 0;
      this.mirrorStanceTimer = 0;
      this.patternBag = [];
      this.lastPatternSlot = -1;
      // Clear enemy bullets & telegraphs on phase transition for fair reset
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
      effects.telegraphs.length = 0;
      effects.icePillars.length = 0;
      effects.iceWalls.length = 0;
      effects.magneticField = null;
      effects.voidRifts.length = 0;
      effects.prismNodes.length = 0;
      effects.frostBlossoms.length = 0;
      this.mirrorClones.length = 0;
      this.echoPhantom = null;
      soundEngine.playPhaseTransition();
      soundEngine.setBgmPhase(this.phase);
      effects.spawnShockwave(this.x, this.y, 76, this.config.accentColor, 0.4, 2.5);
      effects.spawnParticles(this.x, this.y, 26, this.config.accentColor, 35, 120, 0.45, 2);
      effects.addShake(3.4, 0.25, shakeEnabled);

      if (this.config.id === 0 && nextPhase === 2) {
        this.startWardenPillarCoverSequence(effects, true);
      } else if (this.config.id === 2 && nextPhase === 2) {
        this.startWatcherMagneticFieldSequence(effects, projectiles, true);
      } else if (this.config.id === 3 && nextPhase === 3) {
        this.phaseTransitionTimer = 1.05;
        this.aiTimer = 1.05;
        effects.spawnMirrorCrack(this.x, this.y, 10, 290, 2.2, true);
        effects.addScreenFlash('#e0f2fe', 0.42);
        effects.spawnShockwave(this.x, this.y, 118, '#ffffff', 0.5, 3);
        soundEngine.playMirrorTransition();
        this.onBanner?.('PHASE 3 — 거울 성소에 균열이 번집니다!');
      } else {
        this.phaseTransitionTimer = 0.85;
        this.aiTimer = 0.9;
        this.onBanner?.(`PHASE ${this.phase} — ${this.config.name}의 기세가 격렬해집니다`);
      }
    }
  }

  private startWatcherMagneticFieldSequence(
    effects: EffectsManager,
    projectiles: ProjectileManager,
    isPhaseIntro: boolean
  ): void {
    const cx = GAME_WIDTH / 2;
    const cy = (ARENA_MARGIN_TOP + (GAME_HEIGHT - ARENA_MARGIN_BOTTOM)) / 2; // 140
    const shrinkDur = 2.4;
    const spinDur = 10.0;

    this.groggyTimer = 0;
    if (isPhaseIntro) {
      this.posture = 0;
    }
    this.phaseTransitionTimer = 0;
    this.dashTimer = 0;
    this.windupLockTimer = 0;
    this.fireChargeTimer = 0;
    this.shroudTimer = 0;
    this.p2InvulnActive = true;
    this.p2SequenceTimer = shrinkDur + spinDur + 0.35;
    this.magneticFieldCooldown = 22.0;
    this.aiTimer = 0.8;

    this.onBanner?.(
      isPhaseIntro
        ? 'PHASE 2 — 감시자가 심연의 자기장을 전개합니다! 중앙 원 안으로 들어가세요!'
        : '감시자가 다시 심연의 자기장을 전개합니다!'
    );

    // Clear stray enemy bullets and telegraphs cleanly before opening the domain
    for (let i = projectiles.bullets.length - 1; i >= 0; i--) {
      if (projectiles.bullets[i].owner === 'enemy') {
        effects.spawnParticles(projectiles.bullets[i].x, projectiles.bullets[i].y, 2, '#c084fc', 8, 28, 0.2, 1);
        projectiles.bullets.splice(i, 1);
      }
    }
    effects.telegraphs.length = 0;

    // Step 1: Magnetic field begins shrinking slowly toward the center floor circle (r = 86)
    effects.magneticField = {
      x: cx,
      y: cy,
      radius: 252,
      startRadius: 252,
      targetRadius: 86,
      state: 'shrinking',
      timer: shrinkDur,
      duration: shrinkDur,
      pulseTime: 0,
    };

    // Glide Watcher smoothly to arena center (peakHeight = 0 so no jump arc)
    this.startJump(cx, cy, 0.85, 0, 0, () => {
      if (this.isDead) return;
      effects.spawnShockwave(cx, cy, 36, '#c084fc', 0.28, 2);
      effects.spawnParticles(cx, cy, 16, '#a855f7', 20, 75, 0.35, 2);
    });

    // Step 2: Once magnetic field locks at r = 86, activate 10s Shroud + rotating bullet spokes + lasers
    this.schedule(shrinkDur, () => {
      if (this.isDead) return;
      this.p2InvulnActive = false;
      this.shroudTimer = spinDur;
      effects.spawnShockwave(cx, cy, 48, '#a855f7', 0.36, 2.5);
      effects.addShake(2.8, 0.2, this.shakeEnabled);
      soundEngine.playPhaseTransition();

      // Orient 4 curved spiral arms (90 deg apart) so the player starts centered inside a safe quadrant gap
      const playerAngle = Math.atan2(this.aimY - cy, this.aimX - cx);
      const startAngle = playerAngle + Math.PI / 4 + 0.36;
      const spokeRadii = [26, 38, 50, 62, 74, 83];
      for (let arm = 0; arm < 4; arm++) {
        const armBaseAngle = startAngle + arm * (Math.PI / 2);
        for (const r of spokeRadii) {
          const curveLag = ((r - 26) / 57) * 0.72;
          const bulletAngle = armBaseAngle - curveLag;
          projectiles.spawn({
            x: cx + Math.cos(bulletAngle) * r,
            y: cy + Math.sin(bulletAngle) * r,
            vx: 0,
            vy: 0,
            owner: 'enemy',
            element: 'void',
            motion: 'orbiter',
            reflectable: false,
            life: spinDur + 0.1,
            orbitCenterX: cx,
            orbitCenterY: cy,
            orbitRadius: r,
            orbitAngle: bulletAngle,
            orbitAngularSpeed: 0.78,
          });
        }
      }

      // Fire 4 telegraphed Void Lasers while the player orbits inside the circle
      const laserTimes = [1.5, 3.8, 6.1, 8.3];
      for (const lt of laserTimes) {
        this.schedule(lt, () => {
          if (this.isDead) return;
          const angle = Math.atan2(this.aimY - cy, this.aimX - cx);
          const x2 = cx + Math.cos(angle) * 520;
          const y2 = cy + Math.sin(angle) * 520;
          this.startFireCharge(0.3, true);
          effects.telegraphs.push({
            kind: 'line',
            x: cx,
            y: cy,
            x2,
            y2,
            radius: 12,
            width: 14,
            timer: 0.85,
            duration: 0.85,
            color: '#e879f9',
          });
          this.schedule(0.85, () => {
            if (this.isDead) return;
            effects.hazards.push({
              kind: 'beam',
              x: cx,
              y: cy,
              x2,
              y2,
              radius: 7,
              width: 14,
              life: 0.34,
              maxLife: 0.34,
              color: '#a855f7',
              damageAppliedToPlayer: false,
            });
            effects.addShake(2.2, 0.14, this.shakeEnabled);
            soundEngine.playUltimateRelease();
          });
        });
      }
    });

    // Step 3: After 10s, stop shroud & orbiting bullets and slowly fade away the magnetic field
    this.schedule(shrinkDur + spinDur, () => {
      if (this.isDead) return;
      this.shroudTimer = 0;
      for (let i = projectiles.bullets.length - 1; i >= 0; i--) {
        const b = projectiles.bullets[i];
        if (b.owner === 'enemy' && b.motion === 'orbiter') {
          effects.spawnParticles(b.x, b.y, 4, '#c084fc', 12, 42, 0.28, 2);
          projectiles.bullets.splice(i, 1);
        }
      }
      if (effects.magneticField) {
        effects.magneticField.state = 'fading';
        effects.magneticField.duration = 1.6;
        effects.magneticField.timer = 1.6;
      }
      effects.spawnShockwave(cx, cy, 86, '#d8b4fe', 0.4, 2);
      soundEngine.playPhaseTransition();
    });
  }

  private startWardenPillarCoverSequence(effects: EffectsManager, isPhaseIntro: boolean): void {
    const cx = GAME_WIDTH / 2;
    const cy = 134;
    const jumpDur = 1.15;
    this.groggyTimer = 0;
    if (isPhaseIntro) {
      this.posture = 0;
    }
    this.phaseTransitionTimer = 0;
    this.p2InvulnActive = isPhaseIntro;
    this.p2SequenceTimer = 4.55;
    this.pillarCoverCooldown = 14.0;
    this.aiTimer = 0.85;
    this.onBanner?.(
      isPhaseIntro
        ? 'PHASE 2 — 수호자가 중앙으로 크게 도약합니다!'
        : '수호자가 다시 중앙으로 도약합니다!'
    );

    // Clear any stale pillars and mark center landing spot during the slower jump
    effects.pillars.length = 0;
    effects.telegraphs.push({
      kind: 'circle',
      x: cx,
      y: cy,
      radius: 22,
      timer: jumpDur,
      duration: jumpDur,
      color: '#fb923c',
    });

    // Step 1: Deliberate, high leap to arena center
    this.startJump(cx, cy, jumpDur, 72, 0, () => {
      if (this.isDead) return;
      effects.spawnShockwave(cx, cy, 42, '#fb923c', 0.3, 2);
      effects.spawnParticles(cx, cy, 18, '#f97316', 25, 95, 0.35, 2);
      effects.addShake(3.0, 0.18, this.shakeEnabled);
      soundEngine.playBossStagger();

      // Step 2: Summon 4 pillars around the center (telegraph -> rising eruption deals damage)
      const pillarPositions: Array<[number, number]> = [
        [162, 88],
        [318, 88],
        [162, 180],
        [318, 180],
      ];
      for (const [px, py] of pillarPositions) {
        effects.pillars.push({
          x: px,
          y: py,
          radius: 13,
          state: 'telegraph',
          timer: 0.72,
          duration: 0.72,
          riseProgress: 0,
          eruptDamageApplied: false,
        });
      }

      // Pillar eruption sound & shake when rising starts
      this.schedule(0.72, () => {
        if (this.isDead) return;
        soundEngine.playPillarErupt();
        effects.addShake(3.4, 0.24, this.shakeEnabled);
      });

      // Step 3: Boss charges a massive center jump-slam shockwave -> hide behind pillars!
      this.schedule(1.0, () => {
        if (this.isDead) return;
        this.windupLockTimer = 1.35;
        this.onBanner?.('거대 충격파 예고 — 기둥 뒤 그림자로 숨으세요!');
        effects.telegraphs.push({
          kind: 'ring',
          x: cx,
          y: cy,
          radius: 265,
          timer: 1.35,
          duration: 1.35,
          color: '#ef4444',
        });

        // Dramatic in-place hop right before slamming down
        this.schedule(0.95, () => {
          if (this.isDead) return;
          this.startJump(cx, cy, 0.4, 34, 0, () => {
            if (this.isDead) return;
            effects.hazards.push({
              kind: 'arena_cover_wave',
              x: cx,
              y: cy,
              radius: 14,
              maxRadius: 270,
              width: 11,
              life: 0.62,
              maxLife: 0.62,
              color: '#f97316',
              damageAppliedToPlayer: false,
            });
            effects.spawnShockwave(cx, cy, 64, '#fde047', 0.42, 3);
            effects.spawnParticles(cx, cy, 30, '#fb923c', 40, 140, 0.5, 2);
            effects.addShake(4.4, 0.35, this.shakeEnabled);
            effects.addScreenFlash('#f97316', 0.24);
            soundEngine.playPhaseTransition();

            // Pillars crumble after blocking the shockwave
            this.schedule(0.72, () => {
              for (const pil of effects.pillars) {
                pil.state = 'crumbling';
                pil.duration = 0.32;
                pil.timer = 0.32;
              }
            });
          });
        });
      });
    });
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
    if (this.reflectPostureDecayTimer > 0) {
      this.reflectPostureDecayTimer = Math.max(0, this.reflectPostureDecayTimer - dt);
    }
    for (let i = this.mirrorClones.length - 1; i >= 0; i--) {
      const cl = this.mirrorClones[i];
      cl.life -= dt;
      if (cl.life <= 0) {
        effects.spawnParticles(cl.x, cl.y, 10, '#67e8f9', 16, 56, 0.28, 2);
        this.mirrorClones.splice(i, 1);
      }
    }
    if (this.echoPhantom) {
      const ep = this.echoPhantom;
      ep.elapsed += dt;
      const py = Math.max(30, this.y - 22 - (this.jumpActive ? this.jumpHeight : 0));
      if (ep.elapsed >= ep.duration) {
        effects.spawnShockwave(this.x, py, 34, '#67e8f9', 0.24, 1.5);
        effects.spawnParticles(this.x, py, 14, '#67e8f9', 18, 72, 0.34, 2);
        effects.spawnParticles(this.x, py, 8, ep.rimColor, 14, 58, 0.28, 1);
        this.echoPhantom = null;
      } else if (Math.random() < dt * 10) {
        const a = Math.random() * Math.PI * 2;
        effects.spawnParticles(
          this.x + Math.cos(a) * 18,
          py + Math.sin(a) * 22,
          1,
          Math.random() < 0.35 ? ep.rimColor : '#a5f3fc',
          4,
          16,
          0.26,
          1
        );
      }
    }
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
    if (this.p2SequenceTimer > 0) {
      this.p2SequenceTimer = Math.max(0, this.p2SequenceTimer - dt);
      if (this.p2SequenceTimer === 0) {
        this.p2InvulnActive = false;
      }
    } else if (this.config.id === 0 && this.phase >= 2 && this.pillarCoverCooldown > 0) {
      this.pillarCoverCooldown = Math.max(0, this.pillarCoverCooldown - dt);
    } else if (this.config.id === 2 && this.phase >= 2 && this.magneticFieldCooldown > 0) {
      this.magneticFieldCooldown = Math.max(0, this.magneticFieldCooldown - dt);
    }
    if (this.phaseTransitionTimer > 0) {
      this.phaseTransitionTimer = Math.max(0, this.phaseTransitionTimer - dt);
      return;
    }

    // Groggy state
    if (this.groggyTimer > 0 && this.p2SequenceTimer <= 0) {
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

    // Airborne jump arc update (Leap Slam & Warden P2 center jump)
    if (this.jumpActive) {
      this.jumpTimer += dt;
      const progress = Math.min(1, this.jumpTimer / Math.max(0.01, this.jumpDuration));
      if (this.jumpTrackLockT > 0) {
        if (progress < this.jumpTrackLockT) {
          const pad = 24;
          const clampedPx = Math.max(ARENA_MARGIN_X + pad, Math.min(GAME_WIDTH - ARENA_MARGIN_X - pad, playerX));
          const clampedPy = Math.max(ARENA_MARGIN_TOP + pad, Math.min(GAME_HEIGHT - ARENA_MARGIN_BOTTOM - pad, playerY));
          this.jumpTargetX += (clampedPx - this.jumpTargetX) * Math.min(1, dt * 11);
          this.jumpTargetY += (clampedPy - this.jumpTargetY) * Math.min(1, dt * 11);
        } else if (!this.jumpLockTelegraphSpawned) {
          this.jumpLockTelegraphSpawned = true;
          const rem = Math.max(0.08, (1 - progress) * this.jumpDuration);
          effects.telegraphs.push({
            kind: 'circle',
            x: this.jumpTargetX,
            y: this.jumpTargetY,
            radius: 26,
            timer: rem,
            duration: rem,
            color: '#ef4444',
          });
        }
      }

      const ease = 1 - Math.pow(1 - progress, 1.35);
      this.x = this.jumpStartX + (this.jumpTargetX - this.jumpStartX) * ease;
      this.y = this.jumpStartY + (this.jumpTargetY - this.jumpStartY) * ease;
      this.jumpHeight = Math.sin(progress * Math.PI) * this.jumpPeakHeight;

      if (progress >= 1) {
        this.jumpActive = false;
        this.jumpHeight = 0;
        this.x = this.jumpTargetX;
        this.y = this.jumpTargetY;
        const onLand = this.jumpOnLand;
        this.jumpOnLand = null;
        this.attackAnimTimer = 0.36;
        onLand?.();
      }
      return;
    }

    // Last Stand states (Watcher Black Hole / Mirror King Kaleidoscope Judgment)
    if (this.lastStandActive) {
      if (this.config.id === 3) {
        this.x += (GAME_WIDTH / 2 - this.x) * Math.min(1, dt * 4);
        this.y += (68 - this.y) * Math.min(1, dt * 4);
        this.mirrorFinaleTimer += dt;

        // Keep running the Judgment cycle until the player reflects the Core Mirror Orb
        if (!this.mirrorCoreFired) {
          const prev = this.mirrorFinaleTimer - dt;
          if (prev < 0.85 && this.mirrorFinaleTimer >= 0.85) {
            this.fireKaleidoscopeRing(8, 2, 120, projectiles, effects);
          } else if (prev < 2.35 && this.mirrorFinaleTimer >= 2.35) {
            this.fireMirrorPrismSplit(4, playerX, playerY, projectiles, effects, false);
          } else if (prev < 4.05 && this.mirrorFinaleTimer >= 4.05) {
            this.fireKaleidoscopeRing(10, 2, 126, projectiles, effects);
          } else if (prev < 5.65 && this.mirrorFinaleTimer >= 5.65) {
            // Aimed unreflectable mirror darts + bouncing flankers
            this.startFireCharge(0.24, true);
            this.schedule(0.24, () => {
              if (this.isDead || !this.lastStandActive) return;
              const base = Math.atan2(playerY - this.y, playerX - this.x);
              for (const off of [-0.34, 0, 0.34]) {
                projectiles.spawn({
                  x: this.x,
                  y: this.y,
                  vx: Math.cos(base + off) * 138,
                  vy: Math.sin(base + off) * 138,
                  owner: 'enemy',
                  element: 'none',
                  reflectable: false,
                });
              }
              for (const off of [-0.72, -0.5, 0.5, 0.72]) {
                projectiles.spawn({
                  x: this.x,
                  y: this.y,
                  vx: Math.cos(base + off) * 122,
                  vy: Math.sin(base + off) * 122,
                  owner: 'enemy',
                  element: 'none',
                  reflectable: true,
                  bouncesLeft: 2,
                  life: 7.5,
                });
              }
              soundEngine.playEnemyFire();
            });
          } else if (prev < 7.45 && this.mirrorFinaleTimer >= 7.45) {
            this.fireMirrorPrismSplit(5, playerX, playerY, projectiles, effects, true);
          } else if (prev < 9.55 && this.mirrorFinaleTimer >= 9.55) {
            this.fireKaleidoscopeRing(12, 2, 130, projectiles, effects);
          } else if (prev < 11.15 && this.mirrorFinaleTimer >= 11.15) {
            this.mirrorCoreFired = true;
            this.shouldRefreshPlayerReflect = true;
            this.startFireCharge(1.05, false);
            effects.spawnShockwave(this.x, this.y, 82, '#fde047', 0.48, 2.5);
            effects.spawnMirrorCrack(this.x, this.y, 9, 260, 1.5, false);
            soundEngine.playPhaseTransition();
            this.schedule(1.05, () => {
              if (this.isDead || !this.lastStandActive) return;
              const a = Math.atan2(playerY - this.y, playerX - this.x);
              projectiles.spawn({
                x: this.x,
                y: this.y + 8,
                vx: Math.cos(a) * 72,
                vy: Math.sin(a) * 72,
                radius: 9,
                owner: 'enemy',
                element: 'none',
                reflectable: true,
                isMirrorCore: true,
                life: 8.5,
              });
              effects.spawnShockwave(this.x, this.y, 52, '#ffffff', 0.34, 2);
              soundEngine.playUltimateRelease();
            });
          }
        } else {
          // If the player dodged/missed the Core Orb, reprise the climax barrage then fire again
          const coreExists = projectiles.bullets.some((b) => b.isMirrorCore);
          if (!coreExists && this.mirrorFinaleTimer >= 13.0) {
            this.mirrorCoreFired = false;
            this.mirrorFinaleTimer = 7.2;
          }
        }
        return;
      }

      if (this.lastStandSwallowing && effects.blackHole) {
        const bh = effects.blackHole;
        const p = 1 - Math.max(0, bh.timer) / Math.max(0.01, bh.duration);
        const pullEase = p * p;
        this.x = this.swallowStartX + (bh.x - this.swallowStartX) * pullEase;
        this.y = this.swallowStartY + (bh.y - this.swallowStartY) * pullEase;
        return;
      }
      this.x += (GAME_WIDTH / 2 - this.x) * Math.min(1, dt * 4);
      this.y += (58 - this.y) * Math.min(1, dt * 4);
      this.lastStandAttackTimer -= dt;
      if (this.lastStandAttackTimer <= 0) {
        this.lastStandWaveCount++;
        const isReflectableVolley = this.lastStandWaveCount % 2 === 1;
        this.startFireCharge(0.24, !isReflectableVolley);
        const waveType = this.lastStandWaveCount;
        this.schedule(0.24, () => {
          if (this.isDead || !this.lastStandActive || this.lastStandSwallowing) return;
          const base = Math.atan2(playerY - this.y, playerX - this.x);
          if (waveType % 2 === 1) {
            // Reflectable void fan — reflect straight into the Black Hole for huge overload charge!
            for (let k = -2; k <= 2; k++) {
              const a = base + k * 0.24;
              projectiles.spawn({
                x: this.x,
                y: this.y,
                vx: Math.cos(a) * 102,
                vy: Math.sin(a) * 102,
                owner: 'enemy',
                element: 'void',
                reflectable: true,
              });
            }
          } else {
            // Unreflectable wide void arc — weave/dash while firing at the Black Hole
            for (let k = -2; k <= 2; k++) {
              const a = base + k * 0.34;
              projectiles.spawn({
                x: this.x,
                y: this.y,
                vx: Math.cos(a) * 112,
                vy: Math.sin(a) * 112,
                owner: 'enemy',
                element: 'void',
                reflectable: false,
              });
            }
          }
          soundEngine.playEnemyFire();
        });
        this.lastStandAttackTimer = 1.45;
      }
      return;
    }

    // Hold movement & pattern scheduler while Phase 2 invulnerable sequence runs
    if (this.p2SequenceTimer > 0) {
      return;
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
      this.updateMovement(dt * speedFactor, playerX, playerY, effects.iceWalls.length > 0);
    }

    // Pattern scheduler (brisker cadence across phases for tighter combat pressure)
    const paceMult = this.phase >= 3 ? 1.22 : this.phase >= 2 ? 1.15 : 1.08;
    this.aiTimer -= dt * paceMult * (this.isSlowed ? 0.72 : 1.0);
    if (
      this.aiTimer <= 0 &&
      this.dashTimer <= 0 &&
      this.windupLockTimer <= 0 &&
      effects.iceWalls.length === 0
    ) {
      this.executeNextPattern(playerX, playerY, projectiles, effects);
    }
  }

  private updateMovement(
    dt: number,
    playerX: number,
    playerY: number,
    holdUpperCenter = false
  ): void {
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
      // Frost Witch glides in wide upper arcs (hovers center-top while closing ice walls advance)
      const tx = holdUpperCenter ? cx : cx + Math.sin(this.moveTime * 0.9) * 125;
      const ty = holdUpperCenter ? 64 : 78 + Math.cos(this.moveTime * 1.3) * 24;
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

  private pickRandomSlot(count: number): number {
    if (count <= 1) return 0;
    if (this.patternBag.length === 0) {
      const arr = Array.from({ length: count }, (_, i) => i);
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      if (arr.length > 1 && arr[arr.length - 1] === this.lastPatternSlot) {
        [arr[arr.length - 1], arr[0]] = [arr[0], arr[arr.length - 1]];
      }
      this.patternBag = arr;
    }
    const next = this.patternBag.pop()!;
    this.lastPatternSlot = next;
    return next;
  }

  private executeNextPattern(
    playerX: number,
    playerY: number,
    projectiles: ProjectileManager,
    effects: EffectsManager
  ): void {
    const id = this.config.id;
    this.attackAnimTimer = 0.45;

    if (id === 0) {
      if (this.phase >= 2 && this.pillarCoverCooldown <= 0 && effects.pillars.length === 0) {
        effects.telegraphs.length = 0;
        this.startWardenPillarCoverSequence(effects, false);
        return;
      }
      this.runWardenPattern(this.pickRandomSlot(5), playerX, playerY, projectiles, effects);
    } else if (id === 1) {
      const witchSlots = this.phase >= 2 && effects.iceWalls.length === 0 ? 6 : 5;
      this.runWitchPattern(this.pickRandomSlot(witchSlots), playerX, playerY, projectiles, effects);
    } else if (id === 2) {
      if (this.phase >= 2 && this.magneticFieldCooldown <= 0 && !effects.magneticField) {
        this.startWatcherMagneticFieldSequence(effects, projectiles, false);
        return;
      }
      this.runWatcherPattern(this.pickRandomSlot(6), playerX, playerY, projectiles, effects);
    } else {
      const phaseSlots = this.phase === 1 ? 5 : this.phase === 2 ? 6 : 7;
      this.runMirrorKingPattern(this.pickRandomSlot(phaseSlots), playerX, playerY, projectiles, effects);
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
      // Telegraphed Flame Sword Charge + 6s homing unreflectable ember spikes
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
        // Leave 6s homing unreflectable ember spikes behind
        for (let s = 0; s < (p2 ? 4 : 3); s++) {
          this.schedule(s * 0.08, () => {
            if (this.isDead || this.isGroggy) return;
            const perp = angle + Math.PI / 2;
            const sign = s % 2 === 0 ? 1 : -1;
            projectiles.spawn({
              x: this.x,
              y: this.y,
              vx: Math.cos(perp) * 58 * sign,
              vy: Math.sin(perp) * 58 * sign,
              owner: 'enemy',
              element: 'fire',
              motion: 'homing',
              homingTurnRate: p2 ? 1.65 : 1.4,
              reflectable: false,
              life: 6.0,
            });
          });
        }
      });
      this.aiTimer = 1.9;
    } else if (slot === 3) {
      // Leap Slam directly onto the player's position
      this.windupLockTimer = 0.24;
      this.schedule(0.24, () => {
        if (this.isDead || this.isGroggy) return;
        const pad = 24;
        const initX = Math.max(ARENA_MARGIN_X + pad, Math.min(GAME_WIDTH - ARENA_MARGIN_X - pad, playerX));
        const initY = Math.max(ARENA_MARGIN_TOP + pad, Math.min(GAME_HEIGHT - ARENA_MARGIN_BOTTOM - pad, playerY));
        this.startJump(initX, initY, 0.72, 54, 0.45, () => {
          if (this.isDead || this.isGroggy) return;
          effects.hazards.push({
            kind: 'fire_slam',
            x: this.x,
            y: this.y,
            radius: 26,
            life: 0.14,
            maxLife: 0.14,
            color: '#f97316',
            damageAppliedToPlayer: false,
          });
          effects.spawnShockwave(this.x, this.y, 44, '#fb923c', 0.3, 2.5);
          effects.spawnParticles(this.x, this.y, 20, '#f97316', 28, 102, 0.36, 2);
          soundEngine.playBossStagger();
          const orbs = p2 ? 8 : 6;
          for (let i = 0; i < orbs; i++) {
            const a = (Math.PI * 2 * i) / orbs;
            projectiles.spawn({
              x: this.x,
              y: this.y,
              vx: Math.cos(a) * (p2 ? 105 : 90),
              vy: Math.sin(a) * (p2 ? 105 : 90),
              owner: 'enemy',
              element: 'fire',
              reflectable: true,
            });
          }
        });
      });
      this.aiTimer = p2 ? 1.8 : 2.05;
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
      if (!p2) {
        // Phase 1: Telegraphed ground ice zones
        const zones = 3;
        for (let i = 0; i < zones; i++) {
          const zx =
            i === 0
              ? playerX
              : ARENA_MARGIN_X + 45 + Math.random() * (GAME_WIDTH - ARENA_MARGIN_X * 2 - 90);
          const zy =
            i === 0
              ? playerY
              : ARENA_MARGIN_TOP + 35 + Math.random() * (GAME_HEIGHT - ARENA_MARGIN_TOP - ARENA_MARGIN_BOTTOM - 70);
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
        // Phase 2: Falling Ice Pillars that stand for 3s then shatter in an AoE blast
        this.startFireCharge(0.24);
        const count = 4;
        const chosen: Array<[number, number]> = [];
        const minX = ARENA_MARGIN_X + 38;
        const maxX = GAME_WIDTH - ARENA_MARGIN_X - 38;
        const minY = ARENA_MARGIN_TOP + 32;
        const maxY = GAME_HEIGHT - ARENA_MARGIN_BOTTOM - 32;

        for (let i = 0; i < count; i++) {
          let px = Math.max(minX, Math.min(maxX, playerX));
          let py = Math.max(minY, Math.min(maxY, playerY));
          if (i > 0) {
            for (let attempt = 0; attempt < 16; attempt++) {
              const cx = minX + Math.random() * (maxX - minX);
              const cy = minY + Math.random() * (maxY - minY);
              if (chosen.every(([ox, oy]) => Math.hypot(cx - ox, cy - oy) >= 56)) {
                px = cx;
                py = cy;
                break;
              }
              px = cx;
              py = cy;
            }
          }
          chosen.push([px, py]);
          const dropX = px;
          const dropY = py;
          this.schedule(0.2 + i * 0.11, () => {
            if (this.isDead || this.isGroggy) return;
            effects.icePillars.push({
              x: dropX,
              y: dropY,
              radius: 8,
              impactRadius: 16,
              explodeRadius: 42,
              state: 'telegraph',
              timer: 0.55,
              duration: 0.55,
              fallHeight: 195,
            });
            soundEngine.playEnemyFire();
          });
        }
        this.aiTimer = 2.15;
      }
    } else if (slot === 3) {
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
    } else if (slot === 4) {
      // Snowflake Blossom (눈꽃 개화): floating crystals that rotate & burst into 6 reflectable ice shards
      this.startFireCharge(0.2);
      const count = p2 ? 3 : 2;
      const minX = ARENA_MARGIN_X + 42;
      const maxX = GAME_WIDTH - ARENA_MARGIN_X - 42;
      const minY = ARENA_MARGIN_TOP + 34;
      const maxY = GAME_HEIGHT - ARENA_MARGIN_BOTTOM - 34;
      const chosen: Array<[number, number]> = [];

      for (let i = 0; i < count; i++) {
        let bx = minX + Math.random() * (maxX - minX);
        let by = minY + Math.random() * (maxY - minY);
        let bestScore = -1;

        for (let attempt = 0; attempt < 24; attempt++) {
          const cx = minX + Math.random() * (maxX - minX);
          const cy = minY + Math.random() * (maxY - minY);
          const playerDist = Math.hypot(cx - playerX, cy - playerY);
          const minOtherDist =
            chosen.length === 0
              ? 999
              : Math.min(...chosen.map(([ox, oy]) => Math.hypot(cx - ox, cy - oy)));
          if (playerDist >= 58 && minOtherDist >= 60) {
            bx = cx;
            by = cy;
            break;
          }
          const score = Math.min(playerDist, 58) + Math.min(minOtherDist, 60);
          if (score > bestScore) {
            bestScore = score;
            bx = cx;
            by = cy;
          }
        }

        chosen.push([bx, by]);
        const blossom = {
          x: bx,
          y: by,
          life: 0.95,
          maxLife: 0.95,
          pulseTime: 0,
          rotation: Math.random() * Math.PI * 2,
        };
        effects.frostBlossoms.push(blossom);

        const isPrimarySound = i === 0;
        const speed = p2 ? 112 : 98;
        this.schedule(0.95, () => {
          if (this.isDead || this.isGroggy) return;
          const burstAngle = blossom.rotation;
          for (let k = 0; k < 6; k++) {
            const a = burstAngle + (Math.PI * 2 * k) / 6;
            projectiles.spawn({
              x: blossom.x,
              y: blossom.y,
              vx: Math.cos(a) * speed,
              vy: Math.sin(a) * speed,
              owner: 'enemy',
              element: 'ice',
              reflectable: true,
            });
          }
          if (isPrimarySound) {
            soundEngine.playSnowflakeBloom();
          }
        });
      }
      soundEngine.playEnemyFire();
      this.aiTimer = p2 ? 2.0 : 2.15;
    } else if (slot === 5) {
      // Phase 2 Closing Ice Walls (압박하는 빙벽): full-height walls close from both sides
      // Each wall has 1 glowing cracked weak block (5 hits to shatter) + light bullet pressure
      const wallWidth = 14;
      const halfW = wallWidth * 0.5;
      const yTop = ARENA_MARGIN_TOP;
      const yBottom = GAME_HEIGHT - ARENA_MARGIN_BOTTOM;
      const leftStart = ARENA_MARGIN_X + halfW;
      const rightStart = GAME_WIDTH - ARENA_MARGIN_X - halfW;
      const centerX = GAME_WIDTH * 0.5;
      const leftWeak = 2 + Math.floor(Math.random() * 4); // segments 2..5
      let rightWeak = 2 + Math.floor(Math.random() * 4);
      if (rightWeak === leftWeak) {
        rightWeak = 2 + ((leftWeak - 2 + 1 + Math.floor(Math.random() * 3)) % 4);
      }

      effects.iceWalls.push(
        {
          side: 'left',
          x: leftStart,
          startX: leftStart,
          targetX: centerX - halfW,
          width: wallWidth,
          yTop,
          yBottom,
          state: 'telegraph',
          timer: 0.75,
          duration: 0.75,
          weakIndex: leftWeak,
          weakHp: 5,
          weakMaxHp: 5,
          weakBroken: false,
          weakFlashTimer: 0,
          pulseTime: 0,
        },
        {
          side: 'right',
          x: rightStart,
          startX: rightStart,
          targetX: centerX + halfW,
          width: wallWidth,
          yTop,
          yBottom,
          state: 'telegraph',
          timer: 0.75,
          duration: 0.75,
          weakIndex: rightWeak,
          weakHp: 5,
          weakMaxHp: 5,
          weakBroken: false,
          weakFlashTimer: 0,
          pulseTime: 0.6,
        }
      );

      this.startFireCharge(0.32);
      soundEngine.playSnowflakeBloom();

      // Light fair reflectable ice-shard volleys while the walls close in
      this.schedule(1.45, () => {
        if (this.isDead || this.isGroggy || effects.iceWalls.length === 0) return;
        const base = Math.atan2(playerY - this.y, playerX - this.x);
        for (let k = -1; k <= 1; k++) {
          const a = base + k * 0.28;
          projectiles.spawn({
            x: this.x,
            y: this.y,
            vx: Math.cos(a) * 90,
            vy: Math.sin(a) * 90,
            owner: 'enemy',
            element: 'ice',
            reflectable: true,
          });
        }
        soundEngine.playEnemyFire();
      });

      this.schedule(2.75, () => {
        if (this.isDead || this.isGroggy || effects.iceWalls.length === 0) return;
        for (let k = 0; k < 5; k++) {
          const a = Math.PI * 0.26 + (k / 4) * (Math.PI * 0.48);
          projectiles.spawn({
            x: this.x,
            y: this.y,
            vx: Math.cos(a) * 86,
            vy: Math.sin(a) * 86,
            owner: 'enemy',
            element: 'ice',
            reflectable: true,
          });
        }
        soundEngine.playEnemyFire();
      });

      this.schedule(4.05, () => {
        if (this.isDead || this.isGroggy || effects.iceWalls.length === 0) return;
        const base = Math.PI * 0.5;
        for (let k = -1; k <= 1; k++) {
          const a = base + k * 0.3;
          projectiles.spawn({
            x: this.x,
            y: this.y,
            vx: Math.cos(a) * 94,
            vy: Math.sin(a) * 94,
            owner: 'enemy',
            element: 'ice',
            reflectable: true,
          });
        }
        soundEngine.playEnemyFire();
      });

      this.aiTimer = 6.2;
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
      // Abyssal Cross-Vortex: sweeping reflectable void arcs + flanking unreflectable darts
      this.startFireCharge(0.24);
      const waves = p2 ? 3 : 2;
      for (let w = 0; w < waves; w++) {
        this.schedule(0.24 + w * 0.34, () => {
          if (this.isDead || this.isGroggy) return;
          const base = Math.atan2(playerY - this.y, playerX - this.x);
          const dir = w % 2 === 0 ? 1 : -1;
          for (let k = -2; k <= 2; k++) {
            const a = base + k * 0.24 + dir * 0.08;
            projectiles.spawn({
              x: this.x,
              y: this.y,
              vx: Math.cos(a) * (p2 ? 106 : 94),
              vy: Math.sin(a) * (p2 ? 106 : 94),
              owner: 'enemy',
              element: 'void',
              reflectable: Math.abs(k) !== 2,
            });
          }
          soundEngine.playEnemyFire();
        });
      }
      this.aiTimer = p2 ? 1.85 : 2.05;
    } else if (slot === 3) {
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
    } else if (slot === 4) {
      // Normal Pattern 1: Dimensional Void Rifts firing reflectable void orbs from multiple flanks
      const positions: Array<[number, number]> = p2
        ? [
            [72, 92],
            [GAME_WIDTH - 72, 92],
            [GAME_WIDTH / 2 + (Math.random() < 0.5 ? -95 : 95), 210],
          ]
        : [
            [76, 108],
            [GAME_WIDTH - 76, 108],
          ];
      const shots = p2 ? 3 : 2;
      for (const [rx, ry] of positions) {
        effects.voidRifts.push({
          x: rx,
          y: ry,
          life: 0.55 + shots * 0.48 + 0.35,
          maxLife: 0.55 + shots * 0.48 + 0.35,
          openTime: 0.4,
          pulseTime: 0,
        });
        for (let s = 0; s < shots; s++) {
          this.schedule(0.55 + s * 0.48, () => {
            if (this.isDead || this.isGroggy) return;
            const a = Math.atan2(this.aimY - ry, this.aimX - rx);
            projectiles.spawn({
              x: rx,
              y: ry,
              vx: Math.cos(a) * (p2 ? 108 : 96),
              vy: Math.sin(a) * (p2 ? 108 : 96),
              owner: 'enemy',
              element: 'void',
              reflectable: true,
            });
            effects.spawnParticles(rx, ry, 5, '#e879f9', 14, 42, 0.22, 1);
            soundEngine.playEnemyFire();
          });
        }
      }
      this.aiTimer = 2.1;
    } else {
      // Normal Pattern 2: Gravity Inversion Contracting Ring around player
      const ringRadius = 62;
      const cx = Math.max(ARENA_MARGIN_X + ringRadius + 6, Math.min(GAME_WIDTH - ARENA_MARGIN_X - ringRadius - 6, playerX));
      const cy = Math.max(ARENA_MARGIN_TOP + ringRadius + 6, Math.min(GAME_HEIGHT - ARENA_MARGIN_BOTTOM - ringRadius - 6, playerY));
      const count = p2 ? 10 : 8;
      const pauseDur = 0.68;
      const rushSpeed = p2 ? 124 : 108;

      effects.telegraphs.push({
        kind: 'ring',
        x: cx,
        y: cy,
        radius: ringRadius,
        timer: pauseDur,
        duration: pauseDur,
        color: '#c084fc',
      });
      effects.spawnShockwave(cx, cy, ringRadius, '#a855f7', 0.32, 1.5);
      soundEngine.playPhaseTransition();

      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count;
        const bx = cx + Math.cos(a) * ringRadius;
        const by = cy + Math.sin(a) * ringRadius;
        projectiles.spawn({
          x: bx,
          y: by,
          vx: 0,
          vy: 0,
          owner: 'enemy',
          element: 'void',
          reflectable: true,
          life: 4.0,
          delayTimer: pauseDur,
          delayedVx: -Math.cos(a) * rushSpeed,
          delayedVy: -Math.sin(a) * rushSpeed,
        });
      }
      this.aiTimer = p2 ? 1.95 : 2.15;
    }
  }

  // ============================================================
  // BOSS 4: THE MIRROR KING (거울의 왕 - 3 PHASES)
  // ============================================================
  private runMirrorKingPattern(
    slot: number,
    playerX: number,
    playerY: number,
    projectiles: ProjectileManager,
    effects: EffectsManager
  ): void {
    if (this.phase === 1) {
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
      } else if (slot === 2) {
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
      } else if (slot === 3) {
        // Kaleidoscope Wall-Bounce Spread (P1: 6 bolts, 1 bounce)
        this.startFireCharge(0.24);
        this.schedule(0.24, () => {
          if (this.isDead || this.isGroggy) return;
          const base = Math.atan2(playerY - this.y, playerX - this.x);
          for (let i = 0; i < 6; i++) {
            const a = base + (i - 2.5) * 0.34;
            projectiles.spawn({
              x: this.x,
              y: this.y,
              vx: Math.cos(a) * 114,
              vy: Math.sin(a) * 114,
              owner: 'enemy',
              element: 'none',
              reflectable: true,
              bouncesLeft: 1,
              life: 6.5,
            });
          }
          effects.spawnShockwave(this.x, this.y, 28, '#67e8f9', 0.24, 1.5);
          soundEngine.playEnemyFire();
        });
        this.aiTimer = 1.95;
      } else {
        // Prism Split Laser (P1: 3 refracted beams through central crystal)
        this.fireMirrorPrismSplit(3, playerX, playerY, projectiles, effects, false);
        this.aiTimer = 2.05;
      }
    } else if (this.phase === 2) {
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
      } else if (slot === 2) {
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
      } else if (slot === 3) {
        // Kaleidoscope Wall-Bounce Ring (P2: 8 bolts, 2 bounces!)
        this.startFireCharge(0.24);
        this.schedule(0.24, () => {
          if (this.isDead || this.isGroggy) return;
          this.spiralAngle += 0.38;
          for (let i = 0; i < 8; i++) {
            const a = this.spiralAngle + (Math.PI * 2 * i) / 8;
            projectiles.spawn({
              x: this.x,
              y: this.y,
              vx: Math.cos(a) * 118,
              vy: Math.sin(a) * 118,
              owner: 'enemy',
              element: 'none',
              reflectable: true,
              bouncesLeft: 2,
              life: 7.5,
            });
          }
          effects.spawnShockwave(this.x, this.y, 34, '#67e8f9', 0.26, 2);
          soundEngine.playEnemyFire();
        });
        this.aiTimer = 2.1;
      } else if (slot === 4) {
        // Prism Split Laser (P2: 4 refracted beams!)
        this.fireMirrorPrismSplit(4, playerX, playerY, projectiles, effects, false);
        this.aiTimer = 2.05;
      } else {
        // Mirage Duel (P2 exclusive): 2 translucent mirror clones + synchronized volleys!
        const slots = [
          { x: 112, y: 92 },
          { x: GAME_WIDTH - 112, y: 92 },
          { x: GAME_WIDTH / 2, y: 74 },
        ];
        // Shuffle anchor positions so real King location is unpredictable
        for (let i = slots.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [slots[i], slots[j]] = [slots[j], slots[i]];
        }
        effects.spawnShockwave(this.x, this.y, 32, '#67e8f9', 0.28, 2);
        effects.spawnParticles(this.x, this.y, 14, '#a5f3fc', 18, 72, 0.3, 2);
        this.x = slots[0].x;
        this.y = slots[0].y;
        effects.spawnShockwave(this.x, this.y, 34, '#fde047', 0.26, 2);

        const cloneLife = 4.35;
        this.mirrorClones = [
          { x: slots[1].x, y: slots[1].y, life: cloneLife, maxLife: cloneLife, shimmerOffset: 0.4 },
          { x: slots[2].x, y: slots[2].y, life: cloneLife, maxLife: cloneLife, shimmerOffset: 2.1 },
        ];
        for (const cl of this.mirrorClones) {
          effects.spawnShockwave(cl.x, cl.y, 26, '#67e8f9', 0.24, 1.5);
          effects.spawnParticles(cl.x, cl.y, 10, '#a5f3fc', 14, 52, 0.26, 2);
        }
        soundEngine.playMirrorTransition();

        // 2 synchronized volleys: real King fires bright 3-bolt fan, clones fire faded 2-bolt mirage
        for (let w = 0; w < 2; w++) {
          this.schedule(0.62 + w * 1.48, () => {
            if (this.isDead || this.isGroggy || this.mirrorClones.length === 0) return;
            const realBase = Math.atan2(playerY - this.y, playerX - this.x);
            for (const off of [-0.22, 0, 0.22]) {
              const a = realBase + off;
              projectiles.spawn({
                x: this.x,
                y: this.y,
                vx: Math.cos(a) * 124,
                vy: Math.sin(a) * 124,
                owner: 'enemy',
                element: 'none',
                reflectable: true,
              });
            }
            for (const cl of this.mirrorClones) {
              const cb = Math.atan2(playerY - cl.y, playerX - cl.x);
              for (const off of [-0.18, 0.18]) {
                const a = cb + off;
                projectiles.spawn({
                  x: cl.x,
                  y: cl.y,
                  vx: Math.cos(a) * 96,
                  vy: Math.sin(a) * 96,
                  owner: 'enemy',
                  element: 'none',
                  reflectable: true,
                  isMirageFake: true,
                });
              }
            }
            soundEngine.playEnemyFire();
          });
        }
        this.aiTimer = 3.25;
      }
    } else {
      // PHASE 3: ELEMENTAL CONVERGENCE (Fire + Ice + Lightning)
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
        // Kaleidoscope Elemental Bounce (P3: 10 bouncing mixed-element bolts!)
        this.startFireCharge(0.24);
        this.schedule(0.24, () => {
          if (this.isDead || this.isGroggy) return;
          this.spiralAngle += 0.42;
          const elems: BulletElement[] = ['fire', 'ice', 'lightning', 'none'];
          for (let i = 0; i < 10; i++) {
            const a = this.spiralAngle + (Math.PI * 2 * i) / 10;
            projectiles.spawn({
              x: this.x,
              y: this.y,
              vx: Math.cos(a) * 122,
              vy: Math.sin(a) * 122,
              owner: 'enemy',
              element: elems[i % elems.length],
              reflectable: true,
              bouncesLeft: 2,
              life: 7.5,
            });
          }
          effects.spawnShockwave(this.x, this.y, 38, '#67e8f9', 0.28, 2);
          soundEngine.playEnemyFire();
        });
        this.aiTimer = 2.08;
      } else if (slot === 3) {
        // Prism Split Laser (P3: 5 refracted beams + burst of reflectable bolts!)
        this.fireMirrorPrismSplit(5, playerX, playerY, projectiles, effects, true);
        this.aiTimer = 2.15;
      } else if (slot === 4) {
        // Mirror Echo 1: Ashen Warden — Pillars + Arena Cover Shockwave
        this.startMirrorEchoWarden(effects);
      } else if (slot === 5) {
        // Mirror Echo 2: Frost Witch — Falling Winged Ice Spears
        this.startMirrorEchoWitch(playerX, playerY, effects);
      } else {
        // Mirror Echo 3: Abyssal Watcher — Compact Magnetic Field + 4-Arm Curved Pinwheel + 2 Lasers
        this.startMirrorEchoWatcher(effects, projectiles);
      }
    }
  }

  private startMirrorEchoWarden(effects: EffectsManager): void {
    const cx = GAME_WIDTH / 2;
    const cy = 134;
    const jumpDur = 0.85;
    this.p2SequenceTimer = 3.7;
    this.p2InvulnActive = false;
    this.aiTimer = 1.05;
    this.echoPhantom = {
      bossId: 0,
      elapsed: 0,
      duration: 3.45,
      attackAt: 2.88,
      rimColor: '#fb923c',
    };

    effects.pillars.length = 0;
    effects.spawnShockwave(this.x, this.y, 44, '#67e8f9', 0.3, 2);
    effects.spawnMirrorCrack(this.x, Math.max(30, this.y - 22), 6, 44, 0.65, false);
    effects.spawnStarFlash(this.x, Math.max(30, this.y - 22), 14, '#e0f2fe', 0.26);
    effects.telegraphs.push({
      kind: 'circle',
      x: cx,
      y: cy,
      radius: 22,
      timer: jumpDur,
      duration: jumpDur,
      color: '#67e8f9',
    });

    this.startJump(cx, cy, jumpDur, 60, 0, () => {
      if (this.isDead || this.isGroggy) return;
      effects.spawnShockwave(cx, cy, 42, '#818cf8', 0.3, 2);
      effects.spawnShockwave(cx, cy, 56, '#67e8f9', 0.36, 1.5);
      effects.spawnParticles(cx, cy, 18, '#67e8f9', 25, 95, 0.35, 2);
      effects.addShake(3.0, 0.18, this.shakeEnabled);
      soundEngine.playMirrorPortal();

      const pillarPositions: Array<[number, number]> = [
        [162, 88],
        [318, 88],
        [162, 180],
        [318, 180],
      ];
      for (const [px, py] of pillarPositions) {
        effects.pillars.push({
          x: px,
          y: py,
          radius: 13,
          state: 'telegraph',
          timer: 0.62,
          duration: 0.62,
          riseProgress: 0,
          eruptDamageApplied: false,
          theme: 'mirror',
        });
      }

      this.schedule(0.62, () => {
        if (this.isDead || this.isGroggy) return;
        soundEngine.playPillarErupt();
        effects.addShake(3.2, 0.22, this.shakeEnabled);
      });

      this.schedule(0.88, () => {
        if (this.isDead || this.isGroggy) return;
        this.windupLockTimer = 1.15;
        effects.telegraphs.push({
          kind: 'ring',
          x: cx,
          y: cy,
          radius: 265,
          timer: 1.15,
          duration: 1.15,
          color: '#67e8f9',
        });

        this.schedule(0.78, () => {
          if (this.isDead || this.isGroggy) return;
          this.startJump(cx, cy, 0.37, 30, 0, () => {
            if (this.isDead || this.isGroggy) return;
            effects.hazards.push({
              kind: 'arena_cover_wave',
              x: cx,
              y: cy,
              radius: 14,
              maxRadius: 270,
              width: 11,
              life: 0.58,
              maxLife: 0.58,
              color: '#38bdf8',
              damageAppliedToPlayer: false,
            });
            effects.spawnShockwave(cx, cy, 68, '#e0f2fe', 0.42, 2.5);
            effects.spawnParticles(cx, cy, 26, '#67e8f9', 40, 130, 0.45, 2);
            effects.addShake(4.2, 0.32, this.shakeEnabled);
            effects.addScreenFlash('#67e8f9', 0.2);
            soundEngine.playPhaseTransition();

            this.schedule(0.68, () => {
              for (const pil of effects.pillars) {
                pil.state = 'crumbling';
                pil.duration = 0.3;
                pil.timer = 0.3;
              }
            });
          });
        });
      });
    });
  }

  private startMirrorEchoWitch(
    playerX: number,
    playerY: number,
    effects: EffectsManager
  ): void {
    this.startFireCharge(0.28);
    this.echoPhantom = {
      bossId: 1,
      elapsed: 0,
      duration: 2.65,
      attackAt: 0.45,
      rimColor: '#38bdf8',
    };
    effects.spawnShockwave(this.x, this.y, 44, '#67e8f9', 0.3, 2);
    effects.spawnShockwave(this.x, this.y, 32, '#38bdf8', 0.25, 1.5);
    effects.spawnMirrorCrack(this.x, Math.max(30, this.y - 22), 6, 44, 0.65, false);
    effects.spawnStarFlash(this.x, Math.max(30, this.y - 22), 14, '#e0f2fe', 0.26);
    soundEngine.playMirrorPortal();

    const count = 5;
    const chosen: Array<[number, number]> = [];
    const minX = ARENA_MARGIN_X + 38;
    const maxX = GAME_WIDTH - ARENA_MARGIN_X - 38;
    const minY = ARENA_MARGIN_TOP + 32;
    const maxY = GAME_HEIGHT - ARENA_MARGIN_BOTTOM - 32;

    for (let i = 0; i < count; i++) {
      let px = Math.max(minX, Math.min(maxX, playerX));
      let py = Math.max(minY, Math.min(maxY, playerY));
      if (i > 0) {
        for (let attempt = 0; attempt < 16; attempt++) {
          const cx = minX + Math.random() * (maxX - minX);
          const cy = minY + Math.random() * (maxY - minY);
          if (chosen.every(([ox, oy]) => Math.hypot(cx - ox, cy - oy) >= 54)) {
            px = cx;
            py = cy;
            break;
          }
          px = cx;
          py = cy;
        }
      }
      chosen.push([px, py]);
      const dropX = px;
      const dropY = py;
      this.schedule(0.24 + i * 0.1, () => {
        if (this.isDead || this.isGroggy) return;
        effects.icePillars.push({
          x: dropX,
          y: dropY,
          radius: 8,
          impactRadius: 16,
          explodeRadius: 42,
          state: 'telegraph',
          timer: 0.55,
          duration: 0.55,
          fallHeight: 195,
          theme: 'mirror',
        });
        soundEngine.playEnemyFire();
      });
    }
    this.aiTimer = 2.25;
  }

  private startMirrorEchoWatcher(
    effects: EffectsManager,
    projectiles: ProjectileManager
  ): void {
    const cx = GAME_WIDTH / 2;
    const cy = (ARENA_MARGIN_TOP + (GAME_HEIGHT - ARENA_MARGIN_BOTTOM)) / 2; // 140
    const shrinkDur = 1.65;
    const spinDur = 5.2;

    this.p2SequenceTimer = shrinkDur + spinDur + 0.5;
    this.p2InvulnActive = false;
    this.aiTimer = 1.25;
    this.echoPhantom = {
      bossId: 2,
      elapsed: 0,
      duration: 4.8,
      attackAt: 1.65,
      rimColor: '#c084fc',
    };

    effects.spawnShockwave(this.x, this.y, 44, '#67e8f9', 0.3, 2);
    effects.spawnMirrorCrack(this.x, Math.max(30, this.y - 22), 6, 44, 0.65, false);
    effects.spawnStarFlash(this.x, Math.max(30, this.y - 22), 14, '#e0f2fe', 0.26);
    soundEngine.playMirrorPortal();
    effects.magneticField = {
      x: cx,
      y: cy,
      radius: 252,
      startRadius: 252,
      targetRadius: 86,
      state: 'shrinking',
      timer: shrinkDur,
      duration: shrinkDur,
      pulseTime: 0,
      theme: 'mirror',
    };

    this.startJump(cx, cy, 0.72, 0, 0, () => {
      if (this.isDead || this.isGroggy) return;
      effects.spawnShockwave(cx, cy, 38, '#67e8f9', 0.28, 2);
      effects.spawnParticles(cx, cy, 14, '#818cf8', 18, 70, 0.32, 2);
    });

    this.schedule(shrinkDur, () => {
      if (this.isDead || this.isGroggy) return;
      effects.spawnShockwave(cx, cy, 52, '#67e8f9', 0.34, 2.5);
      effects.addShake(2.6, 0.18, this.shakeEnabled);
      soundEngine.playPhaseTransition();

      const playerAngle = Math.atan2(this.aimY - cy, this.aimX - cx);
      const startAngle = playerAngle + Math.PI / 4 + 0.36;
      const spokeRadii = [26, 38, 50, 62, 74, 83];
      for (let arm = 0; arm < 4; arm++) {
        const armBaseAngle = startAngle + arm * (Math.PI / 2);
        for (const r of spokeRadii) {
          const curveLag = ((r - 26) / 57) * 0.72;
          const bulletAngle = armBaseAngle - curveLag;
          projectiles.spawn({
            x: cx + Math.cos(bulletAngle) * r,
            y: cy + Math.sin(bulletAngle) * r,
            vx: 0,
            vy: 0,
            owner: 'enemy',
            element: 'none',
            motion: 'orbiter',
            reflectable: false,
            life: spinDur + 0.1,
            orbitCenterX: cx,
            orbitCenterY: cy,
            orbitRadius: r,
            orbitAngle: bulletAngle,
            orbitAngularSpeed: 0.84,
          });
        }
      }

      // 2 telegraphed mirror-cyan lasers during the compact echoed spin
      for (const lt of [1.45, 3.45]) {
        this.schedule(lt, () => {
          if (this.isDead || this.isGroggy) return;
          const angle = Math.atan2(this.aimY - cy, this.aimX - cx);
          const x2 = cx + Math.cos(angle) * 520;
          const y2 = cy + Math.sin(angle) * 520;
          this.startFireCharge(0.3, true);
          effects.telegraphs.push({
            kind: 'line',
            x: cx,
            y: cy,
            x2,
            y2,
            radius: 10,
            width: 12,
            timer: 0.78,
            duration: 0.78,
            color: '#67e8f9',
          });
          this.schedule(0.78, () => {
            if (this.isDead || this.isGroggy) return;
            effects.hazards.push({
              kind: 'beam',
              x: cx,
              y: cy,
              x2,
              y2,
              radius: 6,
              width: 12,
              life: 0.36,
              maxLife: 0.36,
              color: '#38bdf8',
              damageAppliedToPlayer: false,
            });
            effects.addShake(2.4, 0.16, this.shakeEnabled);
            soundEngine.playUltimateRelease();
          });
        });
      }
    });

    this.schedule(shrinkDur + spinDur, () => {
      for (let i = projectiles.bullets.length - 1; i >= 0; i--) {
        const b = projectiles.bullets[i];
        if (b.owner === 'enemy' && b.motion === 'orbiter') {
          effects.spawnParticles(b.x, b.y, 4, '#67e8f9', 12, 42, 0.28, 2);
          projectiles.bullets.splice(i, 1);
        }
      }
      if (effects.magneticField) {
        effects.magneticField.state = 'fading';
        effects.magneticField.duration = 1.25;
        effects.magneticField.timer = 1.25;
      }
      effects.spawnShockwave(cx, cy, 86, '#67e8f9', 0.38, 2);
      soundEngine.playPhaseTransition();
    });
  }

  private startMirrorKingLastStand(
    projectiles: ProjectileManager,
    effects: EffectsManager,
    shakeEnabled: boolean
  ): void {
    this.lastStandTriggered = true;
    this.lastStandActive = true;
    this.mirrorFinaleTimer = 0;
    this.mirrorCoreFired = false;
    this.shouldRefreshPlayerReflect = false;
    this.hp = 1;
    this.groggyTimer = 0;
    this.slowTimer = 0;
    this.phaseTransitionTimer = 0;
    this.p2SequenceTimer = 0;
    this.p2InvulnActive = false;
    this.dashTimer = 0;
    this.windupLockTimer = 0;
    this.mirrorStanceTimer = 0;
    this.pendingActions.length = 0;
    this.mirrorClones.length = 0;
    this.echoPhantom = null;
    this.onBanner?.('');
    projectiles.clear();
    effects.telegraphs.length = 0;
    effects.hazards.length = 0;
    effects.pillars.length = 0;
    effects.icePillars.length = 0;
    effects.iceWalls.length = 0;
    effects.magneticField = null;
    effects.prismNodes.length = 0;
    effects.frostBlossoms.length = 0;
    effects.mirrorFinaleBorderActive = true;

    const anchorX = GAME_WIDTH / 2;
    const anchorY = 68;
    this.startJump(anchorX, anchorY, 0.72, 0, 0, () => {
      if (this.isDead) return;
      effects.spawnShockwave(anchorX, anchorY, 54, '#67e8f9', 0.38, 2.5);
    });

    effects.spawnMirrorCrack(GAME_WIDTH / 2, GAME_HEIGHT / 2, 12, 310, 2.4, true);
    effects.addScreenFlash('#e0f2fe', 0.44);
    effects.addShake(4.0, 0.32, shakeEnabled);
    effects.spawnShockwave(this.x, this.y, 112, '#67e8f9', 0.48, 3);
    soundEngine.playMirrorShatter();
    soundEngine.setBgmPhase(3);
  }

  private fireKaleidoscopeRing(
    count: number,
    bounces: number,
    speed: number,
    projectiles: ProjectileManager,
    effects: EffectsManager
  ): void {
    this.startFireCharge(0.22);
    this.spiralAngle += 0.38;
    for (let i = 0; i < count; i++) {
      const a = this.spiralAngle + (Math.PI * 2 * i) / count;
      projectiles.spawn({
        x: this.x,
        y: this.y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        owner: 'enemy',
        element: 'none',
        reflectable: true,
        bouncesLeft: bounces,
        life: 7.5,
      });
    }
    effects.spawnShockwave(this.x, this.y, 38, '#67e8f9', 0.28, 2);
    soundEngine.playEnemyFire();
  }

  completeMirrorCoreExecution(
    projectiles: ProjectileManager,
    effects: EffectsManager,
    shakeEnabled: boolean
  ): void {
    if (this.isDead) return;
    this.hp = 0;
    this.lastStandActive = false;
    effects.mirrorFinaleBorderActive = false;
    effects.spawnMirrorCrack(this.x, this.y, 14, 340, 2.4, false);
    effects.spawnShockwave(this.x, this.y, 150, '#ffffff', 0.6, 3.5);
    effects.spawnShockwave(this.x, this.y, 110, '#fde047', 0.5, 3);
    effects.spawnParticles(this.x, this.y, 44, '#e0f2fe', 55, 195, 0.72, 2);
    effects.spawnParticles(this.x, this.y, 26, '#fde047', 45, 155, 0.62, 2);
    effects.addScreenFlash('#ffffff', 0.65);
    effects.addShake(5.5, 0.55, shakeEnabled);
    effects.spawnText(this.x, this.y - 24, 'CROWN SHATTERED!', '#fde047');
    soundEngine.playMirrorShatter();
    this.triggerDeath(projectiles, effects, shakeEnabled);
  }

  private fireMirrorPrismSplit(
    rayCount: number,
    playerX: number,
    playerY: number,
    projectiles: ProjectileManager,
    effects: EffectsManager,
    withBurst: boolean
  ): void {
    const prismX = GAME_WIDTH / 2;
    const prismY = 140;
    const originX = this.x;
    const originY = this.y;
    const telegraphDur = withBurst ? 0.68 : 0.74;

    this.windupLockTimer = telegraphDur;
    effects.prismNodes.push({
      x: prismX,
      y: prismY,
      life: telegraphDur + 0.72,
      maxLife: telegraphDur + 0.72,
      pulseTime: 0,
      flashTimer: 0,
    });

    // Telegraph incoming King -> Prism beam
    effects.telegraphs.push({
      kind: 'line',
      x: originX,
      y: originY,
      x2: prismX,
      y2: prismY,
      radius: 10,
      width: 12,
      timer: telegraphDur,
      duration: telegraphDur,
      color: '#e0f2fe',
    });

    // Offset ray base angle away from player so there's a fair safe gap between beams
    const playerAngle = Math.atan2(playerY - prismY, playerX - prismX);
    const step = (Math.PI * 2) / rayCount;
    const baseAngle = playerAngle + step * 0.5;
    const rayAngles: number[] = [];
    for (let i = 0; i < rayCount; i++) {
      const a = baseAngle + step * i;
      rayAngles.push(a);
      effects.telegraphs.push({
        kind: 'line',
        x: prismX,
        y: prismY,
        x2: prismX + Math.cos(a) * 420,
        y2: prismY + Math.sin(a) * 420,
        radius: 10,
        width: 11,
        timer: telegraphDur,
        duration: telegraphDur,
        color: '#38bdf8',
      });
    }

    this.schedule(telegraphDur, () => {
      if (this.isDead || this.isGroggy) return;
      effects.hazards.push({
        kind: 'beam',
        x: originX,
        y: originY,
        x2: prismX,
        y2: prismY,
        radius: 6,
        width: 12,
        life: 0.36,
        maxLife: 0.36,
        color: '#e0f2fe',
        damageAppliedToPlayer: false,
      });
      for (const a of rayAngles) {
        effects.hazards.push({
          kind: 'beam',
          x: prismX,
          y: prismY,
          x2: prismX + Math.cos(a) * 420,
          y2: prismY + Math.sin(a) * 420,
          radius: 6,
          width: 11,
          life: 0.36,
          maxLife: 0.36,
          color: '#06b6d4',
          damageAppliedToPlayer: false,
        });
      }
      for (const p of effects.prismNodes) {
        p.flashTimer = 0.24;
      }
      effects.spawnShockwave(prismX, prismY, 56, '#67e8f9', 0.32, 2.5);
      effects.addShake(2.8, 0.16, this.shakeEnabled);
      soundEngine.playUltimateRelease();

      if (withBurst) {
        this.schedule(0.24, () => {
          if (this.isDead || this.isGroggy) return;
          for (let i = 0; i < 6; i++) {
            const a = baseAngle + (Math.PI * 2 * i) / 6;
            projectiles.spawn({
              x: prismX,
              y: prismY,
              vx: Math.cos(a) * 116,
              vy: Math.sin(a) * 116,
              owner: 'enemy',
              element: 'none',
              reflectable: true,
              bouncesLeft: 1,
            });
          }
          soundEngine.playEnemyFire();
        });
      }
    });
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

    // Intro & airborne leap spatial offsets
    let introY = 0;
    if (isIntro && this.config.id === 0 && introProgress < 0.56) {
      const fallT = introProgress / 0.56;
      introY = Math.round(-54 * (1 - fallT * fallT));
    }
    const jumpOffsetY = this.jumpActive ? -Math.round(this.jumpHeight) : 0;

    let swallowScale = 1;
    let swallowJitterX = 0;
    if (this.lastStandSwallowing && this.attackAnimTimer > 0) {
      swallowScale = Math.max(0.06, Math.min(1, this.attackAnimTimer / 1.35));
      swallowJitterX = Math.round(Math.sin(time * 78) * (1.2 + 1.8 * swallowScale));
    }
    drawW = Math.max(2, Math.round(drawW * swallowScale));
    drawH = Math.max(2, Math.round(drawH * swallowScale));

    const drawX = Math.round(this.x - drawW * 0.5 + proceduralOffsetX + swallowJitterX);
    const drawY = Math.round(this.y - drawH * 0.5 + bobY + proceduralOffsetY + introY + jumpOffsetY);

    // Early tracking target indicator while Leap Slam is ascending
    if (this.jumpActive && this.jumpTrackLockT > 0 && !this.jumpLockTelegraphSpawned) {
      ctx.save();
      ctx.fillStyle = '#fb923c';
      ctx.globalAlpha = 0.55;
      drawPixelCircle(ctx, this.jumpTargetX, this.jumpTargetY, 24, 1, 3, 3);
      ctx.restore();
    }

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

    // Mirror King Phase 2 Mirage Clones (translucent cyan flicker)
    if (this.config.id === 3 && this.mirrorClones.length > 0 && !this.isDead) {
      const cloneSprite = isWindingUp ? bank.windup[0] : bank.idle[Math.floor(time * 5.5) % bank.idle.length];
      for (const cl of this.mirrorClones) {
        const fadeIn = Math.min(1, (cl.maxLife - cl.life) / 0.2);
        const fadeOut = Math.min(1, cl.life / 0.3);
        const jitterX = Math.sin(time * 28 + cl.shimmerOffset) > 0.72 ? 1 : 0;
        const cx = Math.round(cl.x - cloneSprite.width * 0.5 + jitterX);
        const cy = Math.round(cl.y - cloneSprite.height * 0.5 + bobY);
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
        ctx.fillRect(Math.round(cl.x - 9), Math.round(cl.y + 12), 18, 3);
        ctx.globalAlpha = 0.54 * Math.min(fadeIn, fadeOut);
        ctx.fillStyle = '#38bdf8';
        drawPixelCircle(ctx, Math.round(cl.x), Math.round(cl.y + 4), 16, 1, 3, 4);
        ctx.drawImage(cloneSprite, cx, cy);
        ctx.restore();
      }
    }

    // Boss shadow (scales down during Warden high drop or airborne leap)
    const jumpShadowScale = this.jumpActive
      ? Math.max(0.35, 1 - (this.jumpHeight / Math.max(1, this.jumpPeakHeight)) * 0.65)
      : 1;
    const introShadowScale =
      isIntro && this.config.id === 0 && introProgress < 0.56 ? Math.max(0.35, introProgress / 0.56) : 1;
    const shadowScale = Math.min(jumpShadowScale, introShadowScale, swallowScale);
    const shadowW = Math.round(20 * shadowScale);
    if (!this.lastStandSwallowing) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(Math.round(this.x - shadowW * 0.5), Math.round(this.y + 12), shadowW, 4);
    }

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

    // Mirror King Phase 3: Towering Mirror Portal projecting the copied boss phantom
    if (this.config.id === 3 && this.echoPhantom && !this.isDead) {
      const ep = this.echoPhantom;
      const echoBank = sprites.bosses[ep.bossId];
      if (echoBank) {
        const openT = Math.min(1, ep.elapsed / 0.34);
        const closeT = Math.min(1, (ep.duration - ep.elapsed) / 0.38);
        const vis = Math.max(0, Math.min(openT, closeT));
        const px = Math.round(this.x);
        const py = Math.max(30, Math.round(this.y - 22 + jumpOffsetY + Math.sin(time * 4.5) * 1.5));
        const halfW = Math.round(22 * (0.25 + 0.75 * vis));
        const halfH = Math.round(27 * (0.4 + 0.6 * vis));

        ctx.save();
        // Vertical energy tether linking the portal straight down to the Mirror King
        ctx.globalAlpha = 0.42 * vis;
        ctx.fillStyle = ep.rimColor;
        drawPixelLine(ctx, px, py + halfH - 4, centerX, centerY - 6, 1, 2, 2);
        ctx.fillStyle = '#67e8f9';
        drawPixelLine(ctx, px - 4, py + halfH - 6, centerX - 3, centerY - 6, 1, 2, 3);
        drawPixelLine(ctx, px + 4, py + halfH - 6, centerX + 3, centerY - 6, 1, 2, 3);

        // Tall faceted diamond/hex mirror frame behind the phantom
        const portalVerts: Array<[number, number]> = [
          [px, py - halfH],
          [px + halfW, py - Math.round(halfH * 0.45)],
          [px + halfW, py + Math.round(halfH * 0.45)],
          [px, py + halfH],
          [px - halfW, py + Math.round(halfH * 0.45)],
          [px - halfW, py - Math.round(halfH * 0.45)],
        ];

        ctx.globalAlpha = 0.66 * vis;
        ctx.fillStyle = '#070b18';
        for (let dy = -halfH; dy <= halfH; dy++) {
          const absY = Math.abs(dy);
          const capY = halfH * 0.45;
          const span =
            absY <= capY
              ? halfW
              : Math.round(halfW * (1 - (absY - capY) / Math.max(1, halfH - capY)));
          if (span > 0) ctx.fillRect(px - span, py + dy, span * 2, 1);
        }

        // Subtle boss-colored glass sheen inside the portal
        ctx.globalAlpha = 0.22 * vis;
        ctx.fillStyle = ep.rimColor;
        for (let dy = -halfH + 2; dy <= halfH - 2; dy += 2) {
          const absY = Math.abs(dy);
          const capY = halfH * 0.45;
          const span =
            absY <= capY
              ? halfW - 2
              : Math.round((halfW - 2) * (1 - (absY - capY) / Math.max(1, halfH - capY)));
          if (span > 0) ctx.fillRect(px - span, py + dy, span * 2, 1);
        }

        // Glowing double-bevel mirror outline
        ctx.globalAlpha = 0.85 * vis;
        ctx.fillStyle = '#67e8f9';
        drawPixelPolygon(ctx, portalVerts, true, 1);
        ctx.globalAlpha = 0.72 * vis;
        ctx.fillStyle = ep.rimColor;
        const innerVerts: Array<[number, number]> = portalVerts.map(([vx, vy]) => [
          px + Math.round((vx - px) * 0.84),
          py + Math.round((vy - py) * 0.86),
        ]);
        drawPixelPolygon(ctx, innerVerts, true, 1);

        // Copied boss sprite inside the mirror (windup -> attack pose, spectral tinted)
        const isEchoAttack = ep.elapsed >= ep.attackAt;
        const echoFrames = isEchoAttack ? echoBank.attack : echoBank.windup;
        const rawEcho = echoFrames[Math.floor(time * 9) % echoFrames.length];
        if (!this.echoScratch) {
          this.echoScratch = document.createElement('canvas');
        }
        const sw = rawEcho.width;
        const sh = rawEcho.height;
        if (this.echoScratch.width !== sw || this.echoScratch.height !== sh) {
          this.echoScratch.width = sw;
          this.echoScratch.height = sh;
        }
        const sctx = this.echoScratch.getContext('2d');
        if (sctx) {
          sctx.clearRect(0, 0, sw, sh);
          sctx.globalCompositeOperation = 'source-over';
          sctx.drawImage(rawEcho, 0, 0);
          // Light cyan-mirror wash preserving original boss colors & silhouette readability
          sctx.globalCompositeOperation = 'source-atop';
          sctx.globalAlpha = isEchoAttack ? 0.36 : 0.48;
          sctx.fillStyle = '#67e8f9';
          sctx.fillRect(0, 0, sw, sh);
          sctx.globalAlpha = 0.2;
          sctx.fillStyle = ep.rimColor;
          sctx.fillRect(0, 0, sw, sh);
          sctx.globalAlpha = 1;
          sctx.globalCompositeOperation = 'source-over';
        }

        const scale = 1.28;
        const ew = Math.round(sw * scale);
        const eh = Math.round(sh * scale);
        const ex = Math.round(px - ew * 0.5);
        const ey = Math.round(py - eh * 0.5 - 1);
        const srcCanvas = this.echoScratch ?? rawEcho;

        if (openT < 1) {
          // Horizontal scanline mirror materialization
          const sliceH = 2;
          for (let y = 0; y < sh; y += sliceH) {
            const wave = Math.round(Math.sin(y * 0.7 + time * 30) * 10 * (1 - openT));
            ctx.globalAlpha = (0.28 + 0.62 * openT) * closeT;
            ctx.drawImage(
              srcCanvas,
              0,
              y,
              sw,
              sliceH,
              ex + wave,
              ey + Math.round(y * scale),
              ew,
              Math.max(1, Math.round(sliceH * scale))
            );
          }
        } else {
          // Subtle ghostly double-exposure flicker during sustain & attack burst
          const shimmer = Math.sin(time * 32) > 0.78 ? 1 : 0;
          ctx.globalAlpha = 0.28 * vis;
          ctx.drawImage(srcCanvas, ex - 2 - shimmer, ey, ew, eh);
          ctx.globalAlpha = 0.88 * vis;
          ctx.drawImage(srcCanvas, ex + shimmer, ey, ew, eh);
        }

        // Gliding diagonal mirror shine band across the portal glass
        const shinePos = ((ep.elapsed * 1.45) % 1.4) - 0.2;
        if (shinePos >= 0 && shinePos <= 1) {
          const sy = Math.round(py - halfH + 4 + shinePos * (halfH * 2 - 8));
          ctx.globalAlpha = 0.52 * vis;
          ctx.fillStyle = '#e0f2fe';
          const span = Math.max(2, halfW - Math.round(Math.abs(sy - py) * 0.45));
          ctx.fillRect(px - span, sy, span * 2, 1);
        }

        // Tiny bright star sparkle on top apex of mirror frame
        ctx.globalAlpha = 0.9 * vis;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 1, py - halfH - 1, 2, 2);
        ctx.restore();
      }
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
    if (this.hitFlashTimer <= 0 && !this.isGroggy && !this.lastStandSwallowing) {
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

    // Boss 1 Phase 2 sequence invulnerability ember ward
    if (((this.p2SequenceTimer > 0 && this.p2InvulnActive) || (this.jumpActive && this.isAirborne)) && !this.isDead) {
      ctx.save();
      ctx.fillStyle = 'rgba(251, 146, 60, 0.18)';
      fillPixelCircle(ctx, this.x, this.y + jumpOffsetY, 22);
      ctx.fillStyle = '#fed7aa';
      drawPixelCircle(ctx, this.x, this.y + jumpOffsetY, 22, 1, 4, 3, Math.floor(time * 28));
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
