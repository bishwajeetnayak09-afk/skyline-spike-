export type SoundEventType =
  | 'bump'
  | 'spike'
  | 'first_impact_charge'
  | 'first_impact_hit'
  | 'whistle'
  | 'net'
  | 'slide'
  | 'jump'
  | 'score'
  | 'victory'
  | 'click';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private adMuted = false;
  private hiddenMuted = false;
  private volume = 0.7;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
      this.applyGain();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private applyGain() {
    if (!this.masterGain || !this.ctx) return;
    const active = !this.muted && !this.adMuted && !this.hiddenMuted;
    this.masterGain.gain.setValueAtTime(active ? this.volume : 0, this.ctx.currentTime);
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    this.applyGain();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    this.applyGain();
  }

  public setAdMuted(active: boolean) {
    this.adMuted = active;
    this.applyGain();
  }

  public setHiddenMuted(hidden: boolean) {
    this.hiddenMuted = hidden;
    this.applyGain();
  }

  public unlock() {
    this.ensureContext();
  }

  public play(type: SoundEventType, intensity = 1) {
    if (this.muted || this.adMuted || this.hiddenMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const pitchJitter = 0.92 + Math.random() * 0.16;

    switch (type) {
      case 'bump': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(190 * pitchJitter, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);
        gain.gain.setValueAtTime(0.45 * intensity, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(gain).connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.11);
        break;
      }

      case 'spike': {
        // Crisp palm slap + low thump
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(280 * pitchJitter, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.14);
        gain.gain.setValueAtTime(0.55 * intensity, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.connect(gain).connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.16);
        this.playNoiseBurst(0.07, 1600, 0.45 * intensity);
        break;
      }

      case 'first_impact_charge': {
        // Rising anime power-up shimmer
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.55);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.linearRampToValueAtTime(0.35, now + 0.35);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
        osc.connect(gain).connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.63);
        break;
      }

      case 'first_impact_hit': {
        // Sub-bass boom + sonic crack
        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(160, now);
        sub.frequency.exponentialRampToValueAtTime(36, now + 0.38);
        subGain.gain.setValueAtTime(0.85, now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        sub.connect(subGain).connect(this.masterGain);
        sub.start(now);
        sub.stop(now + 0.42);
        this.playNoiseBurst(0.18, 2200, 0.7);
        break;
      }

      case 'whistle': {
        const osc = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc2.type = 'sine';
        osc.frequency.setValueAtTime(2780, now);
        osc2.frequency.setValueAtTime(2845, now);
        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(0.22 * intensity, now + 0.03);
        gain.gain.setValueAtTime(0.22 * intensity, now + 0.18);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(gain);
        osc2.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc2.start(now);
        osc.stop(now + 0.3);
        osc2.stop(now + 0.3);
        break;
      }

      case 'net': {
        this.playNoiseBurst(0.12, 650, 0.35 * intensity);
        break;
      }

      case 'slide': {
        // Quick sneaker floor squeak
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1150 * pitchJitter, now);
        osc.frequency.exponentialRampToValueAtTime(620, now + 0.11);
        gain.gain.setValueAtTime(0.16 * intensity, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain).connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.13);
        break;
      }

      case 'jump': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(160 * pitchJitter, now);
        osc.frequency.exponentialRampToValueAtTime(340, now + 0.1);
        gain.gain.setValueAtTime(0.18 * intensity, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.connect(gain).connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.12);
        break;
      }

      case 'score': {
        const notes = [523.25, 659.25];
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + idx * 0.08);
          gain.gain.setValueAtTime(0.24, now + idx * 0.08);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.22);
          osc.connect(gain).connect(this.masterGain!);
          osc.start(now + idx * 0.08);
          osc.stop(now + idx * 0.08 + 0.24);
        });
        break;
      }

      case 'victory': {
        const chord = [523.25, 659.25, 783.99, 1046.5];
        chord.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          const t0 = now + idx * 0.09;
          osc.frequency.setValueAtTime(freq, t0);
          gain.gain.setValueAtTime(0.26, t0);
          gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
          osc.connect(gain).connect(this.masterGain!);
          osc.start(t0);
          osc.stop(t0 + 0.46);
        });
        break;
      }

      case 'click': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(720, now);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        osc.connect(gain).connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.05);
        break;
      }
    }
  }

  private playNoiseBurst(duration: number, cutoffHz: number, level: number) {
    if (!this.ctx || !this.masterGain) return;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoffHz;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start();
  }
}

export const soundEngine = new SoundEngine();
