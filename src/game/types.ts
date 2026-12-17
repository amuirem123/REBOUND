export const GAME_WIDTH = 480;
export const GAME_HEIGHT = 270;
export const ARENA_MARGIN_X = 22;
export const ARENA_MARGIN_TOP = 30;
export const ARENA_MARGIN_BOTTOM = 20;

export type ScreenState =
  | 'TITLE'
  | 'PLAYING'
  | 'PAUSED'
  | 'RESULT'
  | 'ENDING';

export type BulletElement = 'none' | 'fire' | 'ice' | 'lightning' | 'void';
export type BulletOwner = 'enemy' | 'player' | 'reflected';
export type BulletMotion = 'straight' | 'homing' | 'spread' | 'orbiter';

export interface BossConfig {
  id: number;
  key: 'warden' | 'witch' | 'watcher' | 'king';
  name: string;
  subtitle: string;
  titleEn: string;
  description: string;
  tip: string;
  maxHp: number;
  maxPosture: number;
  accentColor: string;
  themeColor: string;
}

export interface HudSnapshot {
  playerHp: number;
  playerMaxHp: number;
  energy: number;
  maxEnergy: number;
  reflectCooldown: number;
  reflectMaxCooldown: number;
  reflectActive: boolean;
  dashCooldown: number;
  dashMaxCooldown: number;
  bossId: number;
  bossName: string;
  bossTitleEn: string;
  bossSubtitle: string;
  bossAccentColor: string;
  bossHp: number;
  bossMaxHp: number;
  bossPosture: number;
  bossMaxPosture: number;
  bossPhase: number;
  bossMaxPhases: number;
  bossGroggy: boolean;
  bossGroggyTimer: number;
  bossShroudActive: boolean;
  bossShroudTimer: number;
  bossMirrorStance: boolean;
  bossMirrorTimer: number;
  bossSlowed: boolean;
  bossSlowTimer: number;
  introActive: boolean;
  introProgress: number;
  elapsedTime: number;
  combo: number;
  maxCombo: number;
  reflections: number;
  justReflections: number;
  reflectedDamage: number;
  hitsTaken: number;
  bannerText: string | null;
  isTutorial: boolean;
  tutorialStep: number; // 0: move, 1: shoot, 2: dash, 3: reflect, 4: ult, 5: complete
  tutorialStepProgress: string;
}

export interface FightResult {
  victory: boolean;
  bossId: number;
  bossName: string;
  isBossRush: boolean;
  timeSeconds: number;
  hitsTaken: number;
  reflections: number;
  justReflections: number;
  reflectedDamage: number;
  maxCombo: number;
  isNewBestTime: boolean;
}

export interface BossRecord {
  cleared: boolean;
  bestTimeSeconds: number | null;
  bestHitsTaken: number | null;
  clears: number;
}

export interface GameRecords {
  unlockedBossIndex: number; // 0..3
  bosses: Record<number, BossRecord>;
  totalReflections: number;
  totalReflectedDamage: number;
  bestComboStreak: number;
  fastestFullRushSeconds: number | null;
  fullRushClears: number;
}

export interface GameOptions {
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  bgmVolume: number; // 0..1
  screenShake: boolean;
}
