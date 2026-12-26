import type {
  CameraFacing,
  CharacterMode,
  EngineSnapshot,
  ExperienceMode,
  GestureLabel,
  PerHandAnalysis,
  Point2D,
  VoiceEvent,
} from '../types/jjk';
import { JjkAudioEngine } from './audio';
import { computeCoverTransform, mapLandmarkToCanvas, startCamera, stopCamera } from './camera';
import { EffectsEngine } from './effects';
import { GestureRecognizer } from './gesture';
import { HAND_CONNECTIONS, HandTrackerService } from './handTracker';
import { HandVfxEngine } from './handVfx';
import { HeadTrackerService } from './headTracker';
import { MahoragaWheelEngine } from './mahoragaWheel';
import { MotionTracker } from './motion';
import { ParticleSystem } from './particles';
import { CinematicSequencer } from './sequencer';
import { VoiceController } from './voice';

const MOBILE_PARTICLE_CAP = 210;
const DESKTOP_PARTICLE_CAP = 500;
const DOMAIN_HOLD_SEC = 0.42;
const PURPLE_COOLDOWN_SEC = 1.8;

function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
}

/**
 * Main client-side rendering & AR hand-sign engine.
 * Automatically detects JJK hand signs & attaches live VFX right onto your real hands:
 *  - Left index finger  -> Reversal: RED (赫)
 *  - Right index finger -> Lapse: BLUE (蒼)
 *  - Both index tips combined -> Hollow Purple (虚式「茈」)
 *  - Closed fist -> Black-Blue Neon Fist of Fire ("BLACK FLASH" / 黒閃)
 *  - Fast fist flick -> Full-screen Black Flash impact + thunderclap SFX
 *  - Gojo Cross (Taishakuten-in) held ~0.42s -> Auto Infinite Void
 *  - Double Fist together or Enmaten mudra held ~0.42s -> Auto Malevolent Shrine
 */
