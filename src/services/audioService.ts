import { TravelMode } from '../types';

class AudioService {
  private ambientEl: HTMLAudioElement;
  private volume = 0.4;
  private isMuted = false;
  private ctx: AudioContext | null = null;
  private customUrl = '';
  private activeAmbientMode: string | null = null;

  private ambientGain: GainNode | null = null;
  private ambientNodes: Array<{ stop?: () => void; disconnect: () => void }> = [];
  private trainClackTimer: number | null = null;
  private cueTimers: number[] = [];

  constructor() {
    this.ambientEl = new Audio();
    this.ambientEl.loop = true;
  }

  private async ensureContext(): Promise<AudioContext | null> {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // Autoplay policy can suspend audio outside direct user gestures.
      }
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.1848) * 0.16));
    }
    return buffer;
  }

  private playTone(
    ctx: AudioContext,
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType = 'sine',
    peakGain = 0.08,
    endFreq?: number
  ) {
    const t0 = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
    }

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peakGain * Math.max(0.1, this.volume), t0 + Math.min(0.04, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  private clearCueTimers() {
    this.cueTimers.forEach((id) => window.clearTimeout(id));
    this.cueTimers = [];
  }

  private stopProceduralAmbient() {
    if (this.trainClackTimer !== null) {
      window.clearInterval(this.trainClackTimer);
      this.trainClackTimer = null;
    }
    this.ambientNodes.forEach((node) => {
      try {
        node.stop?.();
      } catch {
        // Ignore already-stopped nodes.
      }
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors.
      }
    });
    this.ambientNodes = [];
    if (this.ambientGain) {
      try {
        this.ambientGain.disconnect();
      } catch {
        // Ignore.
      }
      this.ambientGain = null;
    }
  }

  async unlock() {
    await this.ensureContext();
  }

  async playDepartureCue(mode: TravelMode) {
    if (this.isMuted) return;
    const ctx = await this.ensureContext();
    if (!ctx) return;

    this.clearCueTimers();
    const noiseBuf = this.createNoiseBuffer(ctx, 3.2);
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;

    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const now = ctx.currentTime;

    if (mode === 'flight') {
      // Cabin seatbelt double chime (C5 -> G5)
      this.playTone(ctx, 523.25, 0.02, 0.38, 'sine', 0.08);
      this.playTone(ctx, 783.99, 0.24, 0.55, 'sine', 0.09);

      // Jet turbine spool up & liftoff sweep
      filter.type = 'bandpass';
      filter.Q.value = 1.6;
      filter.frequency.setValueAtTime(140, now);
      filter.frequency.exponentialRampToValueAtTime(620, now + 2.8);
      filter.frequency.exponentialRampToValueAtTime(360, now + 4.4);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11 * Math.max(0.15, this.volume), now + 1.8);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 4.5);

      this.playTone(ctx, 75, 0.3, 3.6, 'sawtooth', 0.025, 165);
    } else if (mode === 'train') {
      // Station chime (E5 -> C5) + warm two-tone locomotive horn
      this.playTone(ctx, 659.25, 0.02, 0.35, 'triangle', 0.075);
      this.playTone(ctx, 523.25, 0.25, 0.5, 'triangle', 0.08);

      this.playTone(ctx, 220, 0.55, 0.9, 'sawtooth', 0.04);
      this.playTone(ctx, 277.18, 0.55, 0.9, 'sawtooth', 0.032);

      // Accelerating track cadence
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.linearRampToValueAtTime(420, now + 3.5);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.065 * Math.max(0.15, this.volume), now + 1.2);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 4.3);

      [0.9, 1.55, 2.05, 2.48, 2.84, 3.16].forEach((offset) => {
        const id = window.setTimeout(() => {
          if (this.ctx && !this.isMuted) {
            this.playTone(this.ctx, 92, 0, 0.07, 'triangle', 0.055, 52);
          }
        }, offset * 1000);
        this.cueTimers.push(id);
      });
    } else {
      // Bus boarding beep + pneumatic door hiss + diesel pull-out
      this.playTone(ctx, 587.33, 0.02, 0.16, 'sine', 0.065);
      this.playTone(ctx, 880, 0.16, 0.26, 'sine', 0.065);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(160, now);
      filter.frequency.exponentialRampToValueAtTime(340, now + 2.0);
      filter.frequency.exponentialRampToValueAtTime(210, now + 4.0);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.085 * Math.max(0.15, this.volume), now + 1.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 4.2);

      this.playTone(ctx, 58, 0.35, 2.6, 'sawtooth', 0.028, 108);
    }

    noiseSrc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noiseSrc.start(now);
    noiseSrc.stop(now + 4.6);
  }

  async playArrivalCue(mode: TravelMode) {
    if (this.isMuted) return;
    const ctx = await this.ensureContext();
    if (!ctx) return;

    this.clearCueTimers();
    const noiseBuf = this.createNoiseBuffer(ctx, 2.5);
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;

    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const now = ctx.currentTime;

    if (mode === 'flight') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(130, now + 3.4);
      gain.gain.setValueAtTime(0.08 * Math.max(0.15, this.volume), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 3.6);

      // Gentle landing chimes upon touchdown
      this.playTone(ctx, 523.25, 2.1, 0.32, 'sine', 0.08);
      this.playTone(ctx, 659.25, 2.35, 0.32, 'sine', 0.08);
      this.playTone(ctx, 783.99, 2.6, 0.65, 'sine', 0.09);
    } else if (mode === 'train') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.exponentialRampToValueAtTime(240, now + 2.8);
      gain.gain.setValueAtTime(0.055 * Math.max(0.15, this.volume), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 3.2);

      this.playTone(ctx, 659.25, 2.2, 0.35, 'triangle', 0.075);
      this.playTone(ctx, 783.99, 2.5, 0.6, 'triangle', 0.085);
    } else {
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(800, now);
      gain.gain.setValueAtTime(0.045 * Math.max(0.15, this.volume), now + 1.2);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.5);

      this.playTone(ctx, 587.33, 2.3, 0.3, 'sine', 0.07);
      this.playTone(ctx, 783.99, 2.55, 0.55, 'sine', 0.08);
    }

    noiseSrc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noiseSrc.start(now);
    noiseSrc.stop(now + 3.7);
  }

  async playAmbient(mode: string) {
    this.activeAmbientMode = mode;
    if (this.isMuted) return;

    if (mode === 'custom' && this.customUrl) {
      this.stopProceduralAmbient();
      if (this.ambientEl.src !== this.customUrl) {
        this.ambientEl.src = this.customUrl;
      }
      this.ambientEl.volume = this.volume;
      if (this.ambientEl.paused) {
        this.ambientEl.play().catch(() => undefined);
      }
      return;
    }

    this.ambientEl.pause();
    this.stopProceduralAmbient();

    const ctx = await this.ensureContext();
    if (!ctx || this.isMuted) return;

    const buffer = this.createNoiseBuffer(ctx, 3);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    this.ambientGain = gain;

    if (mode === 'rain') {
      filter.type = 'bandpass';
      filter.frequency.value = 1150;
      filter.Q.value = 0.55;
      gain.gain.value = 0.075 * this.volume;
    } else if (mode === 'cafe') {
      filter.type = 'bandpass';
      filter.frequency.value = 540;
      filter.Q.value = 0.85;
      gain.gain.value = 0.055 * this.volume;
    } else if (mode === 'train') {
      filter.type = 'lowpass';
      filter.frequency.value = 280;
      gain.gain.value = 0.065 * this.volume;

      this.trainClackTimer = window.setInterval(() => {
        if (!this.ctx || this.isMuted || this.activeAmbientMode !== 'train') return;
        this.playTone(this.ctx, 88, 0, 0.06, 'triangle', 0.03, 54);
      }, 880);
    } else if (mode === 'bus') {
      filter.type = 'lowpass';
      filter.frequency.value = 210;
      gain.gain.value = 0.07 * this.volume;

      const hum = ctx.createOscillator();
      hum.type = 'sine';
      hum.frequency.value = 62;
      const humGain = ctx.createGain();
      humGain.gain.value = 0.015 * this.volume;
      hum.connect(humGain);
      humGain.connect(ctx.destination);
      hum.start();
      this.ambientNodes.push(hum, humGain);
    } else {
      // Smooth pressurized flight cabin hum
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      gain.gain.value = 0.07 * this.volume;
    }

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
    this.ambientNodes.push(source, filter);
  }

  setVolume(v: number) {
    const normalized = Math.max(0, Math.min(1, v));
    this.volume = normalized;
    this.ambientEl.volume = normalized;
    if (this.ambientGain && this.ctx) {
      const base = this.activeAmbientMode === 'rain' ? 0.075 : 0.065;
      this.ambientGain.gain.setTargetAtTime(base * normalized, this.ctx.currentTime, 0.08);
    }
  }

  toggle() {
    this.isMuted = !this.isMuted;
    if (this.isMuted) {
      this.stopAll();
    } else if (this.activeAmbientMode) {
      this.playAmbient(this.activeAmbientMode);
    }
    return !this.isMuted;
  }

  setAmbient(type: string, customUrl?: string) {
    if (customUrl !== undefined) {
      this.customUrl = customUrl.trim();
    }
    this.playAmbient(type);
  }

  stopAll() {
    this.clearCueTimers();
    this.ambientEl.pause();
    this.stopProceduralAmbient();
  }
}

export const audioService = new AudioService();
