import { Player, PLAYER_BALANCE } from './player';
import { ProjectileManager } from './projectile';
import { EffectsManager } from './effects';
import { circleCircleHit, distSq } from './collision';
import { soundEngine } from './audio';

export interface ReflectionOutcome {
  reflectedCount: number;
  justReflectedCount: number;
}

const JUST_REFLECT_WINDOW = 0.085;
const JUST_REFLECT_CLOSE_RADIUS = 15;

export function processReflectionWindow(
  player: Player,
  bossX: number,
  bossY: number,
  projectiles: ProjectileManager,
  effects: EffectsManager,
  currentCombo: number,
  shakeEnabled: boolean
): ReflectionOutcome {
  if (!player.isReflecting) return { reflectedCount: 0, justReflectedCount: 0 };

  let reflectedCount = 0;
  let justReflectedCount = 0;
  const windowElapsed = PLAYER_BALANCE.reflectDuration - player.reflectTimer;
  const withinTimingWindow = windowElapsed <= JUST_REFLECT_WINDOW;

  for (const b of projectiles.bullets) {
    if (b.owner !== 'enemy' || !b.reflectable) continue;
    if (
      circleCircleHit(
        player.x,
        player.y,
        PLAYER_BALANCE.reflectRadius,
        b.x,
        b.y,
        b.radius
      )
    ) {
      const closeEnough =
        distSq(player.x, player.y, b.x, b.y) <=
        JUST_REFLECT_CLOSE_RADIUS * JUST_REFLECT_CLOSE_RADIUS;
      const isJust = withinTimingWindow || closeEnough;

      // Transform into reflected projectile!
      b.owner = 'reflected';
      b.reflectable = false;
      b.motion = 'straight';
      b.bouncesLeft = 0;
      b.isMirageFake = false;
      b.life = 3.5;
      b.isJustReflected = isJust;
      b.trail = [{ x: b.x, y: b.y }];

      const angleToBoss = Math.atan2(bossY - b.y, bossX - b.x);
      const speedMult = isJust ? 1.9 : 1.65;
      const boostSpeed = b.isMirrorCore
        ? 265
        : Math.max(isJust ? 240 : 210, Math.min(330, b.speed * speedMult));
      b.speed = boostSpeed;
      b.vx = Math.cos(angleToBoss) * boostSpeed;
      b.vy = Math.sin(angleToBoss) * boostSpeed;
      if (b.isMirrorCore) {
        b.isJustReflected = true;
        effects.spawnShockwave(b.x, b.y, 68, '#fde047', 0.36, 3);
        effects.spawnText(player.x, player.y - 24, 'THE LAST REFLECTION!', '#fde047');
      }

      // Standard = 1.5 DMG, Just Reflect = 2.2 DMG
      b.damage = isJust ? 2.2 : PLAYER_BALANCE.reflectDamage;
      b.postureDamage =
        (b.element === 'lightning' ? 8.5 : 4.0) + (isJust ? 2.0 : 0);

      const energyGain = isJust ? 16 : PLAYER_BALANCE.reflectEnergyGain;
      player.energy = Math.min(player.maxEnergy, player.energy + energyGain);
      player.reflectHitAnyThisWindow = true;
      reflectedCount++;
      if (isJust) justReflectedCount++;

      effects.spawnStarFlash(
        b.x,
        b.y,
        isJust ? 11 : 7,
        isJust ? '#fde047' : '#67e8f9',
        isJust ? 0.28 : 0.22
      );
      effects.spawnParticles(
        b.x,
        b.y,
        isJust ? 14 : 10,
        isJust ? '#fde047' : '#67e8f9',
        34,
        105,
        0.3,
        2
      );
    }
  }

  if (reflectedCount > 0) {
    if (justReflectedCount > 0) {
      player.applyJustReflectCooldownReduction();
      soundEngine.playJustReflectSuccess(currentCombo + reflectedCount);
      effects.spawnShockwave(player.x, player.y, 46, '#fde047', 0.28, 2.5);
      effects.spawnShockwave(player.x, player.y, 32, '#67e8f9', 0.22, 1.5);
      effects.addScreenFlash('#fde047', 0.2);
      effects.addShake(3.4, 0.16, shakeEnabled);
      effects.spawnText(
        player.x,
        player.y - 16,
        justReflectedCount > 1 ? `JUST REFLECT x${justReflectedCount}!` : 'JUST REFLECT!',
        '#fde047'
      );
    } else {
      soundEngine.playReflectSuccess(currentCombo + reflectedCount);
      effects.spawnShockwave(player.x, player.y, 38, '#67e8f9', 0.24, 2);
      effects.addScreenFlash('#67e8f9', 0.16);
      effects.addShake(2.6, 0.14, shakeEnabled);
      effects.spawnText(
        player.x,
        player.y - 14,
        reflectedCount > 1 ? `REFLECT x${reflectedCount}!` : 'REFLECT!',
        '#67e8f9'
      );
    }
  }

  return { reflectedCount, justReflectedCount };
}

export function triggerUltimateRelease(
  player: Player,
  projectiles: ProjectileManager,
  effects: EffectsManager,
  shakeEnabled: boolean
): { activated: boolean; clearedBullets: number; directDamage: number; directPosture: number } {
  if (player.energy < player.maxEnergy) {
    return { activated: false, clearedBullets: 0, directDamage: 0, directPosture: 0 };
  }

  player.energy = 0;
  let clearedBullets = 0;

  // Clear all reflectable enemy projectiles within huge arena burst
  for (let i = projectiles.bullets.length - 1; i >= 0; i--) {
    const b = projectiles.bullets[i];
    if (b.owner === 'enemy' && b.reflectable && !b.isMirrorCore) {
      effects.spawnParticles(b.x, b.y, 5, '#22d3ee', 20, 70, 0.26, 2);
      projectiles.bullets.splice(i, 1);
      clearedBullets++;
    }
  }

  soundEngine.playUltimateRelease();
  effects.spawnShockwave(player.x, player.y, 180, '#22d3ee', 0.42, 3);
  effects.spawnShockwave(player.x, player.y, 120, '#e0f2fe', 0.34, 2);
  effects.spawnParticles(player.x, player.y, 34, '#67e8f9', 45, 160, 0.45, 2);
  effects.addScreenFlash('#22d3ee', 0.28);
  effects.addShake(4.2, 0.3, shakeEnabled);
  effects.spawnText(player.x, player.y - 16, 'RELEASE!', '#a5f3fc');

  // Heavy burst damage scales slightly with absorbed bullets
  const directDamage = 12 + Math.min(6, clearedBullets);
  const directPosture = 15 + Math.min(8, clearedBullets);

  return {
    activated: true,
    clearedBullets,
    directDamage,
    directPosture,
  };
}
