import { GameOptions, GameRecords } from './types';

const RECORDS_KEY = 'rebound_game_records_v1';
const OPTIONS_KEY = 'rebound_game_options_v1';

export function createDefaultRecords(): GameRecords {
  return {
    unlockedBossIndex: 0,
    bosses: {
      0: { cleared: false, bestTimeSeconds: null, bestHitsTaken: null, clears: 0 },
      1: { cleared: false, bestTimeSeconds: null, bestHitsTaken: null, clears: 0 },
      2: { cleared: false, bestTimeSeconds: null, bestHitsTaken: null, clears: 0 },
      3: { cleared: false, bestTimeSeconds: null, bestHitsTaken: null, clears: 0 },
    },
    totalReflections: 0,
    totalReflectedDamage: 0,
    bestComboStreak: 0,
    fastestFullRushSeconds: null,
    fullRushClears: 0,
  };
}

export function loadRecords(): GameRecords {
  try {
    const raw = localStorage.getItem(RECORDS_KEY);
    if (!raw) return createDefaultRecords();
    const parsed = JSON.parse(raw) as Partial<GameRecords>;
    const base = createDefaultRecords();
    return {
      unlockedBossIndex: Math.max(0, Math.min(3, parsed.unlockedBossIndex ?? 0)),
      bosses: {
        0: { ...base.bosses[0], ...(parsed.bosses?.[0] ?? {}) },
        1: { ...base.bosses[1], ...(parsed.bosses?.[1] ?? {}) },
        2: { ...base.bosses[2], ...(parsed.bosses?.[2] ?? {}) },
        3: { ...base.bosses[3], ...(parsed.bosses?.[3] ?? {}) },
      },
      totalReflections: parsed.totalReflections ?? 0,
      totalReflectedDamage: parsed.totalReflectedDamage ?? 0,
      bestComboStreak: parsed.bestComboStreak ?? 0,
      fastestFullRushSeconds: parsed.fastestFullRushSeconds ?? null,
      fullRushClears: parsed.fullRushClears ?? 0,
    };
  } catch {
    return createDefaultRecords();
  }
}

export function saveRecords(records: GameRecords): void {
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetRecords(): GameRecords {
  const fresh = createDefaultRecords();
  saveRecords(fresh);
  return fresh;
}

export function loadOptions(): GameOptions {
  try {
    const raw = localStorage.getItem(OPTIONS_KEY);
    if (!raw) {
      return { masterVolume: 0.75, sfxVolume: 0.85, bgmVolume: 0.55, screenShake: true };
    }
    const parsed = JSON.parse(raw) as Partial<GameOptions>;
    return {
      masterVolume: typeof parsed.masterVolume === 'number' ? parsed.masterVolume : 0.75,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? parsed.sfxVolume : 0.85,
      bgmVolume: typeof parsed.bgmVolume === 'number' ? parsed.bgmVolume : 0.55,
      screenShake: typeof parsed.screenShake === 'boolean' ? parsed.screenShake : true,
    };
  } catch {
    return { masterVolume: 0.75, sfxVolume: 0.85, bgmVolume: 0.55, screenShake: true };
  }
}

export function saveOptions(options: GameOptions): void {
  try {
    localStorage.setItem(OPTIONS_KEY, JSON.stringify(options));
  } catch {
    // Ignore storage errors
  }
}
