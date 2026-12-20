import {
  ARENA_MARGIN_X,
  FightResult,
  GAME_HEIGHT,
  GAME_WIDTH,
  GameOptions,
  HudSnapshot,
} from './types';
import { getSpriteBank, SpriteBank } from './sprites';
import { InputState, Player, PLAYER_BALANCE } from './player';
import { ProjectileManager } from './projectile';
import {
  EffectsManager,
  getIceWallSegmentBounds,
  ICE_WALL_SEGMENTS,
  isPointBehindPillar,
} from './effects';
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
    const ctx = canvas.getContext('2d', { alpha: false });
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

    const prevPlayerX = this.player.x;
    const prevPlayerY = this.player.y;
    this.player.update(
      simDt,
      this.boss.isDead ? { ...this.input, shooting: false } : this.input,
      this.projectiles,
      this.effects
    );
    this.boss.update(simDt, this.player.x, this.player.y, this.projectiles, this.effects);
    if (this.boss.shouldRefreshPlayerReflect) {
      this.boss.shouldRefreshPlayerReflect = false;
      this.player.reflectCooldown = 0;
      soundEngine.playReflectReady();
      this.effects.spawnShockwave(this.player.x, this.player.y, 28, '#fde047', 0.28, 2);
      this.effects.spawnText(this.player.x, this.player.y - 18, 'REFLECT READY!', '#fde047');
    }

    // Target Black Hole with reflected bullets during Abyssal Watcher's Last Stand
    const bhTarget =
      this.effects.blackHole && this.effects.blackHole.state === 'active'
        ? this.effects.blackHole
        : null;
    const reflectTargetX = bhTarget ? bhTarget.x : this.boss.x;
    const reflectTargetY = bhTarget ? bhTarget.y : this.boss.y;

    // Process Reflection Window before bullet-player damage checks
    const reflectOut = processReflectionWindow(
      this.player,
      reflectTargetX,
      reflectTargetY,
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
      reflectTargetX,
      reflectTargetY,
      this.effects
    );

    // Gentle gravity pull toward active Black Hole (easily resisted with WASD / escaped with Shift)
    if (bhTarget && !this.player.isDashing) {
      const dx = bhTarget.x - this.player.x;
      const dy = bhTarget.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        const pull = 36 * simDt;
        this.player.x += (dx / dist) * pull;
        this.player.y += (dy / dist) * pull;
      }
    }

    this.resolveCollisions(prevPlayerX, prevPlayerY);
    const fxEvents = this.effects.update(simDt);
    if (fxEvents.iceLanded > 0) {
      soundEngine.playIcePillarLand();
      this.effects.addShake(2.3, 0.12, this.options.screenShake);
    }
    if (fxEvents.iceShattered > 0) {
      soundEngine.playIcePillarShatter();
      this.effects.addShake(2.8, 0.16, this.options.screenShake);
    }
    if (fxEvents.iceWallErupted) {
      soundEngine.playPillarErupt();
      this.effects.addShake(2.6, 0.18, this.options.screenShake);
    }
    if (fxEvents.iceWallSlammed) {
      soundEngine.playIcePillarShatter();
      this.effects.addShake(4.0, 0.28, this.options.screenShake);
      if (Math.abs(this.player.x - GAME_WIDTH * 0.5) <= 18) {
        if (this.player.isDashing) {
          this.player.onDashEvade(this.effects);
        } else if (!this.player.isInvulnerable) {
          if (this.player.takeDamage(this.effects, this.options.screenShake)) {
            this.hitsTaken++;
            this.combo = 0;
          }
        }
      }
    }
    if (fxEvents.blackHoleSwallowed) {
      this.boss.completeBlackHoleExecution(
        this.projectiles,
        this.effects,
        this.options.screenShake
      );
    }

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
    if (this.hudThrottleTimer >= 0.066) {
      this.hudThrottleTimer = 0;
      this.pushHud();
    }
  }

  private resolveCollisions(prevPlayerX: number, prevPlayerY: number): void {
    // 1. Bullet collisions (O(N) reverse index loop, zero snapshot allocation)
    const bullets = this.projectiles.bullets;
    for (let i = bullets.length - 1; i >= 0; i--) {
      if (i >= bullets.length) continue;
      const b = bullets[i];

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
          bullets.splice(i, 1);
          if (this.player.takeDamage(this.effects, this.options.screenShake)) {
            this.hitsTaken++;
            this.combo = 0;
          }
        }
      } else if (!this.boss.isDead) {
        // Check player/reflected bullets feeding Abyssal Watcher's Black Hole
        const bh = this.effects.blackHole;
        if (
          bh &&
          bh.state === 'active' &&
          circleCircleHit(bh.x, bh.y, bh.radius + 4, b.x, b.y, b.radius)
        ) {
          const isRef = b.owner === 'reflected';
          bullets.splice(i, 1);

          const gain = isRef ? (b.isJustReflected ? 10 : 7) : 0.5;
          bh.charge = Math.min(bh.maxCharge, bh.charge + gain);
          bh.flashTimer = 0.09;
          soundEngine.playBossHit(isRef, Boolean(b.isJustReflected));
          this.effects.spawnParticles(
            b.x,
            b.y,
            isRef ? 10 : 4,
            isRef ? '#67e8f9' : '#e879f9',
            20,
            68,
            0.24,
            isRef ? 2 : 1
          );
          if (isRef) {
            this.effects.spawnShockwave(bh.x, bh.y, bh.radius + 14, '#67e8f9', 0.22, 2);
            this.effects.spawnText(bh.x, bh.y - bh.radius - 6, `+${gain}`, '#67e8f9');
            this.effects.addShake(2.0, 0.1, this.options.screenShake);
          }
          if (bh.charge >= bh.maxCharge) {
            this.boss.beginBlackHoleSwallow(
              this.projectiles,
              this.effects,
              this.options.screenShake
            );
            break;
          }
          continue;
        }

        // Check player/reflected bullets hitting Frost Witch closing Ice Walls
        let consumedByWall = false;
        if (this.effects.iceWalls.length > 0) {
          for (const iw of this.effects.iceWalls) {
            if (iw.state !== 'closing') continue;
            const halfW = iw.width * 0.5;
            if (b.x + b.radius >= iw.x - halfW && b.x - b.radius <= iw.x + halfW) {
              if (b.y >= iw.yTop && b.y <= iw.yBottom) {
                const [weakTop, weakBot] = getIceWallSegmentBounds(
                  iw.yTop,
                  iw.yBottom,
                  iw.weakIndex
                );
                const hitsWeak = b.y >= weakTop && b.y <= weakBot;
                if (hitsWeak && iw.weakBroken) {
                  // Broken gap lets bullets pass straight through
                  continue;
                }
                bullets.splice(i, 1);
                consumedByWall = true;
                if (hitsWeak) {
                  iw.weakHp = Math.max(0, iw.weakHp - 1);
                  iw.weakFlashTimer = 0.09;
                  this.effects.spawnParticles(
                    b.x,
                    b.y,
                    6,
                    iw.weakHp <= 1 ? '#fef08a' : '#bae6fd',
                    18,
                    64,
                    0.24,
                    2
                  );
                  if (iw.weakHp <= 0) {
                    iw.weakBroken = true;
                    const midY = (weakTop + weakBot) * 0.5;
                    soundEngine.playIcePillarShatter();
                    this.effects.spawnShockwave(iw.x, midY, 28, '#fef08a', 0.26, 2);
                    this.effects.spawnShockwave(iw.x, midY, 18, '#e0f2fe', 0.22, 1.5);
                    this.effects.spawnStarFlash(iw.x, midY, 10, '#ffffff', 0.22);
                    this.effects.spawnParticles(iw.x, midY, 18, '#e0f2fe', 36, 110, 0.36, 2);
                    this.effects.spawnParticles(iw.x, midY, 10, '#fde047', 24, 82, 0.3, 1);
                    this.effects.addShake(2.4, 0.14, this.options.screenShake);
                    this.effects.spawnText(iw.x, midY - 12, 'BREAK!', '#fef08a');
                  } else {
                    soundEngine.playBulletImpact();
                  }
                } else {
                  soundEngine.playBulletImpact();
                  this.effects.spawnParticles(b.x, b.y, 3, '#7dd3fc', 12, 38, 0.18, 1);
                }
                break;
              }
            }
          }
        }
        if (consumedByWall) {
          continue;
        }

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
          bullets.splice(i, 1);
          const lenAfterSplice = bullets.length;

          if (isRef && b.isMirrorCore && this.boss.lastStandActive && this.boss.config.id === 3) {
            this.hitStopTimer = 0.14;
            this.reflections++;
            this.reflectedDamage += 25;
            this.boss.completeMirrorCoreExecution(
              this.projectiles,
              this.effects,
              this.options.screenShake
            );
            break;
          }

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
          if (bullets.length !== lenAfterSplice) {
            // Phase transition or Last Stand mutated/cleared bullets; re-clamp index safely
            i = Math.min(i, bullets.length);
          }
        }
      }
    }

    // 1b. Obsidian Pillar rising eruption damage & solid push-out
    for (const pil of this.effects.pillars) {
      if (pil.state === 'rising' && !pil.eruptDamageApplied) {
        if (
          circleCircleHit(
            this.player.x,
            this.player.y,
            PLAYER_BALANCE.hitboxRadius,
            pil.x,
            pil.y,
            pil.radius + 2
          )
        ) {
          pil.eruptDamageApplied = true;
          if (this.player.isDashing) {
            this.player.onDashEvade(this.effects);
          } else if (!this.player.isInvulnerable) {
            if (this.player.takeDamage(this.effects, this.options.screenShake)) {
              this.hitsTaken++;
              this.combo = 0;
            }
          }
        }
      }

      if (pil.state === 'rising' || pil.state === 'standing') {
        const minDist = pil.radius + PLAYER_BALANCE.hitboxRadius + 2;
        const dx = this.player.x - pil.x;
        const dy = this.player.y - pil.y;
        const dist = Math.hypot(dx, dy);
        if (dist < minDist) {
          const nx = dist > 0.01 ? dx / dist : 0;
          const ny = dist > 0.01 ? dy / dist : 1;
          this.player.x = pil.x + nx * minDist;
          this.player.y = pil.y + ny * minDist;
        }
      }
    }

    // 1c. Frost Witch standing Ice Pillar solid push-out
    for (const ip of this.effects.icePillars) {
      if (ip.state === 'standing') {
        const minDist = ip.radius + PLAYER_BALANCE.hitboxRadius + 2;
        const dx = this.player.x - ip.x;
        const dy = this.player.y - ip.y;
        const dist = Math.hypot(dx, dy);
        if (dist < minDist) {
          const nx = dist > 0.01 ? dx / dist : 0;
          const ny = dist > 0.01 ? dy / dist : 1;
          this.player.x = ip.x + nx * minDist;
          this.player.y = ip.y + ny * minDist;
        }
      }
    }

    // 1d. Frost Witch closing Ice Wall swept solid collision (blocks walking & dashing except broken weak gap)
    if (this.effects.iceWalls.length > 0) {
      const pr = PLAYER_BALANCE.hitboxRadius;
      const isWallSolidAtY = (
        iw: (typeof this.effects.iceWalls)[number],
        y: number
      ): boolean => {
        for (let s = 0; s < ICE_WALL_SEGMENTS; s++) {
          if (s === iw.weakIndex && iw.weakBroken) continue;
          const [sTop, sBot] = getIceWallSegmentBounds(iw.yTop, iw.yBottom, s);
          const trimTop = iw.weakBroken && s === iw.weakIndex + 1 ? 2 : 0;
          const trimBot = iw.weakBroken && s === iw.weakIndex - 1 ? 2 : 0;
          if (y >= sTop + trimTop && y <= sBot - trimBot) {
            return true;
          }
        }
        return false;
      };

      for (const iw of this.effects.iceWalls) {
        if (iw.state !== 'closing') continue;
        const minDistX = iw.width * 0.5 + pr;
        const dx = this.player.x - prevPlayerX;

        // Check swept crossing so high-speed dashes can never tunnel through intact ice
        if (prevPlayerX <= iw.x && this.player.x > iw.x - minDistX) {
          const t = dx > 0.001 ? Math.max(0, Math.min(1, (iw.x - prevPlayerX) / dx)) : 1;
          const checkY = prevPlayerY + (this.player.y - prevPlayerY) * t;
          if (
            isWallSolidAtY(iw, checkY) ||
            (Math.abs(this.player.x - iw.x) < minDistX && isWallSolidAtY(iw, this.player.y))
          ) {
            this.player.x = iw.x - minDistX;
          }
        } else if (prevPlayerX >= iw.x && this.player.x < iw.x + minDistX) {
          const t = dx < -0.001 ? Math.max(0, Math.min(1, (iw.x - prevPlayerX) / dx)) : 1;
          const checkY = prevPlayerY + (this.player.y - prevPlayerY) * t;
          if (
            isWallSolidAtY(iw, checkY) ||
            (Math.abs(this.player.x - iw.x) < minDistX && isWallSolidAtY(iw, this.player.y))
          ) {
            this.player.x = iw.x + minDistX;
          }
        }
      }
      const wallPad = pr + 4;
      this.player.x = Math.max(
        ARENA_MARGIN_X + wallPad,
        Math.min(GAME_WIDTH - ARENA_MARGIN_X - wallPad, this.player.x)
      );
    }

    // 2. Boss body contact (during dash or direct touch; skipped while boss is airborne)
    if (
      !this.boss.isDead &&
      !this.boss.isGroggy &&
      !this.boss.isAirborne &&
      !this.player.isInvulnerable
    ) {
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
        } else if (
          (h.kind === 'void_blast' || h.kind === 'fire_slam' || h.kind === 'frost_shatter') &&
          !h.damageAppliedToPlayer
        ) {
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
        } else if (h.kind === 'arena_cover_wave' && !h.damageAppliedToPlayer) {
          const d = Math.hypot(this.player.x - h.x, this.player.y - h.y);
          if (Math.abs(d - h.radius) <= (h.width ?? 11) * 0.65 + PLAYER_BALANCE.hitboxRadius) {
            if (isPointBehindPillar(this.player.x, this.player.y, h.x, h.y, this.effects.pillars)) {
              h.damageAppliedToPlayer = true;
              if (!h.guardedByPillar) {
                h.guardedByPillar = true;
                soundEngine.playReflectSuccess(1);
                this.effects.spawnParticles(this.player.x, this.player.y, 10, '#5eead4', 20, 65, 0.28, 2);
                this.effects.spawnText(this.player.x, this.player.y - 14, 'GUARDED!', '#5eead4');
              }
            } else {
              hit = true;
              markOneShotHazard = true;
            }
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

    // 4. Abyssal Watcher Magnetic Field boundary damage (outside safe inner circle)
    const mf = this.effects.magneticField;
    if (mf && (mf.state === 'shrinking' || mf.state === 'locked')) {
      const dx = this.player.x - mf.x;
      const dy = this.player.y - mf.y;
      const dist = Math.hypot(dx, dy);
      if (dist > mf.radius - PLAYER_BALANCE.hitboxRadius) {
        if (!this.player.isDashing && !this.player.isInvulnerable) {
          if (this.player.takeDamage(this.effects, this.options.screenShake)) {
            this.hitsTaken++;
            this.combo = 0;
          }
          const nx = dx / (dist || 1);
          const ny = dy / (dist || 1);
          const pullBack = Math.min(dist, Math.max(0, mf.radius - 10));
          this.player.x = mf.x + nx * pullBack;
          this.player.y = mf.y + ny * pullBack;
        }
      }
    }

    // 5. Abyssal Watcher Black Hole dark core collision damage + gentle knockback
    const bh = this.effects.blackHole;
    if (bh && bh.state === 'active') {
      const dx = this.player.x - bh.x;
      const dy = this.player.y - bh.y;
      const dist = Math.hypot(dx, dy);
      const coreHitR = bh.radius * 0.62 + PLAYER_BALANCE.hitboxRadius;
      if (dist < coreHitR) {
        if (!this.player.isDashing && !this.player.isInvulnerable) {
          if (this.player.takeDamage(this.effects, this.options.screenShake)) {
            this.hitsTaken++;
            this.combo = 0;
          }
          const nx = dist > 0.01 ? dx / dist : 0;
          const ny = dist > 0.01 ? dy / dist : 1;
          this.player.x = bh.x + nx * (bh.radius + 14);
          this.player.y = bh.y + ny * (bh.radius + 14);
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

    // 3b. Closing Ice Walls (drawn above floor/boss edges, below player/sparks)
    this.effects.renderIceWalls(ctx);

    // 4. Player
    this.player.render(ctx, this.sprites, this.input);

    // 5. Projectiles
    this.projectiles.render(ctx, this.sprites, this.totalTime);

    // 6. Shockwaves, Particles, Combat Text, 1-HP Vignette, Screen Flash
    this.effects.renderOverlay(ctx, this.player.hp === 1, this.totalTime);

    ctx.restore();
  }
}
