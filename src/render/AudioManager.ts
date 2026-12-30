import type { BattleEvent } from '../core/battle/GeneralSystem';

/**
 * Procedural Web Audio API synthesizer for papercraft battle SFX.
 * Zero external audio files required.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private volume = 0.7;
  private muted = false;

  // Ambient wind bed + sparse pentatonic guqin / distant drum pulse
  private ambientMode: 'campaign' | 'battle' | 'none' = 'none';
  private ambientPaused = false;
  private windSource: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;
  private ambientTimer: number | null = null;
  private ambientBeat = 0;

  // Per-event throttle timestamps (ms) to keep mass combat crisp and unclipped
  private lastPlayed = new Map<string, number>();

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate 1.0s reusable white noise buffer
    const len = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    this.startAmbientLoop();
    this.syncAmbientGain();
  }

  setAmbientMode(mode: 'campaign' | 'battle' | 'none'): void {
    this.ambientMode = mode;
    this.syncAmbientGain();
  }

  setAmbientPaused(paused: boolean): void {
    this.ambientPaused = paused;
    this.syncAmbientGain();
  }

  private startAmbientLoop(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.windSource) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    filter.Q.value = 0.9;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.0001;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();

    this.windSource = src;
    this.windGain = gain;

    const notes = [293.66, 329.63, 392.0, 440.0, 493.88, 587.33];
    this.ambientTimer = window.setInterval(() => {
      if (!this.ctx || !this.masterGain || this.muted || this.ambientPaused || this.ctx.state !== 'running') {
        return;
      }
      this.ambientBeat++;
      if (this.ambientMode === 'campaign') {
        if (Math.random() < 0.7) {
          this.playGuqinPluck(notes[Math.floor(Math.random() * notes.length)]);
        }
      } else if (this.ambientMode === 'battle' && this.ambientBeat % 2 === 0) {
        this.playDistantDrum();
      }
    }, 3800);
  }

  private syncAmbientGain(): void {
    if (!this.ctx || !this.windGain) return;
    const target =
      this.ambientPaused || this.ambientMode === 'none'
        ? 0.0001
        : this.ambientMode === 'campaign'
          ? 0.022
          : 0.032;
    this.windGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.35);
  }

  private playGuqinPluck(freq: number): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.996, t + 1.4);

    const overtone = this.ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.045, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.45);

    osc.connect(gain);
    overtone.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    overtone.start(t);
    osc.stop(t + 1.5);
    overtone.stop(t + 1.5);
  }

  private playDistantDrum(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(82, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.42);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.08, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  private canPlay(key: string, minGapMs: number): boolean {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return false;
    const now = performance.now();
    const prev = this.lastPlayed.get(key) ?? 0;
    if (now - prev < minGapMs) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  playPaperFold(): void {
    if (!this.canPlay('paper', 90) || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, t);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.18, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t, Math.random() * 0.5, 0.13);
  }

  playWarDrum(): void {
    if (!this.canPlay('drum', 180) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.25);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.55, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.36);
  }

  playArrowVolley(): void {
    if (!this.canPlay('arrow', 380) || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2500, t);
    filter.frequency.exponentialRampToValueAtTime(800, t + 0.4);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t, Math.random() * 0.4, 0.44);
  }

  playShieldBlock(): void {
    if (!this.canPlay('shield', 160) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.08);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  playHorn(): void {
    if (!this.canPlay('horn', 1200) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(220, t);
    osc2.frequency.setValueAtTime(330, t);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, t);
    filter.frequency.linearRampToValueAtTime(1600, t + 0.25);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.16, t + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.78);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.8);
    osc2.stop(t + 0.8);
  }

  playDuelClash(): void {
    if (!this.canPlay('clash', 250) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.14);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.18);
    this.playPaperFold();
  }

  handleBattleEvent(ev: BattleEvent): void {
    switch (ev.type) {
      case 'war_drum':
      case 'skill_cast':
        this.playWarDrum();
        break;
      case 'paper_fold':
        this.playPaperFold();
        break;
      case 'arrow_volley':
        this.playArrowVolley();
        break;
      case 'shield_block':
        this.playShieldBlock();
        break;
      case 'duel_start':
      case 'rout':
        this.playHorn();
        break;
      case 'duel_clash':
        this.playDuelClash();
        break;
      case 'fire_ignite':
        this.playArrowVolley();
        this.playWarDrum();
        break;
    }
  }

  dispose(): void {
    if (this.ambientTimer !== null) {
      window.clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
    if (this.windSource) {
      try {
        this.windSource.stop();
      } catch {
        // Ignore already-stopped source
      }
      this.windSource.disconnect();
      this.windSource = null;
    }
    this.windGain = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
    }
  }
}
