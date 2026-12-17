import {
  FightResult,
  GAME_HEIGHT,
  GAME_WIDTH,
  GameOptions,
  HudSnapshot,
} from './types';
import { getSpriteBank, SpriteBank } from './sprites';
import { InputState, Player, PLAYER_BALANCE } from './player';
import { ProjectileManager } from './projectile';
import { EffectsManager } from './effects';
import { Boss } from './boss';
import { TutorialSession } from './tutorial';
import { circleCircleHit, pointSegmentDistSq } from './collision';
import { processReflectionWindow, triggerUltimateRelease } from './reflection';
import { soundEngine } from './audio';

export interface GameEngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onFightEnd: (result: FightResult) => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sprites: SpriteBank;
  private callbacks: GameEngineCallbacks;

  private player = new Player();
  private projectiles = new ProjectileManager();
  private effects = new EffectsManager();
  private boss: Boss;
  private tutorial = new TutorialSession();

  private input: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    shooting: false,
    mouseX: GAME_WIDTH / 2,
    mouseY: 90,
  };

  private options: GameOptions = {
    masterVolume: 0.75,
    sfxVolume: 0.85,
    bgmVolume: 0.55,
    screenShake: true,
  };

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private running = false;
  private paused = false;
  private fightEnded = false;

  private static readonly INTRO_DURATION = 1.45;

  private currentBossId = 0;
  private isBossRush = true;
  private isTutorial = false;
  private introTimer = 0;
  private introLandingTriggered = false;
  private elapsedTime = 0;
  private totalTime = 0;
  private hitStopTimer = 0;
  private defeatSlowMoTimer = 0;
  private defeatSlowMoTriggered = false;
  private hitsTaken = 0;
  private reflections = 0;
  private justReflections = 0;
  private reflectedDamage = 0;
  private combo = 0;
  private maxCombo = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private hudThrottleTimer = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: GameEngineCallbacks) {
    this.canvas = canvas;
    this.canvas.width = GAME_WIDTH;
    this.canvas.height = GAME_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D context');
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;
    this.sprites = getSpriteBank();
    this.callbacks = callbacks;
    this.boss = new Boss(0, (text) => this.showBanner(text));
  }

  setOptions(options: GameOptions): void {
    this.options = options;
    soundEngine.setOptions(options);
  }

  private showBanner(text: string): void {
    this.bannerText = text;
    this.bannerTimer = 2.6;
  }

  startFight(bossId: number, isBossRush: boolean): void {
    this.isTutorial = false;
    this.currentBossId = bossId;
    this.isBossRush = isBossRush;
    this.player.reset();
    this.projectiles.clear();
    this.effects.clear();
    this.boss = new Boss(bossId, (text) => this.showBanner(text));

    this.introTimer = GameEngine.INTRO_DURATION;
    this.introLandingTriggered = false;
    this.elapsedTime = 0;
    this.hitStopTimer = 0;
    this.defeatSlowMoTimer = 0;
    this.defeatSlowMoTriggered = false;
    this.hitsTaken = 0;
    this.reflections = 0;
    this.justReflections = 0;
    this.reflectedDamage = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.fightEnded = false;
    this.paused = false;
    this.bannerText = null;
    this.bannerTimer = 0;

    this.effects.spawnShockwave(
      this.boss.x,
      this.boss.y,
      68,
      this.boss.config.accentColor,
      0.65,
      2.5
    );
    this.effects.spawnParticles(
      this.boss.x,
      this.boss.y,
      28,
      this.boss.config.accentColor,
      25,
      95,
      0.65,
      2
    );
    soundEngine.playPhaseTransition();
    soundEngine.startBgm(bossId);
    this.pushHud();
    if (!this.running) {
      this.running = true;
      this.lastTimestamp = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  startTutorial(): void {
    this.isTutorial = true;
    this.currentBossId = 3;
    this.isBossRush = false;
    this.player.reset();
    this.projectiles.clear();
    this.effects.clear();
    this.tutorial.reset();

    this.introTimer = 0;
    this.introLandingTriggered = true;
    this.elapsedTime = 0;
    this.hitStopTimer = 0;
    this.defeatSlowMoTimer = 0;
    this.defeatSlowMoTriggered = false;
    this.hitsTaken = 0;
    this.reflections = 0;
    this.justReflections = 0;
    this.reflectedDamage = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.fightEnded = false;
    this.paused = false;
    this.bannerText = null;
    this.bannerTimer = 0;

    this.effects.spawnShockwave(this.tutorial.x, this.tutorial.y, 46, '#5eead4', 0.45, 2);
    soundEngine.startBgm(3);
    this.pushHud();
    if (!this.running) {
      this.running = true;
      this.lastTimestamp = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    soundEngine.setBgmPaused(paused);
    if (!paused) {
      this.lastTimestamp = performance.now();
    }
  }

  stop(): void {
    this.running = false;
    soundEngine.stopBgm();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  handleKeyDown(code: string): void {
    if (this.paused || this.fightEnded) return;
    if (code === 'KeyW' || code === 'ArrowUp') this.input.up = true;
    if (code === 'KeyS' || code === 'ArrowDown') this.input.down = true;
    if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = true;
    if (code === 'KeyD' || code === 'ArrowRight') this.input.right = true;

    if (code === 'Space') {
      this.player.triggerReflect(this.effects);
    }
    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      this.player.triggerDash(this.input, this.effects);
    }
    if (code === 'KeyQ') {
      const res = triggerUltimateRelease(
        this.player,
        this.projectiles,
        this.effects,
        this.options.screenShake
      );
      if (res.activated) {
        this.hitStopTimer = Math.max(this.hitStopTimer, 0.055);
        if (this.isTutorial) {
          this.tutorial.onUltimateUsed(this.effects);
        } else if (!this.boss.isDead) {
          this.boss.takeDamage(
            res.directDamage,
            res.directPosture,
            false,
            'none',
            false,
            this.projectiles,
            this.effects,
            this.options.screenShake,
            this.player.x,
            this.player.y
          );
        }
      }
    }
  }

  handleKeyUp(code: string): void {
    if (code === 'KeyW' || code === 'ArrowUp') this.input.up = false;
    if (code === 'KeyS' || code === 'ArrowDown') this.input.down = false;
    if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = false;
    if (code === 'KeyD' || code === 'ArrowRight') this.input.right = false;
  }

  clearInputs(): void {
    this.input.up = false;
    this.input.down = false;
    this.input.left = false;
    this.input.right = false;
    this.input.shooting = false;
  }

  handleMouseMove(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = ((clientX - rect.left) / rect.width) * GAME_WIDTH;
    const y = ((clientY - rect.top) / rect.height) * GAME_HEIGHT;
    this.input.mouseX = Math.max(0, Math.min(GAME_WIDTH, x));
    this.input.mouseY = Math.max(0, Math.min(GAME_HEIGHT, y));
  }

  handleMouseDown(button: number): void {
    if (button === 0) {
      this.input.shooting = true;
    }
  }

  handleMouseUp(button: number): void {
    if (button === 0) {
      this.input.shooting = false;
    }
  }

  private loop = (timestamp: number): void => {
    if (!this.running) return;
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(0.05, Math.max(0, rawDt));

    if (!this.paused) {
      this.update(dt);
      this.render();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    if (this.fightEnded) {
      this.effects.update(dt * 0.5);
      return;
    }

    this.totalTime += dt;
    this.effects.updateAmbient(dt, this.currentBossId, this.boss.phase);

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) this.bannerText = null;
    }

    // Boss Intro Cut-in Sequence
    if (this.introTimer > 0) {
      this.introTimer = Math.max(0, this.introTimer - dt);
      const introProgress = 1 - this.introTimer / GameEngine.INTRO_DURATION;
      if (introProgress >= 0.56 && !this.introLandingTriggered) {
        this.introLandingTriggered = true;
        this.effects.spawnShockwave(
          this.boss.x,
          this.boss.y + 4,
          44,
          this.boss.config.accentColor,
          0.36,
          2
        );
        this.effects.spawnParticles(
          this.boss.x,
          this.boss.y + 4,
          18,
          this.boss.config.accentColor,
          22,
          82,
          0.38,
          2
        );
        this.effects.addShake(2.4, 0.16, this.options.screenShake);
      }
      this.player.update(
        dt,
        { ...this.input, shooting: false },
        this.projectiles,
        this.effects
      );
      this.effects.update(dt);
      this.hudThrottleTimer += dt;
      if (this.hudThrottleTimer >= 0.03 || this.introTimer === 0) {
        this.hudThrottleTimer = 0;
        this.pushHud();
      }
      return;
    }

    if (this.isTutorial) {
      this.elapsedTime += dt;
      if (this.hitStopTimer > 0) {
        this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
        this.effects.update(dt * 0.35);
        return;
      }

      this.player.update(dt, this.input, this.projectiles, this.effects);
      this.tutorial.update(dt, this.player, this.projectiles, this.effects);

      const reflectOut = processReflectionWindow(
        this.player,
        this.tutorial.x,
        this.tutorial.y,
        this.projectiles,
        this.effects,
        this.combo,
        this.options.screenShake
      );
      if (reflectOut.reflectedCount > 0) {
        this.reflections += reflectOut.reflectedCount;
        this.justReflections += reflectOut.justReflectedCount;
        this.combo += reflectOut.reflectedCount;
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.hitStopTimer = Math.max(
          this.hitStopTimer,
          reflectOut.justReflectedCount > 0 ? 0.045 : 0.025
        );
      }

      this.projectiles.update(
        dt,
        this.player.x,
        this.player.y,
        this.tutorial.x,
        this.tutorial.y,
        this.effects
      );
      this.resolveTutorialCollisions();
      this.effects.update(dt);

      this.hudThrottleTimer += dt;
      if (this.hudThrottleTimer >= 0.05) {
        this.hudThrottleTimer = 0;
        this.pushHud();
      }
      return;
    }

    if (!this.boss.isDead && this.player.hp > 0) {
      this.elapsedTime += dt;
    }

    // Trigger 0.6s defeat slow-motion on lethal blow
    if (this.boss.isDead && !this.defeatSlowMoTriggered) {
      this.defeatSlowMoTriggered = true;
      this.defeatSlowMoTimer = 0.6;
      this.hitStopTimer = 0.045;
    }

    // Brief Hit-stop freeze frame for crisp parry/ultimate impact feel
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      this.effects.update(dt * 0.35);
      return;
    }

    let simDt = dt;
    if (this.defeatSlowMoTimer > 0) {
      this.defeatSlowMoTimer = Math.max(0, this.defeatSlowMoTimer - dt);
      simDt = dt * 0.24;
    }

    this.player.update(
      simDt,
      this.boss.isDead ? { ...this.input, shooting: false } : this.input,
      this.projectiles,
      this.effects
    );
    this.boss.update(simDt, this.player.x, this.player.y, this.projectiles, this.effects);

    // Process Reflection Window before bullet-player damage checks
    const reflectOut = processReflectionWindow(
      this.player,
      this.boss.x,
      this.boss.y,
      this.projectiles,
      this.effects,
      this.combo,
      this.options.screenShake
    );
    if (reflectOut.reflectedCount > 0) {
      this.reflections += reflectOut.reflectedCount;
      this.justReflections += reflectOut.justReflectedCount;
      this.combo += reflectOut.reflectedCount;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.hitStopTimer = Math.max(
        this.hitStopTimer,
        reflectOut.justReflectedCount > 0 ? 0.048 : 0.028
      );
    }

    this.projectiles.update(
      simDt,
      this.player.x,
      this.player.y,
      this.boss.x,
      this.boss.y,
      this.effects
    );

    this.resolveCollisions();
    this.effects.update(simDt);

    // Check Victory / Defeat transitions
    if (!this.fightEnded) {
      if (this.player.hp <= 0) {
        this.fightEnded = true;
        soundEngine.stopBgm();
        this.clearInputs();
        this.callbacks.onFightEnd({
          victory: false,
          bossId: this.currentBossId,
          bossName: this.boss.config.name,
          isBossRush: this.isBossRush,
          timeSeconds: this.elapsedTime,
          hitsTaken: this.hitsTaken,
          reflections: this.reflections,
          justReflections: this.justReflections,
          reflectedDamage: Math.round(this.reflectedDamage),
          maxCombo: this.maxCombo,
          isNewBestTime: false,
        });
      } else if (this.boss.isDead && this.boss.deathTimer <= 0) {
        this.fightEnded = true;
        soundEngine.stopBgm();
        this.clearInputs();
        this.callbacks.onFightEnd({
          victory: true,
          bossId: this.currentBossId,
          bossName: this.boss.config.name,
          isBossRush: this.isBossRush,
          timeSeconds: this.elapsedTime,
          hitsTaken: this.hitsTaken,
          reflections: this.reflections,
          justReflections: this.justReflections,
          reflectedDamage: Math.round(this.reflectedDamage),
          maxCombo: this.maxCombo,
          isNewBestTime: false,
        });
      }
    }

    this.hudThrottleTimer += dt;
    if (this.hudThrottleTimer >= 0.05) {
      this.hudThrottleTimer = 0;
      this.pushHud();
    }
  }

  private resolveCollisions(): void {
    // 1. Bullet collisions (snapshot prevents index corruption when takeDamage clears/splices bullets)
    const bulletsSnapshot = [...this.projectiles.bullets];
    for (const b of bulletsSnapshot) {
      if (!this.projectiles.bullets.includes(b)) continue;

      if (b.owner === 'enemy') {
        if (this.player.isDashing) {
          if (
            !b.evadedByDash &&
            circleCircleHit(
              this.player.x,
              this.player.y,
              PLAYER_BALANCE.hitboxRadius + 4,
              b.x,
              b.y,
              b.radius
            )
          ) {
            b.evadedByDash = true;
            this.player.onDashEvade(this.effects);
          }
        } else if (
          !this.player.isInvulnerable &&
          circleCircleHit(
            this.player.x,
            this.player.y,
            PLAYER_BALANCE.hitboxRadius,
            b.x,
            b.y,
            b.radius * 0.75
          )
        ) {
          const idx = this.projectiles.bullets.indexOf(b);
          if (idx !== -1) this.projectiles.bullets.splice(idx, 1);
          if (this.player.takeDamage(this.effects, this.options.screenShake)) {
            this.hitsTaken++;
            this.combo = 0;
          }
        }
      } else if (!this.boss.isDead) {
        // Player bolt or reflected bullet hitting boss
        if (
          circleCircleHit(
            this.boss.x,
            this.boss.y,
            this.boss.radius,
            b.x,
            b.y,
            b.radius
          )
        ) {
          const isRef = b.owner === 'reflected';
          const wasGroggy = this.boss.isGroggy;
          const idx = this.projectiles.bullets.indexOf(b);
          if (idx !== -1) this.projectiles.bullets.splice(idx, 1);

          this.effects.spawnDirectionalParticles(
            b.x,
            b.y,
            b.vx,
            b.vy,
            1.35,
            isRef ? 8 : 4,
            wasGroggy ? '#fde047' : isRef ? '#67e8f9' : '#22d3ee',
            22,
            72,
            0.24,
            2
          );

          const res = this.boss.takeDamage(
            b.damage,
            b.postureDamage,
            isRef,
            b.element,
            b.fromMirrorSplit,
            this.projectiles,
            this.effects,
            this.options.screenShake,
            this.player.x,
            this.player.y
          );

          if (res.appliedDamage > 0 && wasGroggy) {
            this.effects.spawnDirectionalParticles(
              b.x,
              b.y,
              -b.vx,
              -b.vy,
              1.1,
              isRef ? 6 : 3,
              '#fef08a',
              26,
              64,
              0.2,
              1
            );
            this.effects.spawnShockwave(
              b.x,
              b.y,
              isRef ? 22 : 11,
              '#fde047',
              0.14,
              1.5
            );
          }

          if (isRef && res.appliedDamage > 0) {
            this.reflectedDamage += res.appliedDamage;
            this.effects.spawnStarFlash(
              b.x,
              b.y,
              b.isJustReflected || wasGroggy ? 12 : 8,
              b.isJustReflected || wasGroggy ? '#fde047' : '#67e8f9',
              0.24
            );
            this.effects.spawnShockwave(
              b.x,
              b.y,
              b.isJustReflected ? 18 : 13,
              b.isJustReflected || wasGroggy ? '#fde047' : '#67e8f9',
              0.16,
              b.isJustReflected ? 2 : 1.5
            );
            if (b.isJustReflected || wasGroggy) {
              this.hitStopTimer = Math.max(this.hitStopTimer, 0.026);
            }
          } else if (wasGroggy && res.appliedDamage > 0) {
            this.effects.spawnStarFlash(b.x, b.y, 6, '#fde047', 0.16);
          }
          if (this.boss.isDead) {
            break;
          }
        }
      }
    }

    // 2. Boss body contact (during dash or direct touch)
    if (!this.boss.isDead && !this.boss.isGroggy && !this.player.isInvulnerable) {
      const contactRadius = this.boss.radius * 0.78;
      if (
        circleCircleHit(
          this.player.x,
          this.player.y,
          PLAYER_BALANCE.hitboxRadius,
          this.boss.x,
          this.boss.y,
          contactRadius
        )
      ) {
        if (this.player.takeDamage(this.effects, this.options.screenShake)) {
          this.hitsTaken++;
          this.combo = 0;
        }
      }
    }

    // 3. Floor hazards & beams (also triggers Dash Just-Evade when dashing through)
    if (!this.player.isInvulnerable || this.player.isDashing) {
      for (const h of this.effects.hazards) {
        let hit = false;
        let markOneShotHazard = false;
        if (h.kind === 'ice_zone') {
          hit = circleCircleHit(
            this.player.x,
            this.player.y,
            PLAYER_BALANCE.hitboxRadius,
            h.x,
            h.y,
            h.radius - 2
          );
        } else if (h.kind === 'void_blast' && !h.damageAppliedToPlayer) {
          hit = circleCircleHit(
            this.player.x,
            this.player.y,
            PLAYER_BALANCE.hitboxRadius,
            h.x,
            h.y,
            h.radius
          );
          if (hit) markOneShotHazard = true;
        } else if (h.kind === 'beam' && h.x2 !== undefined && h.y2 !== undefined) {
          const halfW = (h.width ?? 14) * 0.45 + PLAYER_BALANCE.hitboxRadius;
          const d2 = pointSegmentDistSq(this.player.x, this.player.y, h.x, h.y, h.x2, h.y2);
          hit = d2 <= halfW * halfW;
        } else if (h.kind === 'shockwave_ring' && !h.damageAppliedToPlayer) {
          const d = Math.hypot(this.player.x - h.x, this.player.y - h.y);
          if (Math.abs(d - h.radius) <= (h.width ?? 6) * 0.7 + PLAYER_BALANCE.hitboxRadius) {
            hit = true;
            markOneShotHazard = true;
          }
        }

        if (hit) {
          if (this.player.isDashing) {
            if (!h.evadedByDash) {
              h.evadedByDash = true;
              this.player.onDashEvade(this.effects);
            }
          } else if (!this.player.isInvulnerable) {
            if (markOneShotHazard) h.damageAppliedToPlayer = true;
            if (this.player.takeDamage(this.effects, this.options.screenShake)) {
              this.hitsTaken++;
              this.combo = 0;
            }
            break;
          }
        }
      }
    }
  }

  private resolveTutorialCollisions(): void {
    const bulletsSnapshot = [...this.projectiles.bullets];
    for (const b of bulletsSnapshot) {
      if (!this.projectiles.bullets.includes(b)) continue;

      if (b.owner === 'enemy') {
        if (this.player.isDashing) {
          if (
            !b.evadedByDash &&
            circleCircleHit(
              this.player.x,
              this.player.y,
              PLAYER_BALANCE.hitboxRadius + 6,
              b.x,
              b.y,
              b.radius
            )
          ) {
            b.evadedByDash = true;
            this.player.onDashEvade(this.effects);
            if (!b.reflectable) {
              this.tutorial.onBulletEvaded();
            }
          }
        } else if (
          !this.player.isInvulnerable &&
          circleCircleHit(
            this.player.x,
            this.player.y,
            PLAYER_BALANCE.hitboxRadius,
            b.x,
            b.y,
            b.radius * 0.75
          )
        ) {
          const idx = this.projectiles.bullets.indexOf(b);
          if (idx !== -1) this.projectiles.bullets.splice(idx, 1);
          if (this.player.takeDamage(this.effects, this.options.screenShake)) {
            this.combo = 0;
            if (this.player.hp <= 0) {
              this.player.hp = this.player.maxHp;
              this.effects.spawnText(this.player.x, this.player.y - 18, 'HP RECOVERED', '#5eead4');
            }
          }
        }
      } else if (
        circleCircleHit(
          this.tutorial.x,
          this.tutorial.y,
          this.tutorial.radius,
          b.x,
          b.y,
          b.radius
        )
      ) {
        const isRef = b.owner === 'reflected';
        const idx = this.projectiles.bullets.indexOf(b);
        if (idx !== -1) this.projectiles.bullets.splice(idx, 1);
        this.effects.spawnDirectionalParticles(
          b.x,
          b.y,
          b.vx,
          b.vy,
          1.2,
          isRef ? 8 : 4,
          isRef ? '#67e8f9' : '#22d3ee',
          22,
          72,
          0.22,
          2
        );
        if (isRef) {
          this.effects.spawnStarFlash(b.x, b.y, 10, '#67e8f9', 0.22);
        }
        this.tutorial.onTurretHit(isRef, this.effects);
      }
    }
  }

  private pushHud(): void {
    this.callbacks.onHudUpdate({
      playerHp: this.player.hp,
      playerMaxHp: this.player.maxHp,
      energy: Math.floor(this.player.energy),
      maxEnergy: this.player.maxEnergy,
      reflectCooldown: this.player.reflectCooldown,
      reflectMaxCooldown: PLAYER_BALANCE.reflectCooldown,
      reflectActive: this.player.isReflecting,
      dashCooldown: this.player.dashCooldown,
      dashMaxCooldown: PLAYER_BALANCE.dashCooldown,
      bossId: this.boss.config.id,
      bossName: this.boss.config.name,
      bossTitleEn: this.boss.config.titleEn,
      bossSubtitle: this.boss.config.subtitle,
      bossAccentColor: this.boss.config.accentColor,
      bossHp: Math.max(0, this.boss.hp),
      bossMaxHp: this.boss.maxHp,
      bossPosture: this.boss.posture,
      bossMaxPosture: this.boss.maxPosture,
      bossPhase: this.boss.phase,
      bossMaxPhases: this.boss.maxPhases,
      bossGroggy: this.boss.isGroggy,
      bossGroggyTimer: this.boss.groggyTimer,
      bossShroudActive: this.boss.isShroudActive,
      bossShroudTimer: this.boss.shroudTimer,
      bossMirrorStance: this.boss.isMirrorStance,
      bossMirrorTimer: this.boss.mirrorStanceTimer,
      bossSlowed: this.boss.isSlowed,
      bossSlowTimer: this.boss.slowTimer,
      introActive: this.introTimer > 0,
      introProgress:
        this.introTimer > 0
          ? 1 - this.introTimer / GameEngine.INTRO_DURATION
          : 1,
      elapsedTime: this.elapsedTime,
      combo: this.combo,
      maxCombo: this.maxCombo,
      reflections: this.reflections,
      justReflections: this.justReflections,
      reflectedDamage: Math.round(this.reflectedDamage),
      hitsTaken: this.hitsTaken,
      bannerText: this.bannerText,
      isTutorial: this.isTutorial,
      tutorialStep: this.tutorial.step,
      tutorialStepProgress: this.tutorial.progressText,
    });
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    const { ox, oy } = this.effects.getShakeOffset();
    ctx.save();
    ctx.translate(ox, oy);

    // 1. Pre-baked Pixel Art Arena Background
    const arena = this.sprites.arenas[this.currentBossId] ?? this.sprites.arenas[0];
    ctx.drawImage(arena, 0, 0);

    // 1b. Living Arena Atmosphere (braziers, floor runes, ambient particles, Phase 3 shift)
    this.effects.renderArenaAtmosphere(
      ctx,
      this.currentBossId,
      this.boss.phase,
      this.totalTime
    );

    // 2. Floor Telegraphs & Hazards
    this.effects.renderUnderlay(ctx);

    // 3. Boss or Tutorial Turret
    if (this.isTutorial) {
      this.tutorial.render(ctx, this.sprites, this.totalTime);
    } else {
      const introProgress =
        this.introTimer > 0 ? 1 - this.introTimer / GameEngine.INTRO_DURATION : 1;
      if (this.introTimer > 0) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - introProgress) * 0.36);
        ctx.fillStyle = this.boss.config.accentColor;
        const beamW = Math.max(2, Math.round(24 * (1 - introProgress)));
        ctx.fillRect(Math.round(this.boss.x - beamW * 0.5), 30, beamW, Math.round(this.boss.y - 20));
        ctx.restore();
      }
      this.boss.render(ctx, this.sprites, this.totalTime, introProgress);
    }

    // 4. Player
    this.player.render(ctx, this.sprites, this.input);

    // 5. Projectiles
    this.projectiles.render(ctx, this.sprites, this.totalTime);

    // 6. Shockwaves, Particles, Combat Text, 1-HP Vignette, Screen Flash
    this.effects.renderOverlay(ctx, this.player.hp === 1, this.totalTime);

    ctx.restore();
  }
}
