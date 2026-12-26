/**
 * Procedural Web Audio synthesizer ported from `desktop-python/main.py` (`generate_sounds()`).
 * Zero binary downloads; all 4 sound effects are synthesized in-memory.
 *
 * iOS Safari note: `unlock()` MUST be called directly inside a user gesture handler
 * (e.g. clicking "Start with Camera" or "Touch-Only Mode").
 */
export class JjkAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.02);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * Call strictly inside a user tap/click handler to satisfy iOS Safari autoplay policy.
   */
  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -8;
      this.limiter.knee.value = 12;
      this.limiter.ratio.value = 12;
      this.limiter.attack.value = 0.003;
      this.limiter.release.value = 0.12;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;

      this.masterGain.connect(this.limiter);
      this.limiter.connect(this.ctx.destination);

      this.buildNoiseBuffer();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Ignore resume rejection if browser blocks outside gesture
      });
    }
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 2.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private ensureReady(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.muted || !this.ctx || !this.masterGain) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return { ctx: this.ctx, out: this.masterGain };
  }

  /**
   * Matches `main.py` formula:
   * 2.0s: 40Hz sine rumble + 200→800Hz frequency sweep + white noise * 0.3
   */
  public playDomainExpansion(variant: 'gojo' | 'sukuna' = 'gojo'): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const dur = 2.0;

    // 40Hz rumble (slightly darker sub on Sukuna)
    const rumble = ctx.createOscillator();
    const rumbleGain = ctx.createGain();
    rumble.type = 'sine';
    rumble.frequency.setValueAtTime(variant === 'gojo' ? 40 : 34, now);
    rumble.frequency.exponentialRampToValueAtTime(variant === 'gojo' ? 48 : 28, now + dur);
    rumbleGain.gain.setValueAtTime(0.001, now);
    rumbleGain.gain.linearRampToValueAtTime(0.35, now + 0.12);
    rumbleGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    rumble.connect(rumbleGain).connect(out);
    rumble.start(now);
    rumble.stop(now + dur + 0.05);

    // 200 -> 800Hz sweep
    const sweep = ctx.createOscillator();
    const sweepGain = ctx.createGain();
    sweep.type = variant === 'gojo' ? 'sine' : 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(variant === 'gojo' ? 1400 : 950, now);

    sweep.frequency.setValueAtTime(200, now);
    sweep.frequency.linearRampToValueAtTime(800, now + dur * 0.85);
    sweepGain.gain.setValueAtTime(0.001, now);
    sweepGain.gain.linearRampToValueAtTime(0.24, now + 0.15);
    sweepGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    sweep.connect(filter).connect(sweepGain).connect(out);
    sweep.start(now);
    sweep.stop(now + dur + 0.05);

    // Filtered noise bed
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nFilter = ctx.createBiquadFilter();
      nFilter.type = 'bandpass';
      nFilter.frequency.setValueAtTime(variant === 'gojo' ? 900 : 420, now);
      nFilter.Q.value = 1.2;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.14, now + 0.08);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(nFilter).connect(nGain).connect(out);
      noise.start(now);
      noise.stop(now + dur);
    }
  }

  /**
   * Matches `main.py` formula:
   * 0.4s: exp(-100t)*sin(2π*8000t) spike + exp(-10t)*sin(2π*60t) thump * 0.5
   */
  public playBlackFlash(): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const dur = 0.4;

    // Synthesize exact sample buffer so the exp(-100t) crack matches Python precisely
    const length = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const t = i / ctx.sampleRate;
      const spike = Math.exp(-100 * t) * Math.sin(2 * Math.PI * 8000 * t);
      const thump = Math.exp(-10 * t) * Math.sin(2 * Math.PI * 60 * t);
      const crack = (Math.random() * 2 - 1) * Math.exp(-55 * t) * 0.35;
      data[i] = Math.max(-1, Math.min(1, (spike + thump + crack) * 0.55));
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.95, now);
    src.connect(gain).connect(out);
    src.start(now);
  }

  /**
   * Synthesized Sukuna activation cue: ominous low dissonance + metallic slash ring.
   */
  public playSukunaActivate(): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const dur = 0.75;

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    oscA.type = 'sawtooth';
    oscB.type = 'triangle';
    oscA.frequency.setValueAtTime(73.42, now); // D2
    oscA.frequency.exponentialRampToValueAtTime(55, now + dur);
    oscB.frequency.setValueAtTime(77.78, now); // D#2 dissonant minor-second hum
    oscB.frequency.exponentialRampToValueAtTime(58, now + dur);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + dur);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain).connect(out);

    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + dur + 0.05);
    oscB.stop(now + dur + 0.05);

    // Metallic slash sheen
    const slash = ctx.createOscillator();
    const sGain = ctx.createGain();
    slash.type = 'sine';
    slash.frequency.setValueAtTime(2400, now);
    slash.frequency.exponentialRampToValueAtTime(640, now + 0.16);
    sGain.gain.setValueAtTime(0.18, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    slash.connect(sGain).connect(out);
    slash.start(now);
    slash.stop(now + 0.2);
  }

  /**
   * Synthesized Hollow Purple (2.5s):
   * Dual Red+Blue converging charge rising into a sub-bass void detonation.
   */
  public playHollowPurple(): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const chargeDur = 1.25;
    const blastDur = 1.25;

    // Blue high shimmer & Red low thrum converging
    const blueOsc = ctx.createOscillator();
    const redOsc = ctx.createOscillator();
    const chargeGain = ctx.createGain();

    blueOsc.type = 'sine';
    redOsc.type = 'sawtooth';

    blueOsc.frequency.setValueAtTime(520, now);
    blueOsc.frequency.exponentialRampToValueAtTime(1040, now + chargeDur);
    redOsc.frequency.setValueAtTime(130, now);
    redOsc.frequency.exponentialRampToValueAtTime(260, now + chargeDur);

    const redFilter = ctx.createBiquadFilter();
    redFilter.type = 'lowpass';
    redFilter.frequency.setValueAtTime(600, now);
    redFilter.frequency.linearRampToValueAtTime(2000, now + chargeDur);

    chargeGain.gain.setValueAtTime(0.001, now);
    chargeGain.gain.linearRampToValueAtTime(0.24, now + chargeDur * 0.85);
    chargeGain.gain.exponentialRampToValueAtTime(0.001, now + chargeDur + 0.05);

    blueOsc.connect(chargeGain);
    redOsc.connect(redFilter).connect(chargeGain);
    chargeGain.connect(out);

    blueOsc.start(now);
    redOsc.start(now);
    blueOsc.stop(now + chargeDur + 0.08);
    redOsc.stop(now + chargeDur + 0.08);

    // Blast detonation at t = 1.25s
    const blastStart = now + chargeDur;
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, blastStart);
    sub.frequency.exponentialRampToValueAtTime(32, blastStart + blastDur);
    subGain.gain.setValueAtTime(0.001, blastStart);
    subGain.gain.linearRampToValueAtTime(0.55, blastStart + 0.03);
    subGain.gain.exponentialRampToValueAtTime(0.001, blastStart + blastDur);
    sub.connect(subGain).connect(out);
    sub.start(blastStart);
    sub.stop(blastStart + blastDur + 0.05);

    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nFilter = ctx.createBiquadFilter();
      nFilter.type = 'lowpass';
      nFilter.frequency.setValueAtTime(3200, blastStart);
      nFilter.frequency.exponentialRampToValueAtTime(180, blastStart + blastDur);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, blastStart);
      nGain.gain.linearRampToValueAtTime(0.32, blastStart + 0.02);
      nGain.gain.exponentialRampToValueAtTime(0.001, blastStart + blastDur);
      noise.connect(nFilter).connect(nGain).connect(out);
      noise.start(blastStart);
      noise.stop(blastStart + blastDur);
    }
  }

  /**
   * Iconic heavy golden Dharma Wheel click + resonant temple bronze chime (`Mahoraga` / 魔虚羅).
   * Fires cleanly on summon AND each 45° stepped adaptation turn!
   */
  public playMahoragaWheelClick(isSummon = false): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;

    // 1. Sharp metallic ratchet "CLACK"
    if (this.noiseBuffer) {
      const clack = ctx.createBufferSource();
      clack.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isSummon ? 1900 : 2300, now);
      bp.Q.value = 3.2;
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.001, now);
      cGain.gain.linearRampToValueAtTime(0.45, now + 0.004);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      clack.connect(bp).connect(cGain).connect(out);
      clack.start(now);
      clack.stop(now + 0.1);
    }

    // 2. Heavy hollow bronze gong / bell harmonic chime (iconic Shibuya wheel turn!)
    const dur = isSummon ? 1.8 : 1.15;
    const baseFreq = isSummon ? 196 : 220; // G3 / A3 deep golden bell
    const partials = [
      { ratio: 1.0, amp: 0.28 },
      { ratio: 2.02, amp: 0.16 },
      { ratio: 2.76, amp: 0.1 },
      { ratio: 4.18, amp: 0.06 },
    ];

    for (const p of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * p.ratio, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * p.ratio * 0.992, now + dur);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(p.amp, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur / Math.sqrt(p.ratio));
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    }

    // 3. Subtle low weight thud
    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(isSummon ? 88 : 98, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.26);
    sGain.gain.setValueAtTime(0.32, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    sub.connect(sGain).connect(out);
    sub.start(now);
    sub.stop(now + 0.3);
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.limiter = null;
    }
  }
}
