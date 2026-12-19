import { GameOptions } from './types';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface BossTrack {
  baseBpm: number;
  bassPattern: number[];
  leadPattern: number[];
  bassWave: OscillatorType;
  leadWave: OscillatorType;
  filterFreq: number;
}

const BOSS_TRACKS: Record<number, BossTrack> = {
  // Boss 1: Ashen Warden — Heavy Dorian war march (D minor)
  0: {
    baseBpm: 118,
    bassPattern: [38, 0, 38, 41, 38, 0, 43, 41, 38, 0, 38, 45, 43, 0, 41, 40],
    leadPattern: [62, 0, 65, 69, 67, 0, 65, 64, 62, 0, 69, 72, 70, 69, 67, 64],
    bassWave: 'sawtooth',
    leadWave: 'triangle',
    filterFreq: 780,
  },
  // Boss 2: Frost Witch — Crystalline harmonic minor arpeggio (F# minor)
  1: {
    baseBpm: 126,
    bassPattern: [42, 0, 49, 0, 42, 0, 47, 0, 41, 0, 47, 0, 42, 46, 49, 0],
    leadPattern: [73, 76, 78, 73, 81, 78, 76, 73, 72, 76, 79, 76, 73, 78, 85, 81],
    bassWave: 'triangle',
    leadWave: 'sine',
    filterFreq: 1100,
  },
  // Boss 3: Abyssal Watcher — Ominous dark synth drone + tritone pulse (C phrygian)
  2: {
    baseBpm: 112,
    bassPattern: [36, 36, 0, 37, 36, 0, 42, 37, 36, 36, 0, 39, 43, 0, 42, 37],
    leadPattern: [60, 0, 66, 0, 67, 61, 0, 60, 60, 0, 66, 72, 67, 0, 61, 60],
    bassWave: 'sawtooth',
    leadWave: 'square',
    filterFreq: 620,
  },
  // Boss 4: The Mirror King — Grand baroque dark climax (E harmonic minor)
  3: {
    baseBpm: 136,
    bassPattern: [40, 52, 40, 52, 43, 55, 43, 55, 47, 59, 47, 59, 46, 58, 47, 59],
    leadPattern: [64, 67, 71, 76, 75, 71, 67, 71, 72, 76, 79, 76, 74, 71, 75, 79],
    bassWave: 'sawtooth',
    leadWave: 'triangle',
    filterFreq: 1250,
  },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private options: GameOptions = {
    masterVolume: 0.75,
    sfxVolume: 0.85,
    bgmVolume: 0.55,
    screenShake: true,
  };
  private lastShotTime = 0;
  private lastEnemyFireTime = 0;

  private bgmTimerId: number | null = null;
  private bgmPlaying = false;
  private bgmPaused = false;
  private bgmBossId = 0;
  private bgmPhase = 1;
  private bgmStep = 0;
  private nextNoteTime = 0;

  setOptions(options: GameOptions): void {
    this.options = options;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
  }

  private getSfxGain(): number {
    return Math.max(0, Math.min(1, this.options.masterVolume * this.options.sfxVolume));
  }

  private getBgmGain(): number {
    return Math.max(0, Math.min(1, this.options.masterVolume * this.options.bgmVolume));
  }

  startBgm(bossId: number): void {
    this.stopBgm();
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.bgmBossId = bossId;
    this.bgmPhase = 1;
    this.bgmStep = 0;
    this.bgmPlaying = true;
    this.bgmPaused = false;
    this.nextNoteTime = ctx.currentTime + 0.06;

    this.bgmTimerId = window.setInterval(() => {
      this.scheduleBgmSteps();
    }, 35);
  }

  setBgmPhase(phase: number): void {
    this.bgmPhase = Math.max(1, phase);
  }

  setBgmPaused(paused: boolean): void {
    this.bgmPaused = paused;
    if (!paused && this.ctx) {
      this.nextNoteTime = Math.max(this.nextNoteTime, this.ctx.currentTime + 0.05);
    }
  }

  stopBgm(): void {
    this.bgmPlaying = false;
    this.bgmPaused = false;
    if (this.bgmTimerId !== null) {
      clearInterval(this.bgmTimerId);
      this.bgmTimerId = null;
    }
  }

  private scheduleBgmSteps(): void {
    if (!this.bgmPlaying || this.bgmPaused || !this.ctx) return;
    const ctx = this.ctx;
    if (ctx.state === 'suspended') return;

    const track = BOSS_TRACKS[this.bgmBossId] ?? BOSS_TRACKS[0];
    const phaseTempoBoost = (this.bgmPhase - 1) * 14;
    const bpm = track.baseBpm + phaseTempoBoost;
    const stepDuration = 60 / bpm / 2;

    while (this.nextNoteTime < ctx.currentTime + 0.14) {
      this.playBgmStepAt(this.nextNoteTime, this.bgmStep, stepDuration, track);
      this.nextNoteTime += stepDuration;
      this.bgmStep = (this.bgmStep + 1) % 16;
    }
  }

  private playBgmStepAt(
    time: number,
    step: number,
    stepDur: number,
    track: BossTrack
  ): void {
    const bgmVol = this.getBgmGain();
    if (!this.ctx || bgmVol <= 0.002) return;

    const ctx = this.ctx;
    const bassMidi = track.bassPattern[step];
    const leadMidi = track.leadPattern[step];

    if (bassMidi > 0) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = track.bassWave;
      osc.frequency.setValueAtTime(midiToFreq(bassMidi), time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(
        track.filterFreq + (this.bgmPhase - 1) * 240,
        time
      );

      const peak = 0.095 * bgmVol;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peak, time + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 0.92);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(time);
      osc.stop(time + stepDur * 0.95);
    }

    if (leadMidi > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = track.leadWave;
      const octaveShift = this.bgmPhase >= 3 && step % 2 === 1 ? 12 : 0;
      osc.frequency.setValueAtTime(midiToFreq(leadMidi + octaveShift), time);

      const peak = (0.065 + (this.bgmPhase - 1) * 0.014) * bgmVol;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peak, time + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 0.85);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(time);
      osc.stop(time + stepDur * 0.88);
    }

    if (step % 4 === 0 || (this.bgmPhase >= 2 && step % 2 === 0)) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const isKick = step % 4 === 0;
      osc.frequency.setValueAtTime(isKick ? 125 : 220, time);
      osc.frequency.exponentialRampToValueAtTime(isKick ? 42 : 95, time + 0.07);
      const peak = (isKick ? 0.11 : 0.04) * bgmVol;
      gain.gain.setValueAtTime(peak, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(time);
      osc.stop(time + 0.09);
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    const vol = volume * this.getSfxGain();
    if (!ctx || vol <= 0.001) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  private noise(duration: number, volume: number, filterFreq = 1200, delay = 0): void {
    const ctx = this.ensureContext();
    const vol = volume * this.getSfxGain();
    if (!ctx || vol <= 0.001) return;

    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  playBasicAttack(): void {
    const now = performance.now();
    if (now - this.lastShotTime < 50) return;
    this.lastShotTime = now;
    this.tone(680, 320, 0.075, 'triangle', 0.14);
  }

  playEnemyFire(): void {
    const now = performance.now();
    if (now - this.lastEnemyFireTime < 70) return;
    this.lastEnemyFireTime = now;
    this.tone(290, 145, 0.085, 'sawtooth', 0.08);
  }

  playBulletImpact(): void {
    this.tone(240, 90, 0.06, 'square', 0.08);
  }

  playReflectSuccess(combo = 1): void {
    const pitchBoost = Math.min(1.35, 1 + (combo - 1) * 0.04);
    this.tone(520 * pitchBoost, 1180 * pitchBoost, 0.16, 'sine', 0.34);
    this.tone(880 * pitchBoost, 1560 * pitchBoost, 0.14, 'triangle', 0.22, 0.02);
    this.tone(180, 75, 0.14, 'square', 0.16);
    this.noise(0.08, 0.16, 3600);
  }

  playJustReflectSuccess(combo = 1): void {
    const pitchBoost = Math.min(1.4, 1 + (combo - 1) * 0.04);
    this.tone(740 * pitchBoost, 1760 * pitchBoost, 0.19, 'sine', 0.38);
    this.tone(1108 * pitchBoost, 2093 * pitchBoost, 0.18, 'triangle', 0.28, 0.02);
    this.tone(1480 * pitchBoost, 2400 * pitchBoost, 0.16, 'sine', 0.18, 0.045);
    this.tone(150, 58, 0.17, 'square', 0.22);
    this.noise(0.11, 0.22, 4800);
  }

  playReflectFail(): void {
    this.tone(240, 140, 0.09, 'sine', 0.12);
    this.noise(0.07, 0.08, 900);
  }

  playReflectReady(): void {
    this.tone(880, 1320, 0.07, 'sine', 0.1);
    this.tone(1320, 1760, 0.06, 'triangle', 0.06, 0.025);
  }

  playDash(): void {
    this.noise(0.14, 0.18, 2400);
    this.tone(420, 180, 0.12, 'triangle', 0.14);
  }

  playJustEvade(): void {
    this.tone(720, 1320, 0.11, 'sine', 0.22);
    this.tone(1080, 1760, 0.1, 'triangle', 0.15, 0.015);
    this.noise(0.06, 0.12, 4200);
  }

  playUltimateRelease(): void {
    this.tone(140, 620, 0.35, 'sawtooth', 0.25);
    this.tone(330, 990, 0.42, 'triangle', 0.28, 0.04);
    this.tone(660, 1320, 0.45, 'sine', 0.25, 0.08);
    this.noise(0.36, 0.3, 2800);
  }

  playPlayerHit(): void {
    this.tone(170, 55, 0.26, 'sawtooth', 0.32);
    this.noise(0.22, 0.28, 950);
  }

  playLowHpWarning(): void {
    this.tone(92, 54, 0.12, 'triangle', 0.22, 0.08);
    this.tone(86, 48, 0.16, 'triangle', 0.18, 0.24);
  }

  playBossHit(heavy = false, crit = false): void {
    if (heavy) {
      this.tone(260, 75, 0.15, 'sawtooth', 0.24);
      this.noise(0.11, 0.18, 1700);
      if (crit) {
        this.tone(740, 1180, 0.11, 'triangle', 0.18);
      }
    } else if (crit) {
      this.tone(540, 880, 0.07, 'triangle', 0.14);
      this.tone(310, 150, 0.06, 'triangle', 0.11);
    } else {
      this.tone(310, 150, 0.06, 'triangle', 0.11);
    }
  }

  playBossStagger(): void {
    this.tone(440, 220, 0.28, 'sawtooth', 0.26);
    this.tone(330, 110, 0.36, 'square', 0.22, 0.06);
    this.noise(0.25, 0.22, 1600);
  }

  playPhaseTransition(): void {
    this.tone(110, 220, 0.35, 'sawtooth', 0.26);
    this.tone(165, 440, 0.45, 'triangle', 0.22, 0.08);
    this.noise(0.35, 0.22, 1900, 0.05);
  }

  playBossDeath(): void {
    this.tone(240, 48, 0.65, 'sawtooth', 0.32);
    this.tone(480, 96, 0.55, 'triangle', 0.25, 0.12);
    this.noise(0.65, 0.32, 1400);
    this.tone(523, 784, 0.35, 'sine', 0.18, 0.45);
  }

  playMirrorTransition(): void {
    this.tone(1240, 2280, 0.09, 'triangle', 0.14);
    this.tone(920, 460, 0.18, 'sine', 0.12, 0.04);
    this.noise(0.14, 0.14, 3800, 0.03);
  }

  playIcePillarLand(): void {
    this.tone(175, 48, 0.13, 'sawtooth', 0.22);
    this.tone(520, 150, 0.1, 'triangle', 0.18);
    this.tone(1320, 840, 0.07, 'sine', 0.11, 0.01);
    this.noise(0.11, 0.2, 2600);
  }

  playIcePillarShatter(): void {
    this.tone(1480, 460, 0.18, 'triangle', 0.2);
    this.tone(240, 72, 0.22, 'sawtooth', 0.22);
    this.noise(0.2, 0.24, 3600);
  }

  playUiClick(): void {
    this.tone(540, 720, 0.05, 'triangle', 0.12);
  }
}

export const soundEngine = new SoundEngine();
