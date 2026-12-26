export type CharacterMode = 'gojo' | 'sukuna';

export type GestureLabel =
  | 'GOJO_OPEN'
  | 'GOJO_CROSS'
  | 'INDEX_ONLY'
  | 'SUKUNA_FIST'
  | 'SUKUNA_CLAW'
  | 'SUKUNA_SIGN'
  | 'MAHORAGA_SIGN'
  | 'NEUTRAL';

export type VoiceEvent =
  | 'DOMAIN_EXPANSION'
  | 'GOJO_DOMAIN'
  | 'SUKUNA_DOMAIN'
  | 'BLACK_FLASH'
  | 'SWITCH_GOJO'
  | 'SWITCH_SUKUNA'
  | 'HOLLOW_PURPLE';

export type ExperienceMode = 'idle' | 'camera' | 'touch';

export type CameraFacing = 'user' | 'environment';

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface FingerMetric {
  name: 'I' | 'M' | 'R' | 'P';
  tipIndex: number;
  reachRatio: number; // dist(mcp, tip) / dist(mcp, pip) — wrist-independent!
  straightness: number; // dist(mcp, tip) / sum(segment lengths) — 1.0 straight, <0.72 curled!
  pipAngleDeg: number; // bend angle at PIP joint (straight ~170°, curled ~50°)
  score: number; // 0..1 straightness score
}

export interface GestureResult {
  label: GestureLabel;
  rawLabel: GestureLabel;
  confidence: number;
  features: Float32Array;
  openness: number;
  spread: number;
  source: 'rules' | 'onnx';
  dominantTipIndex: number; // landmark index of the raised single finger (default 8)
  fingerMetrics: FingerMetric[];
}

export interface PerHandAnalysis {
  handIndex: number;
  landmarks: NormalizedLandmark[];
  canvasPoints: Point2D[];
  handedness: 'Left' | 'Right';
  /** Screen side taking mirroring into account: 'left' or 'right' */
  screenSide: 'left' | 'right';
  gesture: GestureResult;
  handSizePx: number;
  wristCanvas: Point2D;
  palmCenterCanvas: Point2D;
  indexTipCanvas: Point2D;
  dominantTipCanvas: Point2D;
  middleTipCanvas: Point2D;
  fistCenterCanvas: Point2D;
}

export interface BlackFlashTrigger {
  handIndex: number;
  pos: Point2D;
  intensity: number;
}

export interface EngineSnapshot {
  mode: ExperienceMode;
  character: CharacterMode;
  gesture: GestureLabel;
  leftGesture: GestureLabel;
  rightGesture: GestureLabel;
  activeTechnique: string | null;
  confidence: number;
  techniqueReady: boolean;
  domainActive: boolean;
  domainElapsed: number;
  domainCharge: number; // 0..1 while holding Infinite Void / Malevolent Shrine sign
  blackFlashActive: boolean;
  blackFlashFistActive: boolean;
  blackFlashCount: number;
  hollowPurpleActive: boolean;
  hollowPurpleElapsed: number;
  mahoragaActive: boolean;
  mahoragaAdaptCount: number;
  handSpeed: number;
  handCount: number;
  fps: number;
  particleCount: number;
  particleCap: number;
  muted: boolean;
  showLandmarks: boolean;
  facingMode: CameraFacing;
  trackerState: 'idle' | 'loading' | 'ready' | 'error';
  trackerMessage: string | null;
  cameraError: string | null;
  voiceSupported: boolean;
  voiceActive: boolean;
  voiceStatus: string | null;
  lastVoiceCommand: string | null;
  lastEventBanner: string | null;
}

export interface CoverTransform {
  drawWidth: number;
  drawHeight: number;
  offsetX: number;
  offsetY: number;
  mirror: boolean;
}
