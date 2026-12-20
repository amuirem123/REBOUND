import { GameOptions } from './types';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Subtle dark minor-pentatonic steps so parry chains rise with tension without sounding cartoony
const COMBO_SEMITONES = [0, 2, 3, 5, 7, 10, 12];

interface BossTrack {
  baseBpm: number;
  barRoots: [number, number, number, number];
  barThirds: [number, number, number, number];
  bassPattern: number[];
  leadBars: number[][];
  leadOctaveShift: number;
  bassWave: OscillatorType;
  leadWave: OscillatorType;
  leadFilterFreq: number;
  leadRelease: number;
  filterFreq: number;
  snareSteps: number[];
  hatDensity: 'sparse' | 'driving' | 'intense';
  padVol: number;
}

const BOSS_TRACKS: Record<number, BossTrack> = {
  // Boss 1: Ashen Warden — Heavy Dorian War March (dark brass & war drums)
  0: {
    baseBpm: 116,
    barRoots: [38, 36, 34, 33],
    barThirds: [3, 4, 4, 4],
    bassPattern: [0, -1, 0, 7, 0, -1, 3, 0, 0, -1, 0, 12, 7, -1, 5, 3],
    leadBars: [
      [62, 0, 65, 69, 67, 0, 65, 64, 62, 0, 69, 72, 70, 69, 67, 64],
      [60, 0, 64, 67, 69, 0, 67, 64, 65, 0, 67, 72, 70, 67, 64, 0],
      [62, 0, 65, 70, 74, 0, 72, 70, 69, 0, 70, 69, 65, 67, 69, 0],
      [69, 0, 64, 68, 71, 0, 69, 68, 64, 69, 73, 0, 76, 73, 69, 64],
    ],
    leadOctaveShift: -12,
    bassWave: 'sawtooth',
    leadWave: 'sawtooth',
    leadFilterFreq: 860,
    leadRelease: 1.05,
    filterFreq: 560,
    snareSteps: [4, 12],
    hatDensity: 'driving',
    padVol: 0.044,
  },
  // Boss 2: Frost Witch — Haunting Harmonic Minor (dark harpsichord / frost bell)
  1: {
    baseBpm: 122,
    barRoots: [42, 38, 35, 37],
    barThirds: [3, 4, 3, 4],
    bassPattern: [0, -1, 7, -1, 0, -1, 12, -1, 0, -1, 7, -1, 3, -1, 7, -1],
    leadBars: [
      [73, 76, 78, 73, 81, 78, 76, 73, 78, 81, 85, 81, 78, 76, 73, 0],
      [74, 78, 81, 74, 86, 81, 78, 74, 76, 78, 81, 83, 81, 78, 74, 0],
      [71, 74, 78, 71, 83, 78, 74, 71, 74, 78, 81, 78, 74, 71, 74, 0],
      [73, 77, 80, 73, 85, 80, 77, 73, 78, 80, 85, 84, 80, 77, 73, 0],
    ],
    leadOctaveShift: -12,
    bassWave: 'sawtooth',
    leadWave: 'triangle',
    leadFilterFreq: 1380,
    leadRelease: 1.25,
    filterFreq: 740,
    snareSteps: [4, 12],
    hatDensity: 'sparse',
    padVol: 0.05,
  },
  // Boss 3: Abyssal Watcher — Ominous Dark Phrygian (brooding low organ / dread pulse)
  2: {
    baseBpm: 110,
    barRoots: [36, 37, 36, 31],
    barThirds: [3, 4, 3, 4],
    bassPattern: [0, 0, -1, 1, 0, -1, 6, 1, 0, 0, -1, 7, 12, -1, 6, 1],
    leadBars: [
      [60, 0, 66, 0, 67, 61, 0, 60, 60, 0, 63, 66, 67, 0, 61, 0],
      [61, 0, 65, 68, 73, 0, 72, 68, 65, 0, 68, 67, 61, 0, 60, 0],
      [60, 0, 66, 72, 73, 0, 72, 66, 60, 0, 63, 67, 70, 67, 66, 0],
      [67, 0, 62, 67, 71, 0, 67, 65, 62, 0, 66, 71, 74, 71, 67, 62],
    ],
    leadOctaveShift: -12,
    bassWave: 'sawtooth',
    leadWave: 'sawtooth',
    leadFilterFreq: 680,
    leadRelease: 1.15,
    filterFreq: 460,
    snareSteps: [6, 12],
    hatDensity: 'driving',
    padVol: 0.056,
  },
  // Boss 4: The Mirror King — Grand Gothic Organ Climax
  3: {
    baseBpm: 132,
    barRoots: [40, 43, 36, 35],
    barThirds: [3, 4, 4, 4],
    bassPattern: [0, 12, 0, 12, 7, 12, 0, 12, 0, 12, 3, 12, 7, 12, 11, 12],
    leadBars: [
      [64, 67, 71, 76, 75, 71, 67, 71, 64, 71, 76, 79, 76, 71, 67, 64],
      [67, 71, 74, 79, 78, 74, 71, 74, 67, 74, 79, 83, 79, 74, 71, 67],
      [60, 64, 67, 72, 71, 67, 64, 67, 60, 67, 72, 76, 72, 67, 64, 60],
      [59, 63, 66, 71, 75, 71, 66, 71, 78, 75, 71, 66, 71, 75, 78, 83],
    ],
    leadOctaveShift: -12,
    bassWave: 'sawtooth',
    leadWave: 'sawtooth',
    leadFilterFreq: 1120,
    leadRelease: 1.0,
    filterFreq: 820,
    snareSteps: [4, 12],
    hatDensity: 'intense',
    padVol: 0.05,
  },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterComp: DynamicsCompressorNode | null = null;
  private sfxBus: GainNode | null = null;
  private bgmBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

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
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Master dynamics compressor for cohesive dark weight without clipping
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-13, ctx.currentTime);
      comp.knee.setValueAtTime(16, ctx.currentTime);
      comp.ratio.setValueAtTime(5, ctx.currentTime);
      comp.attack.setValueAtTime(0.004, ctx.currentTime);
      comp.release.setValueAtTime(0.16, ctx.currentTime);
      comp.connect(ctx.destination);
      this.masterComp = comp;

      // Lightweight cavernous stone-hall echo tail (warm lowpass, zero ConvolverNode CPU cost)
      const echoIn = ctx.createGain();
      const delay = ctx.createDelay(0.5);
      delay.delayTime.setValueAtTime(0.175, ctx.currentTime);
      const echoFilter = ctx.createBiquadFilter();
      echoFilter.type = 'lowpass';
      echoFilter.frequency.setValueAtTime(1280, ctx.currentTime);
      const feedback = ctx.createGain();
      feedback.gain.setValueAtTime(0.32, ctx.currentTime);
      const echoOut = ctx.createGain();
      echoOut.gain.setValueAtTime(0.34, ctx.currentTime);

      echoIn.connect(delay);
      delay.connect(echoFilter);
      echoFilter.connect(feedback);
      feedback.connect(delay);
      echoFilter.connect(echoOut);
      echoOut.connect(comp);

      // Pre-baked 1.0s noise buffer reused across all percussion & foley SFX
      const noiseLen = Math.floor(ctx.sampleRate * 1.0);
      const nBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const nData = nBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) {
        nData[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = nBuf;

      // Dedicated dry/wet buses for SFX and BGM
      const sfxBus = ctx.createGain();
      sfxBus.connect(comp);
      const sfxWet = ctx.createGain();
      sfxWet.gain.setValueAtTime(0.32, ctx.currentTime);
      sfxBus.connect(sfxWet);
      sfxWet.connect(echoIn);
      this.sfxBus = sfxBus;

      const bgmBus = ctx.createGain();
      bgmBus.connect(comp);
      const bgmWet = ctx.createGain();
      bgmWet.gain.setValueAtTime(0.28, ctx.currentTime);
      bgmBus.connect(bgmWet);
      bgmWet.connect(echoIn);
      this.bgmBus = bgmBus;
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
    const phaseTempoBoost = (this.bgmPhase - 1) * 10;
    const bpm = track.baseBpm + phaseTempoBoost;
    const stepDuration = 60 / bpm / 2;

    while (this.nextNoteTime < ctx.currentTime + 0.14) {
      this.playBgmStepAt(this.nextNoteTime, this.bgmStep, stepDuration, track);
      this.nextNoteTime += stepDuration;
      this.bgmStep = (this.bgmStep + 1) % 64;
    }
  }

  private playBgmNoiseHit(
    time: number,
    duration: number,
    volume: number,
    filterType: BiquadFilterType,
    filterFreq: number
  ): void {
    if (!this.ctx || !this.noiseBuffer || !this.bgmBus || volume <= 0.001) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const offset = Math.random() * Math.max(0.01, this.noiseBuffer.duration - duration - 0.02);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmBus);
    src.start(time, offset, duration + 0.01);
  }

  private playBgmStepAt(
    time: number,
    globalStep: number,
    stepDur: number,
    track: BossTrack
  ): void {
    const bgmVol = this.getBgmGain();
    if (!this.ctx || !this.bgmBus || bgmVol <= 0.002) return;

    const ctx = this.ctx;
    const bar = Math.floor(globalStep / 16) % 4;
    const step = globalStep % 16;
    const barRoot = track.barRoots[bar];
    const barThird = track.barThirds[bar];
    const bassOffset = track.bassPattern[step];
    const leadMidi = track.leadBars[bar][step];

    // 1. Dark bowed-string / cathedral organ pad sustained once per bar
    if (step === 0) {
      const padDur = stepDur * 15.8;
      const intervals = [0, barThird, 7];
      for (let i = 0; i < intervals.length; i++) {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = i === 0 ? 'sawtooth' : 'triangle';
        // Slight detuning adds organic dark ensemble warmth
        const detuneCents = i === 0 ? -4 : i === 1 ? 5 : 2;
        osc.frequency.setValueAtTime(midiToFreq(barRoot + 12 + intervals[i]), time);
        osc.detune.setValueAtTime(detuneCents, time);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(480 + (this.bgmPhase - 1) * 140, time);

        const peak = track.padVol * (i === 0 ? 0.8 : 0.65) * bgmVol;
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.linearRampToValueAtTime(peak, time + stepDur * 2.6);
        gain.gain.setValueAtTime(peak * 0.82, time + padDur * 0.68);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + padDur);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.bgmBus);
        osc.start(time);
        osc.stop(time + padDur + 0.04);
      }
    }

    // 2. Heavy dark lowpass bass pulse
    if (bassOffset >= 0) {
      const bassMidi = barRoot + bassOffset;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = track.bassWave;
      osc.frequency.setValueAtTime(midiToFreq(bassMidi), time);
      filter.type = 'lowpass';
      const cut = track.filterFreq + (this.bgmPhase - 1) * 180;
      filter.frequency.setValueAtTime(cut * 1.1, time);
      filter.frequency.exponentialRampToValueAtTime(Math.max(160, cut * 0.45), time + stepDur * 0.92);

      const peak = (step % 4 === 0 ? 0.115 : 0.088) * bgmVol;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peak, time + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 0.96);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmBus);
      osc.start(time);
      osc.stop(time + stepDur * 1.0);
    }

    // 3. Filtered dark-fantasy lead (warm lower register, no chiptune blips)
    if (leadMidi > 0) {
      const noteFreq = midiToFreq(leadMidi + track.leadOctaveShift);
      const dur = stepDur * track.leadRelease;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = track.leadWave;
      osc.frequency.setValueAtTime(noteFreq, time);

      filter.type = 'lowpass';
      const lCut = track.leadFilterFreq + (this.bgmPhase - 1) * 200;
      filter.frequency.setValueAtTime(lCut * 1.15, time);
      filter.frequency.exponentialRampToValueAtTime(Math.max(260, lCut * 0.55), time + dur);

      const peak = (0.056 + (this.bgmPhase - 1) * 0.01) * bgmVol;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peak, time + 0.016);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmBus);
      osc.start(time);
      osc.stop(time + dur + 0.03);

      // Phase 3 haunting fifth/octave organ layer (filtered softly)
      if (this.bgmPhase >= 3 && step % 2 === 0) {
        const hi = ctx.createOscillator();
        const hiFilter = ctx.createBiquadFilter();
        const hiGain = ctx.createGain();
        hi.type = 'triangle';
        hi.frequency.setValueAtTime(noteFreq * 2, time);
        hiFilter.type = 'lowpass';
        hiFilter.frequency.setValueAtTime(1600, time);
        hiGain.gain.setValueAtTime(0.0001, time);
        hiGain.gain.linearRampToValueAtTime(0.026 * bgmVol, time + 0.018);
        hiGain.gain.exponentialRampToValueAtTime(0.0001, time + dur * 0.85);
        hi.connect(hiFilter);
        hiFilter.connect(hiGain);
        hiGain.connect(this.bgmBus);
        hi.start(time);
        hi.stop(time + dur * 0.9);
      }
    }

    // 4. Deep war-drum kick
    if (step % 4 === 0 || (this.bgmPhase >= 2 && step === 14)) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const isAccent = step === 0 || step === 8;
      osc.frequency.setValueAtTime(isAccent ? 112 : 96, time);
      osc.frequency.exponentialRampToValueAtTime(36, time + 0.095);
      const peak = (isAccent ? 0.165 : 0.125) * bgmVol;
      gain.gain.setValueAtTime(peak, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);
      osc.connect(gain);
      gain.connect(this.bgmBus);
      osc.start(time);
      osc.stop(time + 0.14);
    }

    // 5. Muffled anvil/war snare (dark bandpass noise + deep tom body)
    const isSnare =
      track.snareSteps.includes(step) || (this.bgmPhase >= 3 && step === 15);
    if (isSnare) {
      this.playBgmNoiseHit(time, 0.1, 0.064 * bgmVol, 'bandpass', 1250);
      const body = ctx.createOscillator();
      const bGain = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(165, time);
      body.frequency.exponentialRampToValueAtTime(76, time + 0.075);
      bGain.gain.setValueAtTime(0.052 * bgmVol, time);
      bGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.085);
      body.connect(bGain);
      bGain.connect(this.bgmBus);
      body.start(time);
      body.stop(time + 0.095);
    }

    // 6. Subtle metallic tick percussion
    const playHat =
      track.hatDensity === 'intense'
        ? this.bgmPhase >= 2 || step % 2 === 1
        : track.hatDensity === 'driving'
        ? step % 2 === 1 || (this.bgmPhase >= 3 && step % 4 === 2)
        : step % 4 === 2 || (this.bgmPhase >= 2 && step % 2 === 1);
    if (playHat) {
      const accentHat = step % 4 === 2;
      this.playBgmNoiseHit(
        time,
        accentHat ? 0.045 : 0.024,
        (accentHat ? 0.024 : 0.014) * bgmVol,
        'bandpass',
        4600
      );
    }
  }

  /** General filtered tone (avoids raw blippy oscillators) */
  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    dryOnly = false,
    filterFreq = 0,
    attack = 0.006
  ): void {
    const ctx = this.ensureContext();
    const vol = volume * this.getSfxGain();
    if (!ctx || vol <= 0.001) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, freqStart), now);
    if (Math.abs(freqEnd - freqStart) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + Math.max(0.002, attack));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const dest = dryOnly && this.masterComp ? this.masterComp : this.sfxBus ?? ctx.destination;
    if (filterFreq > 0) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Static-pitch metallic/glass bell partial (zero cartoon pitch bends) */
  private metalPartial(
    freq: number,
    duration: number,
    volume: number,
    delay = 0,
    type: OscillatorType = 'sine'
  ): void {
    this.tone(freq, freq, duration, type, volume, delay, false, type === 'sine' ? 0 : 3400, 0.003);
  }

  private noise(
    duration: number,
    volume: number,
    filterFreq = 1200,
    delay = 0,
    filterType: BiquadFilterType = 'lowpass',
    filterEndFreq = 0
  ): void {
    const ctx = this.ensureContext();
    const vol = volume * this.getSfxGain();
    if (!ctx || !this.noiseBuffer || vol <= 0.001) return;

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const maxOffset = Math.max(0.01, this.noiseBuffer.duration - Math.min(duration, 0.9) - 0.02);
    const offset = Math.random() * maxOffset;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    if (filterEndFreq > 0) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, filterEndFreq), now + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus ?? ctx.destination);
    src.start(now, offset, Math.min(duration, this.noiseBuffer.duration - offset));
  }

  private comboMult(combo: number): number {
    const idx = Math.min(COMBO_SEMITONES.length - 1, Math.max(0, combo - 1));
    return Math.pow(2, COMBO_SEMITONES[idx] / 12);
  }

  /** Crisp steel/shard flick instead of a pew-pew drop */
  playBasicAttack(): void {
    const now = performance.now();
    if (now - this.lastShotTime < 55) return;
    this.lastShotTime = now;
    this.noise(0.048, 0.095, 2400, 0, 'bandpass', 950);
    this.tone(195, 86, 0.048, 'triangle', 0.075, 0, true, 520, 0.002);
  }

  /** Muffled dark ember/magic release */
  playEnemyFire(): void {
    const now = performance.now();
    if (now - this.lastEnemyFireTime < 75) return;
    this.lastEnemyFireTime = now;
    this.noise(0.068, 0.055, 820, 0, 'lowpass', 320);
    this.tone(138, 72, 0.07, 'sawtooth', 0.042, 0, true, 380, 0.004);
  }

  /** Muted stone/armor thud */
  playBulletImpact(): void {
    this.noise(0.048, 0.08, 640, 0, 'lowpass');
    this.tone(128, 52, 0.052, 'sine', 0.075, 0, true, 0, 0.002);
  }

  /** Heavy blade-mirror steel clang with fixed inharmonic bell partials (no cartoon upward blip) */
  playReflectSuccess(combo = 1): void {
    const m = Math.min(1.42, this.comboMult(combo));
    const root = 392 * m; // G4 grounded steel ring
    // Physical impact punch + metallic transient scrape
    this.tone(138, 46, 0.14, 'triangle', 0.24, 0, true, 420, 0.002);
    this.noise(0.065, 0.18, 3400, 0, 'highpass', 1900);
    this.noise(0.045, 0.13, 1800, 0, 'bandpass');
    // Fixed-pitch inharmonic blade/mirror resonance
    this.metalPartial(root, 0.26, 0.18, 0, 'triangle');
    this.metalPartial(root * 1.498, 0.22, 0.12, 0.005, 'sine');
    this.metalPartial(root * 2.756, 0.16, 0.085, 0.003, 'sine');
  }

  /** Monumental perfect parry: cathedral steel bell + deep bass slam + shattering glass shimmer */
  playJustReflectSuccess(combo = 1): void {
    const m = Math.min(1.45, this.comboMult(combo));
    const root = 440 * m;
    // Heavy sub impact + razor steel transient
    this.tone(116, 36, 0.24, 'triangle', 0.3, 0, true, 360, 0.002);
    this.noise(0.11, 0.24, 4200, 0, 'highpass', 2200);
    this.noise(0.08, 0.17, 2100, 0.004, 'bandpass');
    // Resonant dark cathedral bell chord (static pitches)
    this.metalPartial(root, 0.44, 0.22, 0, 'triangle');
    this.metalPartial(root * 1.5, 0.38, 0.16, 0.008, 'sine');
    this.metalPartial(root * 2.0, 0.34, 0.13, 0.012, 'sine');
    this.metalPartial(root * 2.756, 0.28, 0.1, 0.004, 'sine');
    this.metalPartial(root * 4.07, 0.18, 0.055, 0.01, 'sine');
  }

  /** Dull muffled guard whiff */
  playReflectFail(): void {
    this.noise(0.085, 0.095, 620, 0, 'lowpass', 240);
    this.tone(112, 60, 0.085, 'triangle', 0.08, 0, true, 300);
  }

  /** Faint subtle blade-ready sheen (replaces chirpy double-blip) */
  playReflectReady(): void {
    this.noise(0.055, 0.065, 3100, 0, 'bandpass', 4200);
    this.metalPartial(1175, 0.11, 0.038, 0, 'sine');
  }

  /** Dark cloak/wind rush */
  playDash(): void {
    this.noise(0.15, 0.19, 1550, 0, 'bandpass', 520);
    this.tone(132, 54, 0.1, 'sine', 0.11, 0, true, 0, 0.008);
  }

  /** Ghostly phase-slip wind + subtle dark bell tick */
  playJustEvade(): void {
    this.noise(0.13, 0.16, 2600, 0, 'bandpass', 900);
    this.metalPartial(587, 0.22, 0.11, 0, 'sine');
    this.metalPartial(880, 0.19, 0.075, 0.015, 'sine');
  }

  /** Abyssal war-horn / void burst */
  playUltimateRelease(): void {
    this.tone(108, 34, 0.48, 'triangle', 0.3, 0, true, 340, 0.004);
    this.tone(82.4, 82.4, 0.56, 'sawtooth', 0.19, 0, false, 680, 0.04);
    this.tone(123.5, 123.5, 0.56, 'sawtooth', 0.15, 0.02, false, 840, 0.05);
    this.metalPartial(330, 0.62, 0.15, 0.03, 'triangle');
    this.metalPartial(494, 0.55, 0.11, 0.05, 'sine');
    this.noise(0.46, 0.28, 1350, 0, 'bandpass', 420);
    this.noise(0.28, 0.18, 3200, 0.02, 'highpass');
  }

  /** Heavy armor/flesh impact */
  playPlayerHit(): void {
    this.tone(128, 38, 0.26, 'sawtooth', 0.26, 0, false, 480, 0.002);
    this.tone(84, 32, 0.24, 'triangle', 0.26, 0, true, 260, 0.002);
    this.noise(0.2, 0.26, 860, 0, 'lowpass', 240);
    this.noise(0.08, 0.15, 1900, 0, 'bandpass');
  }

  /** Muffled deep heartbeat pulse */
  playLowHpWarning(): void {
    this.tone(72, 34, 0.13, 'sine', 0.24, 0.06, true, 0, 0.01);
    this.tone(62, 30, 0.16, 'sine', 0.2, 0.24, true, 0, 0.01);
  }

  /** Grounded meaty armor strike (no bouncy triangle pew) */
  playBossHit(heavy = false, crit = false): void {
    if (heavy) {
      this.tone(152, 46, 0.16, 'sawtooth', 0.22, 0, false, 620, 0.002);
      this.tone(96, 36, 0.14, 'triangle', 0.22, 0, true, 280, 0.002);
      this.noise(0.11, 0.19, 1350, 0, 'lowpass', 420);
      if (crit) {
        this.noise(0.075, 0.14, 3600, 0, 'highpass');
        this.metalPartial(740, 0.22, 0.12, 0, 'triangle');
        this.metalPartial(1109, 0.18, 0.08, 0.008, 'sine');
      }
    } else if (crit) {
      this.noise(0.055, 0.12, 2400, 0, 'bandpass');
      this.tone(168, 70, 0.07, 'triangle', 0.13, 0, true, 460, 0.002);
      this.metalPartial(988, 0.14, 0.085, 0, 'sine');
    } else {
      this.noise(0.048, 0.095, 1100, 0, 'lowpass');
      this.tone(148, 62, 0.06, 'triangle', 0.11, 0, true, 420, 0.002);
    }
  }

  /** Heavy guard-break anvil shatter & dissonant bell toll */
  playBossStagger(): void {
    this.tone(110, 36, 0.42, 'sawtooth', 0.24, 0, false, 520, 0.003);
    this.noise(0.32, 0.24, 1550, 0, 'lowpass', 360);
    this.noise(0.16, 0.16, 3600, 0, 'highpass');
    // Tense dark dissonant toll
    this.metalPartial(220, 0.56, 0.16, 0, 'triangle');
    this.metalPartial(262, 0.5, 0.11, 0.02, 'sine');
    this.metalPartial(311, 0.48, 0.1, 0.04, 'sine');
  }

  /** Ominous war-horn & distant cathedral bell swell */
  playPhaseTransition(): void {
    this.tone(73.4, 73.4, 0.68, 'sawtooth', 0.22, 0, false, 480, 0.09);
    this.tone(110, 110, 0.65, 'sawtooth', 0.16, 0.04, false, 640, 0.11);
    this.metalPartial(293.7, 0.78, 0.14, 0.02, 'triangle');
    this.metalPartial(440, 0.68, 0.09, 0.06, 'sine');
    this.noise(0.52, 0.24, 1100, 0, 'lowpass', 280);
  }

  /** Cataclysmic boss fall + solemn dark minor bell resolution */
  playBossDeath(): void {
    this.tone(112, 30, 0.85, 'sawtooth', 0.28, 0, false, 540, 0.006);
    this.tone(165, 42, 0.72, 'triangle', 0.22, 0.06, false, 480, 0.008);
    this.noise(0.78, 0.3, 1250, 0, 'lowpass', 240);
    // Solemn dark D-minor cathedral toll
    this.metalPartial(293.7, 1.15, 0.16, 0.42, 'triangle');
    this.metalPartial(349.2, 1.05, 0.12, 0.5, 'sine');
    this.metalPartial(440, 1.15, 0.13, 0.58, 'sine');
  }

  /** Eerie obsidian mirror shimmer (fixed crystalline chord) */
  playMirrorTransition(): void {
    this.noise(0.16, 0.14, 3800, 0, 'highpass', 1800);
    this.metalPartial(622.3, 0.24, 0.09, 0, 'sine');
    this.metalPartial(932.3, 0.22, 0.075, 0.02, 'sine');
    this.metalPartial(1244.5, 0.18, 0.06, 0.035, 'triangle');
  }

  /** Signature SFX: Mirror King opening a dark dimensional reflection portal */
  playMirrorPortal(): void {
    this.tone(98, 72, 0.42, 'sawtooth', 0.16, 0, false, 420, 0.04);
    this.noise(0.24, 0.15, 3200, 0.01, 'bandpass', 1200);
    // Eerie static glass-hall fifth/diminished resonance
    this.metalPartial(329.6, 0.48, 0.11, 0, 'triangle');
    this.metalPartial(493.9, 0.44, 0.095, 0.03, 'sine');
    this.metalPartial(622.3, 0.4, 0.075, 0.06, 'sine');
    this.metalPartial(987.8, 0.3, 0.055, 0.09, 'sine');
  }

  /** Signature SFX: Mirror shattering cascade */
  playMirrorShatter(): void {
    this.tone(124, 38, 0.44, 'sawtooth', 0.24, 0, false, 520, 0.002);
    this.noise(0.32, 0.24, 4800, 0, 'highpass', 1800);
    this.noise(0.26, 0.16, 1900, 0.05, 'bandpass');
    const shards = [2489, 2093, 2794, 1661, 2217, 1865];
    for (let i = 0; i < shards.length; i++) {
      this.metalPartial(shards[i], 0.18 + (i % 3) * 0.06, 0.085 - i * 0.009, i * 0.032, 'triangle');
    }
  }

  /** Signature SFX: Deep gravitational abyss swallowing Abyssal Watcher */
  playBlackHoleSwallow(): void {
    this.tone(96, 26, 0.96, 'sawtooth', 0.26, 0, false, 380, 0.02);
    this.tone(144, 36, 0.9, 'triangle', 0.22, 0.04, false, 320, 0.03);
    this.noise(0.84, 0.26, 620, 0.02, 'lowpass', 180);
    this.noise(0.45, 0.16, 1500, 0.36, 'bandpass', 420);
  }

  /** Signature SFX: Cold crystalline frost chime for Frost Witch Snowflake Blossom */
  playSnowflakeBloom(): void {
    this.noise(0.18, 0.13, 4600, 0, 'highpass', 2400);
    this.tone(246, 185, 0.16, 'triangle', 0.09, 0, false, 680, 0.006);
    const notes = [1108.7, 1480, 1760, 2217.5];
    for (let i = 0; i < notes.length; i++) {
      this.metalPartial(notes[i], 0.34, 0.085 - i * 0.01, i * 0.026, 'sine');
    }
  }

  /** Signature SFX: Heavy volcanic basalt pillar erupting from the arena floor */
  playPillarErupt(): void {
    this.tone(94, 30, 0.36, 'sawtooth', 0.26, 0, false, 380, 0.003);
    this.tone(62, 24, 0.4, 'triangle', 0.28, 0, true, 220, 0.003);
    this.noise(0.32, 0.26, 860, 0, 'lowpass', 220);
    this.noise(0.18, 0.15, 1900, 0.02, 'bandpass', 640);
  }

  playIcePillarLand(): void {
    this.tone(138, 38, 0.16, 'sawtooth', 0.21, 0, false, 480, 0.002);
    this.noise(0.13, 0.2, 2200, 0, 'bandpass', 720);
    this.metalPartial(1175, 0.18, 0.085, 0.006, 'sine');
  }

  playIcePillarShatter(): void {
    this.tone(168, 48, 0.22, 'sawtooth', 0.22, 0, false, 520, 0.002);
    this.noise(0.22, 0.24, 3800, 0, 'highpass', 1500);
    this.metalPartial(1480, 0.22, 0.085, 0, 'triangle');
    this.metalPartial(1975, 0.18, 0.065, 0.022, 'sine');
  }

  /** Subtle dark iron/stone UI tick (zero "뾱") */
  playUiClick(): void {
    this.noise(0.024, 0.07, 1700, 0, 'bandpass');
    this.tone(210, 140, 0.028, 'triangle', 0.05, 0, true, 520, 0.001);
  }
}

export const soundEngine = new SoundEngine();