export class JjkEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private video: HTMLVideoElement;
  private onSnapshot: (snap: EngineSnapshot) => void;

  private readonly handTracker = new HandTrackerService();
  private readonly headTracker = new HeadTrackerService();
  private readonly gestureRecognizer = new GestureRecognizer();
  private readonly motionTracker = new MotionTracker();
  private readonly effects = new EffectsEngine();
  private readonly handVfx = new HandVfxEngine();
  private readonly mahoragaWheel = new MahoragaWheelEngine();
  private readonly sequencer = new CinematicSequencer();
  private readonly particles: ParticleSystem;
  private readonly audio = new JjkAudioEngine();
  private readonly voice: VoiceController;

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private lastSnapshotMs = 0;
  private fpsSamples: number[] = [];
  private currentFps = 60;
  private lowFpsDuration = 0;

  private mode: ExperienceMode = 'idle';
  private character: CharacterMode = 'gojo';
  private facingMode: CameraFacing = 'user';
  private stream: MediaStream | null = null;
  private cameraError: string | null = null;
  private showLandmarks = false;

  private gesture: GestureLabel = 'NEUTRAL';
  private leftGesture: GestureLabel = 'NEUTRAL';
  private rightGesture: GestureLabel = 'NEUTRAL';
  private activeTechnique: string | null = null;
  private confidence = 0;
  private handCount = 0;
  private handSpeed = 0;
  private analyzedHands: PerHandAnalysis[] = [];

  private domainActive = false;
  private domainStartSec = 0;
  private domainCharge = 0;
  private domainChargeTarget: CharacterMode | null = null;

  private blackFlashActive = false;
  private blackFlashStartSec = 0;
  private blackFlashIntensity = 1.0;
  private blackFlashCount = 0;
  private blackFlashOrigin: Point2D = { x: 640, y: 360 };
  private blackFlashFistActive = false;

  private hollowPurpleActive = false;
  private hollowPurpleStartSec = 0;
  private hollowPurpleOrigin: Point2D | null = null;
  private lastPurpleAutoSec = -Infinity;
  private purpleTouchFrames = 0;
  private fistBumpFrames = 0;
  private smoothedTips: Map<'left' | 'right', Point2D> = new Map();

  private voiceActive = false;
  private voiceStatus: string | null = null;
  private lastVoiceCommand: string | null = null;
  private bannerText: string | null = null;
  private bannerExpiresAt = 0;
  private baseParticleCap: number;
  private ambientEmitAccum = 0;

  private width = 1280;
  private height = 720;
  private dpr = 1;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    video: HTMLVideoElement,
    onSnapshot: (snap: EngineSnapshot) => void,
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not initialize HTML5 2D canvas context.');
    }
    this.ctx = ctx;
    this.video = video;
    this.onSnapshot = onSnapshot;

    this.baseParticleCap = isMobileViewport() ? MOBILE_PARTICLE_CAP : DESKTOP_PARTICLE_CAP;
    this.particles = new ParticleSystem(this.baseParticleCap);

    this.voice = new VoiceController({
      onCommand: (event, transcript) => {
        this.lastVoiceCommand = transcript;
        this.handleVoiceEvent(event);
      },
      onStateChange: (active, status) => {
        this.voiceActive = active;
        this.voiceStatus = status;
        this.emitSnapshot(true);
      },
    });

    this.handleResize();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    if (this.canvas.parentElement) {
      this.resizeObserver.observe(this.canvas.parentElement);
    }
    window.addEventListener('resize', this.handleResize);
    this.emitSnapshot(true);
  }

  private handleResize = (): void => {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.width = Math.max(1, Math.round(w));
    this.height = Math.max(1, Math.round(h));
    this.dpr = dpr;

    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;

    this.effects.resize(this.width, this.height);
    this.sequencer.resize(this.width, this.height);

    this.baseParticleCap = isMobileViewport() ? MOBILE_PARTICLE_CAP : DESKTOP_PARTICLE_CAP;
    this.particles.setCap(this.baseParticleCap);
  };

  public async startWithCamera(): Promise<void> {
    this.audio.unlock();
    this.cameraError = null;
    this.mode = 'camera';
    this.ensureLoopRunning();
    this.emitSnapshot(true);

    const camRes = await startCamera(this.video, this.facingMode);
    if (camRes.error || !camRes.stream) {
      this.cameraError = camRes.error ?? 'Camera unavailable.';
      this.mode = 'touch';
      this.showBanner('Touch-Only Mode Active');
      this.emitSnapshot(true);
      return;
    }

    this.stream = camRes.stream;
    this.emitSnapshot(true);

    await this.handTracker.init();
    // Pre-warm lightweight head tracker in background so Mahoraga Wheel snaps cleanly above head
    void this.headTracker.ensureInit();
    if (this.handTracker.state === 'error' && this.handTracker.errorMessage) {
      this.showBanner('Hand Tracking Unavailable — Touch Active');
    } else {
      this.showBanner('Hand Tracking Ready · Show a Sign!');
    }
    this.emitSnapshot(true);
  }

  public startTouchOnly(): void {
    this.audio.unlock();
    stopCamera(this.video, this.stream);
    this.stream = null;
    this.cameraError = null;
    this.mode = 'touch';
    this.showBanner(this.character === 'gojo' ? 'Gojo Mode · Touch Active' : 'Sukuna Mode · Touch Active');
    this.ensureLoopRunning();
    this.emitSnapshot(true);
  }

  public async flipCamera(): Promise<void> {
    if (this.mode !== 'camera') {
      await this.startWithCamera();
      return;
    }
    this.facingMode = this.facingMode === 'user' ? 'environment' : 'user';
    this.motionTracker.reset();
    this.gestureRecognizer.reset();
    const camRes = await startCamera(this.video, this.facingMode);
    if (camRes.error || !camRes.stream) {
      this.cameraError = camRes.error ?? 'Could not switch camera.';
      this.mode = 'touch';
      this.showBanner('Switched to Touch-Only Mode');
    } else {
      this.stream = camRes.stream;
      this.cameraError = null;
      this.showBanner(this.facingMode === 'user' ? 'Front Camera' : 'Rear Camera');
    }
    this.emitSnapshot(true);
  }

  public setCharacter(char: CharacterMode): void {
    this.audio.unlock();
    if (this.character === char) return;
    this.character = char;
    const center = { x: this.width * 0.5, y: this.height * 0.5 };
    if (char === 'gojo') {
      this.particles.emitGojoParticles(center, 18);
      this.showBanner('Satoru Gojo');
    } else {
      this.audio.playSukunaActivate();
      this.particles.emitSukunaParticles(center, 22);
      this.showBanner('Ryomen Sukuna');
    }
    this.emitSnapshot(true);
  }

  public triggerDomainExpansion(overrideChar?: CharacterMode): void {
    this.audio.unlock();
    if (overrideChar) {
      this.character = overrideChar;
    }
    // Strict mutual exclusion: immediately stop & clear Black Flash, Hollow Purple, and Mahoraga Wheel
    this.hollowPurpleActive = false;
    this.hollowPurpleOrigin = null;
    this.blackFlashActive = false;
    this.blackFlashFistActive = false;
    this.handVfx.clear();
    this.mahoragaWheel.reset();
    this.domainCharge = 0;
    this.domainChargeTarget = null;
    this.domainActive = true;
    this.domainStartSec = performance.now() * 0.001;
    this.audio.playDomainExpansion(this.character);
    this.showBanner(
      this.character === 'gojo'
        ? 'Domain Expansion: Infinite Void (無量空処)'
        : 'Domain Expansion: Malevolent Shrine (伏魔御廚子)',
    );
    const center = { x: this.width * 0.5, y: this.height * 0.5 };
    if (this.character === 'gojo') {
      this.particles.emitGojoParticles(center, 24);
    } else {
      this.particles.emitSukunaParticles(center, 28);
    }
    this.emitSnapshot(true);
  }

  public triggerBlackFlash(origin?: Point2D, intensity = 1.0): void {
    this.audio.unlock();
    const nowSec = performance.now() * 0.001;
    const target = origin ?? { x: this.width * 0.5, y: this.height * 0.5 };
    this.blackFlashActive = true;
    this.blackFlashStartSec = nowSec;
    this.blackFlashIntensity = intensity;
    this.blackFlashCount += 1;
    this.blackFlashOrigin = target;
    this.motionTracker.markBlackFlashTriggered(nowSec);
    this.audio.playBlackFlash();
    this.particles.emitBlackFlash(target, intensity);
    this.showBanner(`BLACK FLASH 黒閃 ×${this.blackFlashCount}`);
    this.emitSnapshot(true);
  }

  public triggerHollowPurple(origin?: Point2D): void {
    this.audio.unlock();
    const nowSec = performance.now() * 0.001;
    this.domainActive = false;
    this.hollowPurpleActive = true;
    this.hollowPurpleStartSec = nowSec;
    this.hollowPurpleOrigin = origin ?? null;
    this.lastPurpleAutoSec = nowSec;
    this.audio.playHollowPurple();
    this.particles.emitHollowPurple(origin ?? { x: this.width * 0.5, y: this.height * 0.5 }, 28);
    this.showBanner('HOLLOW PURPLE · 虚式「茈」');
    this.emitSnapshot(true);
  }

  public toggleMahoragaWheel(): void {
    this.audio.unlock();
    this.domainActive = false;
    this.hollowPurpleActive = false;
    this.mahoragaWheel.toggleManual(
      { x: this.width * 0.5, y: this.height * 0.36 },
      (isSummon) => this.audio.playMahoragaWheelClick(isSummon),
    );
    this.showBanner(
      this.mahoragaWheel.getManualActive() ? 'Mahoraga Wheel (魔虚羅)' : 'Mahoraga Wheel Dismissed',
    );
    this.emitSnapshot(true);
  }

  public stopActiveEffect(): void {
    this.domainActive = false;
    this.blackFlashActive = false;
    this.hollowPurpleActive = false;
    this.mahoragaWheel.reset();
    this.domainCharge = 0;
    this.domainChargeTarget = null;
    this.emitSnapshot(true);
  }

  public toggleLandmarks(): void {
    this.showLandmarks = !this.showLandmarks;
    this.showBanner(this.showLandmarks ? 'Landmarks Debug ON' : 'Landmarks Debug OFF');
    this.emitSnapshot(true);
  }

  public toggleMute(): void {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.showBanner(muted ? 'Audio Muted' : 'Audio Unmuted');
    this.emitSnapshot(true);
  }

  public toggleVoice(): void {
    this.audio.unlock();
    this.voice.toggle();
    this.emitSnapshot(true);
  }

  public emitPointerBurst(clientX: number, clientY: number): void {
    if (this.mode === 'idle') return;
    const rect = this.canvas.getBoundingClientRect();
    const pos = { x: clientX - rect.left, y: clientY - rect.top };
    if (this.hollowPurpleActive) {
      this.particles.emitHollowPurple(pos, 10);
    } else if (this.character === 'gojo') {
      this.particles.emitGojoParticles(pos, 5);
    } else {
      this.particles.emitSukunaParticles(pos, 7);
    }
  }

  private handleVoiceEvent(event: VoiceEvent): void {
    switch (event) {
      case 'DOMAIN_EXPANSION':
        this.triggerDomainExpansion();
        break;
      case 'GOJO_DOMAIN':
        this.triggerDomainExpansion('gojo');
        break;
      case 'SUKUNA_DOMAIN':
        this.triggerDomainExpansion('sukuna');
        break;
      case 'BLACK_FLASH':
        this.triggerBlackFlash();
        break;
      case 'SWITCH_GOJO':
        this.setCharacter('gojo');
        break;
      case 'SWITCH_SUKUNA':
        this.setCharacter('sukuna');
        break;
      case 'HOLLOW_PURPLE':
        this.triggerHollowPurple();
        break;
    }
  }

  private showBanner(text: string): void {
    this.bannerText = text;
    this.bannerExpiresAt = performance.now() + 2100;
  }

  private ensureLoopRunning(): void {
    if (this.rafId !== null) return;
    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
  }

  private frame = (nowMs: number): void => {
    this.rafId = requestAnimationFrame(this.frame);

    const rawDt = (nowMs - this.lastFrameMs) * 0.001;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.lastFrameMs = nowMs;
    const nowSec = nowMs * 0.001;

    // FPS tracking & adaptive particle cap
    this.fpsSamples.push(1 / dt);
    if (this.fpsSamples.length > 24) this.fpsSamples.shift();
    let fpsSum = 0;
    for (const v of this.fpsSamples) fpsSum += v;
    this.currentFps = fpsSum / this.fpsSamples.length;

    if (this.currentFps < 34) {
      this.lowFpsDuration += dt;
      if (this.lowFpsDuration > 1.2 && this.particles.maxParticles > 180) {
        this.particles.setCap(180);
      }
    } else if (this.currentFps > 50) {
      this.lowFpsDuration = 0;
      if (this.particles.maxParticles < this.baseParticleCap) {
        this.particles.setCap(this.baseParticleCap);
      }
    }

    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    if (this.bannerText && nowMs > this.bannerExpiresAt) {
      this.bannerText = null;
    }

    // 1. Track hands on local video frame
    const videoReady =
      this.mode === 'camera' &&
      this.video.readyState >= 2 &&
      this.video.videoWidth > 0 &&
      this.video.videoHeight > 0;

    const mirror = this.facingMode === 'user';
    const coverTransform = videoReady
      ? computeCoverTransform(
          this.video.videoWidth,
          this.video.videoHeight,
          this.width,
          this.height,
          mirror,
        )
      : null;

    let redHand: PerHandAnalysis | null = null;
    let blueHand: PerHandAnalysis | null = null;
    let purpleMergePos: Point2D | null = null;
    let purpleHandSize = 110;
    let mahoragaSignDetected = false;
    const fists: PerHandAnalysis[] = [];
    let chargeAnchor: Point2D | null = null;
    let chargeLabel = '';
    let chargeColor = '#38bdf8';

    this.activeTechnique = null;
    this.blackFlashFistActive = false;

    if (videoReady && this.handTracker.state === 'ready' && coverTransform) {
      const detected = this.handTracker.detect(this.video, nowMs);
      this.handCount = detected.length;
      const activeKeys = new Set<string>();
      const analyzed: PerHandAnalysis[] = [];

      // Assign stable screen-side slots so Red (left side of mirror) and Blue (right side of mirror)
      // NEVER flip randomly when you tilt your hand!
      const rawMapped = detected.map((h, idx) => {
        const canvasPoints = h.landmarks.map((lm) => mapLandmarkToCanvas(lm, coverTransform));
        const wrist = canvasPoints[0]!;
        const midMcp = canvasPoints[9]!;
        const handSizePx = Math.max(36, Math.hypot(midMcp.x - wrist.x, midMcp.y - wrist.y));
        const palmCenter: Point2D = {
          x: (wrist.x + canvasPoints[5]!.x + canvasPoints[9]!.x + canvasPoints[13]!.x + canvasPoints[17]!.x) / 5,
          y: (wrist.y + canvasPoints[5]!.y + canvasPoints[9]!.y + canvasPoints[13]!.y + canvasPoints[17]!.y) / 5,
        };
        const fistCenter: Point2D = {
          x: (canvasPoints[5]!.x + canvasPoints[9]!.x + canvasPoints[13]!.x + canvasPoints[17]!.x + canvasPoints[10]!.x) / 5,
          y: (canvasPoints[5]!.y + canvasPoints[9]!.y + canvasPoints[13]!.y + canvasPoints[17]!.y + canvasPoints[10]!.y) / 5,
        };
        return { raw: h, idx, canvasPoints, wrist, palmCenter, fistCenter, handSizePx };
      });

      // Deduplicate ghost overlapping MediaPipe detections on the SAME single hand!
      // Prevents a single fist from spawning two overlapping fists -> false Malevolent Shrine,
      // and prevents a single finger from spawning false Hollow Purple!
      const dedupedRaw: typeof rawMapped = [];
      for (const candidate of rawMapped) {
        const isDuplicate = dedupedRaw.some((existing) => {
          const palmDist = Math.hypot(
            candidate.palmCenter.x - existing.palmCenter.x,
            candidate.palmCenter.y - existing.palmCenter.y,
          );
          const minSize = Math.min(candidate.handSizePx, existing.handSizePx);
          return palmDist < Math.max(38, minSize * 0.58);
        });
        if (!isDuplicate) {
          dedupedRaw.push(candidate);
        }
      }
      this.handCount = dedupedRaw.length;

      // Sort unique hands left-to-right by screen X
      const sorted = [...dedupedRaw].sort((a, b) => a.palmCenter.x - b.palmCenter.x);

      let leftLbl: GestureLabel = 'NEUTRAL';
      let rightLbl: GestureLabel = 'NEUTRAL';
      let bestLabel: GestureLabel = 'NEUTRAL';
      let bestConf = 0;

      for (let sIdx = 0; sIdx < sorted.length; sIdx++) {
        const item = sorted[sIdx]!;
        // When 2 hands visible: leftmost on screen = 'left', rightmost = 'right'.
        // When 1 hand visible: use screen side relative to center (matches mirror intuition directly!).
        const screenSide: 'left' | 'right' =
          sorted.length === 2
            ? sIdx === 0
              ? 'left'
              : 'right'
            : item.palmCenter.x < this.width * 0.5
              ? 'left'
              : 'right';

        const slotKey = screenSide;
        activeKeys.add(slotKey);
        const gestureRes = this.gestureRecognizer.recognizeSingleHand(
          item.raw.landmarks,
          item.raw.worldLandmarks,
          slotKey,
        );

        const rawTip = item.canvasPoints[gestureRes.dominantTipIndex] ?? item.canvasPoints[8]!;
        const prevTip = this.smoothedTips.get(screenSide);
        const jumpDist = prevTip ? Math.hypot(rawTip.x - prevTip.x, rawTip.y - prevTip.y) : Infinity;
        // Ultra-snappy real-time follow: instant on fast motion, gentle micro-smoothing when steady
        const smoothedTip: Point2D =
          prevTip && jumpDist < 42
            ? { x: prevTip.x * 0.18 + rawTip.x * 0.82, y: prevTip.y * 0.18 + rawTip.y * 0.82 }
            : { x: rawTip.x, y: rawTip.y };
        this.smoothedTips.set(screenSide, smoothedTip);

        const entry: PerHandAnalysis = {
          handIndex: sIdx,
          landmarks: item.raw.landmarks,
          canvasPoints: item.canvasPoints,
          handedness: item.raw.handedness,
          screenSide,
          gesture: gestureRes,
          handSizePx: item.handSizePx,
          wristCanvas: item.wrist,
          palmCenterCanvas: item.palmCenter,
          indexTipCanvas: item.canvasPoints[8]!,
          dominantTipCanvas: smoothedTip,
          middleTipCanvas: item.canvasPoints[12]!,
          fistCenterCanvas: item.fistCenter,
        };
        analyzed.push(entry);

        if (screenSide === 'left') leftLbl = gestureRes.label;
        else rightLbl = gestureRes.label;

        if (gestureRes.confidence > bestConf) {
          bestConf = gestureRes.confidence;
          bestLabel = gestureRes.label;
        }
      }

      this.gestureRecognizer.pruneUnusedSlots(activeKeys);
      if (!activeKeys.has('left')) this.smoothedTips.delete('left');
      if (!activeKeys.has('right')) this.smoothedTips.delete('right');
      this.analyzedHands = analyzed;
      this.leftGesture = leftLbl;
      this.rightGesture = rightLbl;
      this.gesture = bestLabel;
      this.confidence = bestConf;

      // Classify active hand techniques (strictly suppressed while a Domain Expansion is active!)
      let isFistBump = false;
      if (!this.domainActive) {
        for (const h of analyzed) {
          const g = h.gesture.label;
          if (g === 'INDEX_ONLY') {
            if (h.screenSide === 'left') redHand = h;
            else blueHand = h;
          } else if (g === 'SUKUNA_FIST') {
            fists.push(h);
          } else if (g === 'GOJO_OPEN') {
            // Strict FULL 5-finger open palm summons Mahoraga Wheel above the head!
            mahoragaSignDetected = true;
            this.activeTechnique = 'MAHORAGA WHEEL (魔虚羅)';
          } else if (g === 'SUKUNA_CLAW') {
            if (this.character !== 'sukuna') {
              this.character = 'sukuna';
            }
          }
        }

        // Check FIST BUMP strictly! Requires TWO distinct opposite hands (never ghost duplicate of 1 fist!)
        // coming genuinely knuckle-to-knuckle close for 4 consecutive frames (~70ms).
        if (fists.length === 2) {
          const f0 = fists[0]!;
          const f1 = fists[1]!;
          const d = Math.hypot(
            f0.fistCenterCanvas.x - f1.fistCenterCanvas.x,
            f0.fistCenterCanvas.y - f1.fistCenterCanvas.y,
          );
          const avg = (f0.handSizePx + f1.handSizePx) * 0.5;
          const distinctHands =
            f0.screenSide !== f1.screenSide && f0.handedness !== f1.handedness;
          const inBumpRange = d >= avg * 0.38 && d <= Math.max(58, avg * 0.98);

          if (distinctHands && inBumpRange) {
            this.fistBumpFrames += 1;
            if (this.fistBumpFrames >= 4) {
              isFistBump = true;
              this.fistBumpFrames = 0;
              this.blackFlashActive = false;
              this.blackFlashFistActive = false;
              this.handVfx.clear();
              this.triggerDomainExpansion('sukuna');
            }
          } else {
            this.fistBumpFrames = 0;
          }
        } else {
          this.fistBumpFrames = 0;
        }

        // Black Flash Neon Fist of Fire only when NOT fist-bumping and NOT inside a Domain Expansion
        if (!isFistBump && !this.domainActive && fists.length > 0) {
          this.blackFlashFistActive = true;
          this.activeTechnique = 'BLACK FLASH FIST';
          for (const f of fists) {
            this.handVfx.emitBlackFlashFist(f, dt);
          }
        }
      }

      // Red + Blue single-finger combination -> HOLLOW PURPLE (skipped during Domain Expansion!)
      if (!this.domainActive && redHand && blueHand) {
        const distPx = Math.hypot(
          redHand.dominantTipCanvas.x - blueHand.dominantTipCanvas.x,
          redHand.dominantTipCanvas.y - blueHand.dominantTipCanvas.y,
        );
        const avgSize = (redHand.handSizePx + blueHand.handSizePx) * 0.5;
        const mergeThresholdPx = Math.max(36, avgSize * 0.42);

        if (distPx <= mergeThresholdPx) {
          this.purpleTouchFrames += 1;
          if (this.purpleTouchFrames >= 2 || distPx <= 28) {
            purpleMergePos = {
              x: (redHand.dominantTipCanvas.x + blueHand.dominantTipCanvas.x) * 0.5,
              y: (redHand.dominantTipCanvas.y + blueHand.dominantTipCanvas.y) * 0.5,
            };
            purpleHandSize = avgSize;
            this.activeTechnique = 'HOLLOW PURPLE';
            this.character = 'gojo';

            if (!this.hollowPurpleActive && nowSec - this.lastPurpleAutoSec > PURPLE_COOLDOWN_SEC) {
              this.triggerHollowPurple(purpleMergePos);
            }
          }
        } else {
          this.purpleTouchFrames = 0;
          this.activeTechnique = 'RED × BLUE';
        }
      } else {
        this.purpleTouchFrames = 0;
        if (!this.domainActive && !this.blackFlashFistActive) {
          if (redHand) {
            this.activeTechnique = 'REVERSAL: RED (赫)';
          } else if (blueHand) {
            this.activeTechnique = 'LAPSE: BLUE (蒼)';
          }
        }
      }

      // Automatic Domain Expansion hold-charge signs (GOJO_CROSS / Enmaten mudra)
      if (!this.domainActive) {
        let wantDomain: CharacterMode | null = null;

        const gojoCrossHand = analyzed.find((h) => h.gesture.label === 'GOJO_CROSS');
        if (gojoCrossHand) {
          wantDomain = 'gojo';
          chargeAnchor = gojoCrossHand.palmCenterCanvas;
          chargeColor = '#38bdf8';
          chargeLabel = 'INFINITE VOID...';
        }

        const sukunaSignHand = analyzed.find(
          (h) => h.gesture.label === 'SUKUNA_SIGN' && h.gesture.confidence >= 0.92,
        );
        if (sukunaSignHand) {
          wantDomain = 'sukuna';
          chargeAnchor = sukunaSignHand.palmCenterCanvas;
          chargeColor = '#ef4444';
          chargeLabel = 'MALEVOLENT SHRINE...';
        }

        if (wantDomain) {
          if (this.domainChargeTarget !== wantDomain) {
            this.domainChargeTarget = wantDomain;
            this.domainCharge = 0;
          }
          this.domainCharge = Math.min(1, this.domainCharge + dt / DOMAIN_HOLD_SEC);
          if (this.domainCharge >= 1) {
            this.triggerDomainExpansion(wantDomain);
          }
        } else {
          this.domainCharge = Math.max(0, this.domainCharge - dt * 2.5);
          if (this.domainCharge === 0) this.domainChargeTarget = null;
        }
      } else {
        this.domainCharge = 0;
        this.domainChargeTarget = null;
      }

      // Motion tracking & Black Flash punch/flick detonation (STRICTLY disabled while Domain is active!)
      const wrists: (Point2D | null)[] = [
        analyzed[0]?.wristCanvas ?? null,
        analyzed[1]?.wristCanvas ?? null,
      ];
      const motionRes = this.motionTracker.update(wrists, this.width, this.height, nowSec);
      this.handSpeed = motionRes.maxSpeed;

      if (!this.domainActive && !isFistBump) {
        for (const trigger of motionRes.triggers) {
          this.triggerBlackFlash(trigger.pos, trigger.intensity);
        }

        if (fists.length > 0 && motionRes.maxSpeed > 1150 && this.motionTracker.canTriggerBlackFlash(nowSec)) {
          const fastFist = fists[0]!;
          this.triggerBlackFlash(fastFist.fistCenterCanvas, Math.min(1, motionRes.maxSpeed / 1900));
        }
      }

      // Ambient particles around fingertips / palms
      this.ambientEmitAccum += dt;
      if (this.ambientEmitAccum >= 0.075 && analyzed.length > 0) {
        this.ambientEmitAccum = 0;
        if (redHand) {
          this.particles.emit(redHand.dominantTipCanvas, 3, [-95, 95, -95, 95], 'rgb(255, 36, 72)', 'orb', 14);
        }
        if (blueHand) {
          this.particles.emit(blueHand.dominantTipCanvas, 3, [-95, 95, -95, 95], 'rgb(0, 212, 255)', 'orb', 14);
        }
        if (!redHand && !blueHand && fists.length === 0) {
          for (const h of analyzed) {
            if (this.character === 'gojo') {
              this.particles.emitGojoParticles(h.palmCenterCanvas, 2);
            } else {
              this.particles.emitSukunaParticles(h.palmCenterCanvas, 2);
            }
          }
        }
      }
    } else {
      this.handCount = 0;
      this.fistBumpFrames = 0;
      this.handSpeed *= 0.9;
      this.analyzedHands = [];
      this.leftGesture = 'NEUTRAL';
      this.rightGesture = 'NEUTRAL';
      this.domainCharge = Math.max(0, this.domainCharge - dt * 2.5);
      this.ambientEmitAccum += dt;
      if (this.mode === 'touch' && this.ambientEmitAccum >= 0.14) {
        this.ambientEmitAccum = 0;
        const origin = {
          x: this.width * (0.25 + Math.random() * 0.5),
          y: this.height * (0.3 + Math.random() * 0.45),
        };
        if (this.character === 'gojo') {
          this.particles.emitGojoParticles(origin, 2);
        } else {
          this.particles.emitSukunaParticles(origin, 2);
        }
      }
    }

    // 2. Active sequence timers
    const domainElapsed = this.domainActive ? nowSec - this.domainStartSec : 0;
    if (this.domainActive && domainElapsed > this.sequencer.domainDuration) {
      this.domainActive = false;
    }

    const bfElapsed = this.blackFlashActive ? nowSec - this.blackFlashStartSec : 0;
    if (this.blackFlashActive && bfElapsed > 0.35) {
      this.blackFlashActive = false;
    }

    const hpElapsed = this.hollowPurpleActive ? nowSec - this.hollowPurpleStartSec : 0;
    if (this.hollowPurpleActive && hpElapsed > this.sequencer.hollowPurpleDuration) {
      this.hollowPurpleActive = false;
      this.hollowPurpleOrigin = null;
    }

    if (this.hollowPurpleActive && hpElapsed >= 1.25 && hpElapsed - dt < 1.25) {
      const blastOrigin = this.hollowPurpleOrigin ?? { x: this.width * 0.5, y: this.height * 0.5 };
      this.particles.emitHollowPurple(blastOrigin, 44);
    }

    // Camera micro-shake
    let shakeX = 0;
    let shakeY = 0;
    if (this.blackFlashActive) {
      const mag = (1 - bfElapsed / 0.35) * 16 * this.blackFlashIntensity;
      shakeX += (Math.random() - 0.5) * mag;
      shakeY += (Math.random() - 0.5) * mag;
    } else if (this.domainActive && this.character === 'sukuna' && domainElapsed > 0.5) {
      shakeX += (Math.random() - 0.5) * 5;
      shakeY += (Math.random() - 0.5) * 5;
    } else if (this.hollowPurpleActive && hpElapsed > 1.25) {
      const fade = Math.max(0, 1 - (hpElapsed - 1.25) / 1.25);
      shakeX += (Math.random() - 0.5) * 16 * fade;
      shakeY += (Math.random() - 0.5) * 16 * fade;
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // 3. Base layer: mirrored object-cover video OR dark cosmic backdrop
    if (videoReady && coverTransform) {
      ctx.save();
      if (coverTransform.mirror) {
        ctx.translate(this.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(
        this.video,
        coverTransform.offsetX,
        coverTransform.offsetY,
        coverTransform.drawWidth,
        coverTransform.drawHeight,
      );
      ctx.restore();
    } else {
      this.effects.renderCosmicBackdrop(ctx, this.character, nowSec);
    }

    // 4. Domain Expansion or ambient aura
    this.sequencer.update(dt, this.domainActive, this.character);
    if (this.domainActive) {
      this.sequencer.renderDomain(ctx, domainElapsed, this.character);
    } else if (this.character === 'gojo') {
      this.effects.applyAmbientInfiniteVoid(ctx, nowSec, videoReady ? 0.22 : 0.42);
    } else {
      this.effects.applyAmbientMalevolentShrine(ctx, nowSec, videoReady ? 0.26 : 0.46);
    }

    // 5. General particles (no trail lines cluttering the user's hand)
    this.particles.update(dt);
    this.particles.render(ctx);

    // 6. Hand-locked JJK AR VFX — strictly skipped while a Domain Expansion is active so ZERO overlap!
    if (!this.domainActive) {
      this.handVfx.update(dt);

      // 6a. Subtle slash streaks for Sukuna claw (keep full palm clean for Mahoraga Wheel!)
      for (const h of this.analyzedHands) {
        if (h.gesture.label === 'SUKUNA_CLAW') {
          this.handVfx.renderSukunaClawAura(ctx, h, nowSec);
        }
      }

      // 6b. BLACK-BLUE NEON FIST OF FIRE ("BLACK FLASH" / 黒閃)!
      this.handVfx.renderBlackFlashFist(ctx, fists, nowSec);

      // 6c. Reversal: RED (Left), Lapse: BLUE (Right), & HOLLOW PURPLE when touching!
      if (purpleMergePos) {
        this.handVfx.renderHollowPurpleAtHands(ctx, purpleMergePos, purpleHandSize, nowSec);
      } else {
        if (redHand) {
          this.handVfx.renderRedOrb(ctx, redHand.dominantTipCanvas, redHand.handSizePx, nowSec);
        }
        if (blueHand) {
          this.handVfx.renderBlueOrb(ctx, blueHand.dominantTipCanvas, blueHand.handSizePx, nowSec);
        }
      }

      // 6d. Domain Expansion hold-charge ring feedback around your fingers
      if (chargeAnchor && this.domainCharge > 0.05) {
        this.handVfx.renderChargeRing(ctx, chargeAnchor, 48, this.domainCharge, chargeColor, chargeLabel);
      }

      // 6e. Eight-Handled Mahoraga Dharma Wheel (魔虚羅 / 法輪) — ALWAYS above the HEAD, never on hand or face!
      let headCrown = null;
      if (videoReady && coverTransform && (mahoragaSignDetected || this.mahoragaWheel.isActive())) {
        if (this.headTracker.state === 'idle') {
          void this.headTracker.ensureInit();
        }
        headCrown = this.headTracker.detectHeadCrown(this.video, nowMs, coverTransform);
      }
      this.mahoragaWheel.update(
        dt,
        mahoragaSignDetected,
        headCrown?.crownPos ?? null,
        headCrown?.headWidthPx ?? null,
        headCrown?.faceTopY ?? null,
        (isSummon) => this.audio.playMahoragaWheelClick(isSummon),
        this.width,
        this.height,
      );
      this.mahoragaWheel.render(ctx, this.width, this.height);
    }

    // 7. Debug landmarks ONLY when explicitly toggled ON (L key / Eye icon) — zero lines on hand by default!
    if (this.showLandmarks && this.analyzedHands.length > 0) {
      this.renderLandmarksDebug(ctx);
    }

    // 9. Full-screen Hollow Purple blast sequence (button/voice OR triggered by combining Red+Blue!)
    if (this.hollowPurpleActive) {
      this.sequencer.renderHollowPurple(ctx, hpElapsed);
    }

    // 9. Full-screen Black Flash impact overlay (suppressed while Domain Expansion is active!)
    if (this.blackFlashActive && !this.domainActive) {
      this.effects.renderBlackFlash(ctx, bfElapsed, this.blackFlashIntensity, this.blackFlashOrigin);
    }

    ctx.restore();

    if (nowMs - this.lastSnapshotMs >= 55) {
      this.lastSnapshotMs = nowMs;
      this.emitSnapshot(false);
    }
  };

  private renderLandmarksDebug(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const h of this.analyzedHands) {
      const pts = h.canvasPoints;
      const lineColor =
        h.gesture.label === 'SUKUNA_FIST'
          ? '#00f2ff'
          : h.gesture.label === 'INDEX_ONLY'
            ? h.screenSide === 'left'
              ? '#ff1e56'
              : '#00d4ff'
            : this.character === 'gojo'
              ? '#38bdf8'
              : '#fb7185';

      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (const [a, b] of HAND_CONNECTIONS) {
        const pa = pts[a];
        const pb = pts[b];
        if (!pa || !pb) continue;
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
      }
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]!;
        ctx.beginPath();
        ctx.arc(p.x, p.y, i === 0 ? 5 : 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      const wrist = pts[0]!;
      const labelX = Math.max(12, Math.min(this.width - 170, wrist.x + 10));
      const labelY = Math.max(60, Math.min(this.height - 155, wrist.y - 10));

      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillStyle = lineColor;
      ctx.fillText(
        `${h.screenSide.toUpperCase()} · ${h.gesture.label} (${Math.round(h.gesture.confidence * 100)}%)`,
        labelX,
        labelY,
      );

      // Live wrist-independent I / M / R / P finger-score bars for step-by-step tuning
      const boxW = 148;
      const boxH = 54;
      ctx.fillStyle = 'rgba(4, 8, 18, 0.78)';
      ctx.fillRect(labelX - 2, labelY + 6, boxW, boxH);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 1;
      ctx.strokeRect(labelX - 2, labelY + 6, boxW, boxH);

      h.gesture.fingerMetrics.forEach((fm, idx) => {
        const bx = labelX + 6 + idx * 35;
        const barTop = labelY + 12;
        const barH = 26;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.fillRect(bx, barTop, 16, barH);
        const fillH = Math.round(fm.score * barH);
        ctx.fillStyle =
          fm.score >= 0.48
            ? h.screenSide === 'left'
              ? '#ff4d6d'
              : '#38bdf8'
            : 'rgba(148, 163, 184, 0.65)';
        ctx.fillRect(bx, barTop + (barH - fillH), 16, fillH);
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(`${fm.name} ${Math.round(fm.pipAngleDeg)}°`, bx - 2, barTop + barH + 11);
      });
    }
    ctx.restore();
  }

  private emitSnapshot(force: boolean): void {
    const nowSec = performance.now() * 0.001;
    void force;
    this.onSnapshot({
      mode: this.mode,
      character: this.character,
      gesture: this.gesture,
      leftGesture: this.leftGesture,
      rightGesture: this.rightGesture,
      activeTechnique: this.activeTechnique,
      confidence: this.confidence,
      techniqueReady: this.confidence > 0.82 && this.gesture !== 'NEUTRAL',
      domainActive: this.domainActive,
      domainElapsed: this.domainActive ? nowSec - this.domainStartSec : 0,
      domainCharge: this.domainCharge,
      blackFlashActive: this.blackFlashActive,
      blackFlashFistActive: this.blackFlashFistActive,
      blackFlashCount: this.blackFlashCount,
      hollowPurpleActive: this.hollowPurpleActive,
      hollowPurpleElapsed: this.hollowPurpleActive ? nowSec - this.hollowPurpleStartSec : 0,
      mahoragaActive: this.mahoragaWheel.isActive(),
      mahoragaAdaptCount: this.mahoragaWheel.getAdaptCount(),
      handSpeed: Math.round(this.handSpeed),
      handCount: this.handCount,
      fps: Math.round(this.currentFps),
      particleCount: this.particles.particles.length,
      particleCap: this.particles.maxParticles,
      muted: this.audio.isMuted(),
      showLandmarks: this.showLandmarks,
      facingMode: this.facingMode,
      trackerState: this.handTracker.state,
      trackerMessage: this.handTracker.errorMessage,
      cameraError: this.cameraError,
      voiceSupported: this.voice.supported,
      voiceActive: this.voiceActive,
      voiceStatus: this.voiceStatus,
      lastVoiceCommand: this.lastVoiceCommand,
      lastEventBanner: this.bannerText,
    });
  }

  public dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
    this.voice.stop();
    this.handTracker.dispose();
    this.headTracker.dispose();
    this.handVfx.clear();
    stopCamera(this.video, this.stream);
    this.audio.dispose();
  }
}
