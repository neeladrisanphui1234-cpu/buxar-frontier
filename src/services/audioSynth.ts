import { SurfaceType, WeaponId } from '../types/game';

export type MusicMood = 'calm' | 'tension' | 'combat' | 'victory';

export interface SubtitlePayload {
  speaker: string;
  text: string;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxCompressor: DynamicsCompressorNode | null = null;
  private shaper: WaveShaperNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private volume = 0.85;
  private rainNode: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private ambienceTimer: number | null = null;
  private musicTimer: number | null = null;
  private musicMood: MusicMood = 'calm';
  private musicStep = 0;
  private onSubtitle: ((sub: SubtitlePayload | null) => void) | null = null;
  private subtitleTimeout: number | null = null;

  public setSubtitleHandler(cb: (sub: SubtitlePayload | null) => void): void {
    this.onSubtitle = cb;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.06);
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : this.volume, this.ctx.currentTime, 0.1);
    }
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(mute ? 0 : 0.032, this.ctx.currentTime, 0.15);
    }
    if (mute && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return null;
        this.ctx = new AudioCtor();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;

        // Compressor + gentle warm saturation so stacked gunshots & explosions punch cleanly without clipping
        this.sfxCompressor = this.ctx.createDynamicsCompressor();
        this.sfxCompressor.threshold.value = -14;
        this.sfxCompressor.knee.value = 18;
        this.sfxCompressor.ratio.value = 6;
        this.sfxCompressor.attack.value = 0.003;
        this.sfxCompressor.release.value = 0.16;

        this.shaper = this.ctx.createWaveShaper();
        const curve = new Float32Array(1024);
        for (let i = 0; i < 1024; i++) {
          const x = (i * 2) / 1024 - 1;
          curve[i] = Math.tanh(x * 1.8);
        }
        this.shaper.curve = curve;

        this.shaper.connect(this.sfxCompressor);
        this.sfxCompressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        // Pre-bake 2-second white/pink noise buffer for instant zero-GC gunshot transients
        const len = this.ctx.sampleRate * 2;
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const ch = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
          ch[i] = Math.random() * 2 - 1;
        }
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private outNode(): AudioNode | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    return this.shaper ?? this.masterGain ?? ctx.destination;
  }

  private playNoiseBurst(
    dur: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    gainPeak: number,
    delay = 0
  ): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    const out = this.outNode();
    if (!ctx || !out || !this.noiseBuffer) return;
    try {
      const t = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.setValueAtTime(q, t);
      filter.frequency.setValueAtTime(freqStart, t);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + dur);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(gainPeak, t + Math.min(0.008, dur * 0.2));
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      src.connect(filter);
      filter.connect(g);
      g.connect(out);
      src.start(t, Math.random() * 0.8, dur + 0.02);
    } catch {
      // ignore
    }
  }

  private playPitchPunch(
    fStart: number,
    fEnd: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0
  ): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    const out = this.outNode();
    if (!ctx || !out) return;
    try {
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(fStart, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(22, fEnd), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + dur + 0.01);
    } catch {
      // ignore
    }
  }

  public startAmbientRain(): void {
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out) return;

    if (!this.rainNode && this.noiseBuffer) {
      try {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 980;
        filter.Q.value = 0.55;

        const gain = ctx.createGain();
        gain.gain.value = this.muted ? 0 : 0.026;

        src.connect(filter);
        filter.connect(gain);
        gain.connect(out);
        src.start();

        this.rainNode = src;
        this.rainGain = gain;
      } catch {
        // ignore locked audio context
      }
    }

    if (this.ambienceTimer === null && typeof window !== 'undefined') {
      this.ambienceTimer = window.setInterval(() => {
        if (this.muted) return;
        const r = Math.random();
        if (r < 0.35) {
          this.playTone(3450 + Math.random() * 550, 0.04, 'sine', 0.01);
          setTimeout(() => this.playTone(3700, 0.04, 'sine', 0.01), 70);
        } else if (r < 0.58) {
          this.playTone(1850 + Math.random() * 500, 0.07, 'triangle', 0.014);
          setTimeout(() => this.playTone(2350, 0.08, 'triangle', 0.012), 95);
        } else if (r < 0.68) {
          this.playPitchPunch(280, 175, 0.09, 'sawtooth', 0.016);
          this.playPitchPunch(250, 150, 0.09, 'sawtooth', 0.014, 0.16);
        }
      }, 2800);
    }

    this.startDynamicMusic();
  }

  public stopAmbientRain(): void {
    try {
      this.rainNode?.stop();
      this.rainNode?.disconnect();
    } catch {
      // ignore
    }
    this.rainNode = null;
    this.rainGain = null;
    if (this.ambienceTimer !== null) {
      clearInterval(this.ambienceTimer);
      this.ambienceTimer = null;
    }
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public setMusicMood(mood: MusicMood): void {
    this.musicMood = mood;
  }

  private startDynamicMusic(): void {
    if (this.musicTimer !== null || typeof window === 'undefined') return;
    const calmNotes = [146.83, 174.61, 220, 196];
    const tensionNotes = [146.83, 155.56, 220, 185];
    const combatNotes = [146.83, 220, 261.63, 293.66, 233.08, 196];

    this.musicTimer = window.setInterval(() => {
      if (this.muted) return;
      this.musicStep = (this.musicStep + 1) % 16;

      if (this.musicMood === 'calm') {
        if (this.musicStep % 4 === 0) {
          const n = calmNotes[(this.musicStep / 4) % calmNotes.length];
          this.playTone(n, 0.7, 'sine', 0.018);
        }
      } else if (this.musicMood === 'tension') {
        if (this.musicStep % 2 === 0) {
          const n = tensionNotes[(this.musicStep / 2) % tensionNotes.length];
          this.playTone(n * 0.5, 0.25, 'triangle', 0.025);
        }
        if (this.musicStep % 4 === 0) {
          this.playPitchPunch(78, 42, 0.14, 'sine', 0.038);
        }
      } else if (this.musicMood === 'combat') {
        const n = combatNotes[this.musicStep % combatNotes.length];
        this.playTone(n, 0.14, 'sawtooth', 0.02);
        if (this.musicStep % 2 === 0) {
          this.playPitchPunch(86, 40, 0.12, 'triangle', 0.048);
        }
      }
    }, 340);
  }

  public playThunder(): void {
    if (this.muted) return;
    this.playNoiseBurst(1.6, 'lowpass', 360, 75, 0.9, 0.36);
    this.playPitchPunch(85, 28, 0.9, 'triangle', 0.2, 0.05);
  }

  public playTone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.08): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    const out = this.outNode();
    if (!ctx || !out) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(out);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // ignore
    }
  }

  public playFootstep(surfaceOrGrass: boolean | SurfaceType): void {
    if (this.muted) return;
    const surf: SurfaceType =
      typeof surfaceOrGrass === 'boolean' ? (surfaceOrGrass ? 'grass' : 'mud') : surfaceOrGrass;
    if (surf === 'grass') {
      this.playNoiseBurst(0.08, 'highpass', 1900, 1100, 0.7, 0.045);
    } else if (surf === 'water') {
      this.playNoiseBurst(0.15, 'bandpass', 950, 320, 1.2, 0.09);
    } else if (surf === 'asphalt') {
      this.playPitchPunch(125, 55, 0.045, 'triangle', 0.05);
      this.playNoiseBurst(0.045, 'bandpass', 1200, 500, 0.8, 0.04);
    } else {
      this.playPitchPunch(95, 42, 0.055, 'sine', 0.06);
      this.playNoiseBurst(0.065, 'lowpass', 480, 180, 0.7, 0.05);
    }
  }

  public playWeaponFire(weaponId: WeaponId, suppressed: boolean): void {
    if (this.muted) return;
    if (weaponId === 'machete') {
      this.playNoiseBurst(0.11, 'bandpass', 1900, 520, 1.4, 0.14);
      this.playPitchPunch(320, 110, 0.08, 'triangle', 0.06);
      return;
    }
    if (weaponId === 'bow') {
      this.playPitchPunch(210, 72, 0.11, 'triangle', 0.11);
      this.playNoiseBurst(0.09, 'bandpass', 2400, 900, 1.6, 0.07, 0.02);
      return;
    }
    if (weaponId === 'flamethrower') {
      this.playNoiseBurst(0.14, 'bandpass', 1100 + Math.random() * 350, 320, 0.75, 0.16);
      this.playPitchPunch(92, 58, 0.1, 'sawtooth', 0.045);
      return;
    }
    if (weaponId === 'launcher') {
      this.playNoiseBurst(0.28, 'bandpass', 720, 180, 0.7, 0.28);
      this.playPitchPunch(150, 38, 0.22, 'sawtooth', 0.22);
      return;
    }
    if (weaponId === 'sniper') {
      // Massive .50 cal rifle crack + sub-bass chest thump + canyon echo + bolt cycle
      this.playPitchPunch(230, 32, 0.16, 'triangle', 0.34);
      this.playNoiseBurst(0.24, 'bandpass', 2800, 320, 0.65, 0.42);
      this.playNoiseBurst(0.55, 'lowpass', 950, 190, 0.7, 0.18, 0.06);
      // Delayed metallic bolt-action rack
      this.playNoiseBurst(0.04, 'highpass', 2800, 1800, 1.8, 0.09, 0.42);
      this.playNoiseBurst(0.05, 'highpass', 3200, 2100, 2.0, 0.1, 0.56);
      return;
    }
    if (suppressed || weaponId === 'sidearm') {
      // Crisp suppressed gas snap + slide clack
      this.playNoiseBurst(0.045, 'bandpass', 2900, 900, 1.3, 0.12);
      this.playPitchPunch(340, 95, 0.045, 'triangle', 0.08);
      this.playNoiseBurst(0.025, 'highpass', 3400, 2200, 1.6, 0.05, 0.03);
      return;
    }
    if (weaponId === 'shotgun') {
      // Heavy buckshot blast + pump rack
      this.playPitchPunch(145, 34, 0.14, 'triangle', 0.3);
      this.playNoiseBurst(0.22, 'bandpass', 1850, 240, 0.6, 0.38);
      this.playNoiseBurst(0.28, 'lowpass', 720, 160, 0.8, 0.15, 0.04);
      this.playNoiseBurst(0.045, 'bandpass', 2400, 1200, 1.6, 0.09, 0.28);
      this.playNoiseBurst(0.045, 'bandpass', 2800, 1500, 1.6, 0.09, 0.36);
      return;
    }
    if (weaponId === 'ak') {
      // Heavy 7.62mm metallic bark
      this.playPitchPunch(175, 42, 0.09, 'sawtooth', 0.22);
      this.playNoiseBurst(0.13, 'bandpass', 2200, 340, 0.75, 0.29);
      this.playNoiseBurst(0.03, 'highpass', 3200, 1900, 1.8, 0.08);
      return;
    }
    // M4 Carbine (sharp 5.56mm crack + snappy bolt)
    this.playPitchPunch(195, 48, 0.075, 'triangle', 0.2);
    this.playNoiseBurst(0.1, 'bandpass', 2600, 420, 0.8, 0.26);
    this.playNoiseBurst(0.025, 'highpass', 3600, 2200, 1.5, 0.07);
  }

  public playRifleShot(): void {
    this.playWeaponFire('carbine', false);
  }

  public playSuppressedDart(): void {
    this.playWeaponFire('sidearm', true);
  }

  public playShotgunBlast(): void {
    this.playWeaponFire('shotgun', false);
  }

  public playExplosion(): void {
    if (this.muted) return;
    this.playPitchPunch(115, 24, 0.55, 'sawtooth', 0.42);
    this.playNoiseBurst(0.75, 'lowpass', 1200, 95, 0.75, 0.46);
    this.playNoiseBurst(0.95, 'bandpass', 620, 140, 0.85, 0.22, 0.08);
  }

  public playRockClatter(): void {
    if (this.muted) return;
    this.playNoiseBurst(0.045, 'bandpass', 1800, 900, 1.5, 0.08);
    this.playPitchPunch(390, 240, 0.05, 'triangle', 0.06);
    this.playNoiseBurst(0.035, 'bandpass', 1500, 750, 1.5, 0.05, 0.075);
  }

  public playTakedown(): void {
    if (this.muted) return;
    this.playPitchPunch(165, 58, 0.12, 'triangle', 0.18);
    this.playNoiseBurst(0.11, 'lowpass', 750, 220, 0.9, 0.15);
  }

  public playSabotage(): void {
    if (this.muted) return;
    this.playTone(520, 0.07, 'square', 0.065);
    this.playNoiseBurst(0.08, 'highpass', 2400, 1200, 1.4, 0.08, 0.05);
    setTimeout(() => this.playTone(340, 0.11, 'triangle', 0.075), 80);
  }

  public playAlarmSiren(): void {
    if (this.muted) return;
    this.playTone(760, 0.22, 'sawtooth', 0.085);
    setTimeout(() => this.playTone(560, 0.22, 'sawtooth', 0.085), 220);
    setTimeout(() => this.playTone(760, 0.22, 'sawtooth', 0.075), 440);
  }

  public playVictory(): void {
    if (this.muted) return;
    this.musicMood = 'victory';
    this.playTone(440, 0.18, 'triangle', 0.08);
    setTimeout(() => this.playTone(554.37, 0.2, 'triangle', 0.08), 140);
    setTimeout(() => this.playTone(659.25, 0.34, 'triangle', 0.09), 280);
  }

  public playHitmarker(isKill: boolean, headshot = false): void {
    if (this.muted) return;
    if (headshot) {
      // Crisp CODM headshot crunch
      this.playNoiseBurst(0.05, 'bandpass', 3200, 1400, 1.8, 0.16);
      this.playTone(1920, 0.045, 'triangle', 0.095);
    }
    if (isKill) {
      this.playTone(1380, 0.05, 'triangle', 0.095);
      this.playPitchPunch(180, 70, 0.06, 'sine', 0.09);
      setTimeout(() => this.playTone(980, 0.07, 'sine', 0.08), 35);
    } else {
      this.playTone(1160, 0.035, 'triangle', 0.07);
      this.playNoiseBurst(0.025, 'highpass', 2600, 1800, 1.6, 0.06);
    }
  }

  public playReload(): void {
    if (this.muted) return;
    this.playNoiseBurst(0.04, 'bandpass', 2200, 1400, 2.0, 0.09);
    setTimeout(() => this.playNoiseBurst(0.05, 'bandpass', 2800, 1600, 2.0, 0.11), 220);
    setTimeout(() => this.playPitchPunch(420, 260, 0.045, 'square', 0.06), 440);
  }

  public playPickup(): void {
    if (this.muted) return;
    this.playTone(540, 0.055, 'sine', 0.065);
    setTimeout(() => this.playTone(780, 0.08, 'triangle', 0.07), 55);
  }

  public playUavPing(): void {
    if (this.muted) return;
    this.playTone(880, 0.12, 'sine', 0.07);
    setTimeout(() => this.playTone(1320, 0.18, 'sine', 0.06), 110);
  }

  public speakLine(speaker: string, text: string, pitch = 1.0, rate = 1.03): void {
    this.onSubtitle?.({ speaker, text });
    if (this.subtitleTimeout !== null) clearTimeout(this.subtitleTimeout);
    this.subtitleTimeout = window.setTimeout(() => {
      this.onSubtitle?.(null);
    }, Math.max(2600, text.length * 62));

    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const utt = new SpeechSynthesisUtterance(text);
      utt.pitch = pitch;
      utt.rate = rate;
      utt.volume = Math.min(1, this.volume * 0.75);
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
      }
      window.speechSynthesis.speak(utt);
    } catch {
      // Graceful fallback
    }
  }
}

export const soundEngine = new SoundEngine();
