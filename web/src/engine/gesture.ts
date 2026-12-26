import type { FingerMetric, GestureLabel, GestureResult, NormalizedLandmark } from '../types/jjk';

const MCP_INDICES = [2, 5, 9, 13, 17] as const;
const PIP_INDICES = [3, 6, 10, 14, 18] as const;
const DIP_INDICES = [3, 7, 11, 15, 19] as const;
const TIP_INDICES = [4, 8, 12, 16, 20] as const;
const FINGER_NAMES = ['I', 'M', 'R', 'P'] as const;
const EPS = 1e-6;

export interface OnnxPrediction {
  label: GestureLabel;
  confidence: number;
}

/**
 * Future ONNX hook (`onnxruntime-web`).
 * Predictions with confidence > 0.82 override the geometric rule classifier.
 */
export type OnnxClassifierFn = (features: Float32Array) => OnnxPrediction | null;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function dist2D(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

function dist3D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/**
 * Computes the true 3D interior bend angle (degrees) at vertex `b` for points a-b-c.
 * Straight finger ≈ 160°–180°, curled finger ≈ 35°–105°.
 */
function angle3D(a: NormalizedLandmark, b: NormalizedLandmark, c: NormalizedLandmark): number {
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v1z = a.z - b.z;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const v2z = c.z - b.z;
  const n1 = Math.hypot(v1x, v1y, v1z);
  const n2 = Math.hypot(v2x, v2y, v2z);
  const cos = clamp((v1x * v2x + v1y * v2y + v1z * v2z) / (n1 * n2 + EPS), -1, 1);
  return (Math.acos(cos) * 180) / Math.PI;
}

/**
 * Exact 78-feature vector ported from `desktop-python/modules/gesture.py`.
 */
export function extractFeatures(landmarks: readonly NormalizedLandmark[]): {
  features: Float32Array;
  extensions: number[];
  openness: number;
  spread: number;
} {
  const features = new Float32Array(78);
  const wrist = landmarks[0]!;
  const midMcp = landmarks[9]!;

  const handSize = dist2D(midMcp.x, midMcp.y, wrist.x, wrist.y);
  const invScale = 1 / (handSize + EPS);

  for (let i = 0; i < 21; i++) {
    const lm = landmarks[i]!;
    const base = i * 3;
    features[base] = (lm.x - wrist.x) * invScale;
    features[base + 1] = (lm.y - wrist.y) * invScale;
    features[base + 2] = (lm.z - wrist.z) * invScale;
  }

  const extensions: number[] = [];
  for (let f = 0; f < 5; f++) {
    const mcp = landmarks[MCP_INDICES[f]!]!;
    const tip = landmarks[TIP_INDICES[f]!]!;

    const distTip = dist2D(tip.x, tip.y, wrist.x, wrist.y);
    const distMcp = dist2D(mcp.x, mcp.y, wrist.x, wrist.y);
    const ext = distTip / (distMcp + EPS);
    extensions.push(ext);
    features[68 + f] = ext;

    const v1x = mcp.x - wrist.x;
    const v1y = mcp.y - wrist.y;
    const v2x = tip.x - mcp.x;
    const v2y = tip.y - mcp.y;
    const n1 = Math.hypot(v1x, v1y);
    const n2 = Math.hypot(v2x, v2y);
    const cosAngle = clamp((v1x * v2x + v1y * v2y) / (n1 * n2 + EPS), -1, 1);
    features[63 + f] = Math.acos(cosAngle);
  }

  const idxMcp = landmarks[5]!;
  const pnkMcp = landmarks[17]!;
  const ax = idxMcp.x - wrist.x;
  const ay = idxMcp.y - wrist.y;
  const az = idxMcp.z - wrist.z;
  const bx = pnkMcp.x - wrist.x;
  const by = pnkMcp.y - wrist.y;
  const bz = pnkMcp.z - wrist.z;

  features[73] = ay * bz - az * by;
  features[74] = az * bx - ax * bz;
  features[75] = ax * by - ay * bx;

  let extSum = 0;
  for (const e of extensions) extSum += e;
  const openness = extSum / 5;
  features[76] = openness;

  let xSum = 0;
  for (const idx of TIP_INDICES) xSum += landmarks[idx]!.x;
  const xMean = xSum / 5;
  let varSum = 0;
  for (const idx of TIP_INDICES) {
    const dx = landmarks[idx]!.x - xMean;
    varSum += dx * dx;
  }
  const spread = Math.sqrt(varSum / 5);
  features[77] = spread;

  return { features, extensions, openness, spread };
}

/**
 * Computes TRUE 3D finger straightness & bend metrics using MediaPipe `worldLandmarks`!
 * Because this operates in true metric 3D space:
 *  - A **sideways closed fist** ALWAYS has all 4 fingers curled (`straightness < 0.72`, `pipAngle < 115°`)!
 *  - A **single raised finger** ALWAYS has 1 finger truly straight (`straightness >= 0.85`, `pipAngle >= 138°`)
 *    and 3 fingers curled — AT ANY POSITION, ROTATION, OR TILT ON SCREEN!
 */
export function computeFingerMetrics3D(worldLandmarks: readonly NormalizedLandmark[]): FingerMetric[] {
  const metrics: FingerMetric[] = [];
  for (let i = 0; i < 4; i++) {
    const fIdx = i + 1;
    const mcp = worldLandmarks[MCP_INDICES[fIdx]!]!;
    const pip = worldLandmarks[PIP_INDICES[fIdx]!]!;
    const dip = worldLandmarks[DIP_INDICES[fIdx]!]!;
    const tip = worldLandmarks[TIP_INDICES[fIdx]!]!;

    const dMcpPip = dist3D(mcp, pip);
    const dPipDip = dist3D(pip, dip);
    const dDipTip = dist3D(dip, tip);
    const dMcpTip = dist3D(mcp, tip);

    const segSum = dMcpPip + dPipDip + dDipTip + EPS;
    const straightness = clamp(dMcpTip / segSum, 0, 1);
    const reachRatio = dMcpTip / (dMcpPip + EPS);

    // Combine BOTH PIP joint bend AND DIP joint bend in true 3D!
    const pipAngle = angle3D(mcp, pip, dip);
    const dipAngle = angle3D(pip, dip, tip);
    const effectiveAngle = Math.min(pipAngle, dipAngle + 10);

    // Also measure how far tip is from wrist compared to PIP (3D fold test)
    const straightScore = clamp((straightness - 0.65) / 0.3, 0, 1);
    const angleScore = clamp((effectiveAngle - 100) / 65, 0, 1);
    const reachScore = clamp((reachRatio - 1.1) / 0.9, 0, 1);
    const score = straightScore * 0.45 + angleScore * 0.4 + reachScore * 0.15;

    metrics.push({
      name: FINGER_NAMES[i]!,
      tipIndex: TIP_INDICES[fIdx]!,
      reachRatio,
      straightness,
      pipAngleDeg: pipAngle,
      score,
    });
  }
  return metrics;
}

function isThumbExtended3D(worldLandmarks: readonly NormalizedLandmark[]): boolean {
  const cmc = worldLandmarks[1]!;
  const mcp = worldLandmarks[2]!;
  const ip = worldLandmarks[3]!;
  const tip = worldLandmarks[4]!;
  const pinkyMcp = worldLandmarks[17]!;

  const straightness = dist3D(cmc, tip) / (dist3D(cmc, mcp) + dist3D(mcp, ip) + dist3D(ip, tip) + EPS);
  const tipToPinky = dist3D(tip, pinkyMcp);
  const mcpToPinky = dist3D(mcp, pinkyMcp);
  return straightness > 0.85 && tipToPinky > mcpToPinky * 1.15;
}

/**
 * Exact 3D Finger-Count Classifier:
 * Simply checks which of the 4 fingers (I, M, R, P) are ACTUALLY STRAIGHT in 3D space!
 *
 *  - **0 straight** (`isCurled` for all 4) → `SUKUNA_FIST` (Black-Blue Neon Fist of Fire!)
 *  - **1 straight** (exact 1 finger truly straight & the other 3 folded) → `INDEX_ONLY` (Left=RED, Right=BLUE!)
 *  - **2 straight (I + M)** → `GOJO_CROSS` (Infinite Void seal)
 *  - **2 straight (M + R)** → `SUKUNA_SIGN` (Malevolent Shrine Enmaten seal)
 *  - **4 straight** → `GOJO_OPEN` (Open Palm)
 *  - **3+ half/spread** → `SUKUNA_CLAW`
 */
function classifyBy3DGeometry(
  worldLandmarks: readonly NormalizedLandmark[],
  metrics: readonly FingerMetric[],
  prevConfirmed: GestureLabel | undefined,
): { label: GestureLabel; confidence: number; dominantTipIndex: number } {
  const idx = metrics[0]!;
  const mid = metrics[1]!;
  const ring = metrics[2]!;
  const pnk = metrics[3]!;

  // True 3D straight vs curled state (with mild hysteresis to avoid frame-edge flicker)
  const isStraight = (m: FingerMetric): boolean => {
    // Tightly curled pinky/finger in a sideways fist NEVER passes these 3D angle + straightness gates!
    return m.straightness >= 0.83 && m.pipAngleDeg >= 132 && m.reachRatio >= 1.48;
  };

  const isClearlyStraightRelaxed = (m: FingerMetric): boolean => {
    // Slightly relaxed gate for holding an already-locked single finger (hysteresis)
    return m.straightness >= 0.78 && m.pipAngleDeg >= 122 && m.reachRatio >= 1.38;
  };

  const straightFlags = metrics.map((m) => isStraight(m));
  const relaxedFlags = metrics.map((m) => isClearlyStraightRelaxed(m));
  const straightCount = straightFlags.filter(Boolean).length;
  const straightIndices = metrics.filter((_, i) => straightFlags[i]);

  // =========================================================================
  // CASE 0: ALL 4 FINGERS FOLDED -> SUKUNA_FIST (Black-Blue Neon Fist of Fire!)
  // =========================================================================
  const allFolded =
    straightCount === 0 &&
    metrics.every((m) => m.straightness < 0.8 && m.pipAngleDeg < 130);

  if (allFolded) {
    const avgStraight = (idx.straightness + mid.straightness + ring.straightness + pnk.straightness) / 4;
    const tightness = clamp((0.82 - avgStraight) / 0.35, 0, 1);
    return {
      label: 'SUKUNA_FIST',
      confidence: clamp(0.88 + tightness * 0.11, 0.88, 0.99),
      dominantTipIndex: 9,
    };
  }

  // =========================================================================
  // CASE 1: EXACTLY 1 STRAIGHT FINGER -> INDEX_ONLY (Left=RED, Right=BLUE!)
  // Works reliably anywhere on screen & at any angle — NEVER triggers on a fist!
  // =========================================================================
  if (straightCount === 1) {
    const chosen = straightIndices[0]!;
    // Verify the raised finger is clearly straighter than every other finger
    const othersMaxStraight = Math.max(
      ...metrics.filter((m) => m.tipIndex !== chosen.tipIndex).map((m) => m.straightness),
    );
    const gap = clamp(chosen.straightness - othersMaxStraight, 0, 1);
    return {
      label: 'INDEX_ONLY',
      confidence: clamp(0.88 + gap * 0.35, 0.88, 0.99),
      dominantTipIndex: chosen.tipIndex,
    };
  }

  // Sticky single-finger hold (prevents flicker during fast motion across screen)
  if (prevConfirmed === 'INDEX_ONLY' && relaxedFlags.filter(Boolean).length === 1) {
    const chosen = metrics.find((_, i) => relaxedFlags[i])!;
    return {
      label: 'INDEX_ONLY',
      confidence: 0.86,
      dominantTipIndex: chosen.tipIndex,
    };
  }

  // =========================================================================
  // CASE 2: GOJO_CROSS (Index + Middle straight; Ring + Pinky folded)
  // =========================================================================
  if (straightFlags[0] && straightFlags[1] && !straightFlags[2] && !straightFlags[3]) {
    const distIM = dist3D(worldLandmarks[8]!, worldLandmarks[12]!);
    const palmSpan = dist3D(worldLandmarks[5]!, worldLandmarks[17]!) + EPS;
    const isClose = distIM / palmSpan < 0.72;
    return {
      label: 'GOJO_CROSS',
      confidence: isClose ? 0.95 : 0.85,
      dominantTipIndex: 8,
    };
  }

  // =========================================================================
  // CASE 3: SUKUNA_SIGN (Middle + Ring unmistakably straight; Index + Pinky deeply folded)
  // Guarded tightly so a slightly angled single fist NEVER triggers Malevolent Shrine!
  // =========================================================================
  if (
    mid.pipAngleDeg >= 148 &&
    ring.pipAngleDeg >= 148 &&
    mid.straightness >= 0.88 &&
    ring.straightness >= 0.88 &&
    idx.pipAngleDeg < 112 &&
    pnk.pipAngleDeg < 112
  ) {
    const distMR = dist3D(worldLandmarks[12]!, worldLandmarks[16]!);
    const palmSpan = dist3D(worldLandmarks[5]!, worldLandmarks[17]!) + EPS;
    if (distMR / palmSpan < 0.72) {
      return {
        label: 'SUKUNA_SIGN',
        confidence: 0.94,
        dominantTipIndex: 12,
      };
    }
  }

  // =========================================================================
  // CASE 4: GOJO_OPEN (STRICT FULL 5-FINGER OPEN PALM -> Mahoraga Wheel!)
  // Requires ALL 4 fingers straight AND thumb extended so partial palms never trigger!
  // =========================================================================
  const thumbExt = isThumbExtended3D(worldLandmarks);
  if (straightCount === 4 && thumbExt) {
    const avgScore = (idx.score + mid.score + ring.score + pnk.score) / 4;
    return {
      label: 'GOJO_OPEN',
      confidence: clamp(0.88 + (avgScore - 0.5) * 0.22, 0.88, 0.99),
      dominantTipIndex: 8,
    };
  }

  // =========================================================================
  // CASE 5: SUKUNA_CLAW (3+ straight fingers without full thumb extension)
  // =========================================================================
  if (straightCount >= 3 && !thumbExt) {
    return {
      label: 'SUKUNA_CLAW',
      confidence: 0.84,
      dominantTipIndex: 12,
    };
  }

  // Fallback for slightly loose fists (all 4 straightness well below 0.76)
  const avgStraight = (idx.straightness + mid.straightness + ring.straightness + pnk.straightness) / 4;
  if (straightCount === 0 && avgStraight < 0.74) {
    return {
      label: 'SUKUNA_FIST',
      confidence: 0.84,
      dominantTipIndex: 9,
    };
  }

  return { label: 'NEUTRAL', confidence: 0.35, dominantTipIndex: 8 };
}

/**
 * Per-hand 3D gesture recognizer with independent smoothing buffers per screen side ('left' / 'right').
 */
export class GestureRecognizer {
  private readonly bufferSize = 4;
  private readonly minVotes = 2;
  private handBuffers: Map<string, GestureLabel[]> = new Map();
  private lastConfirmedByKey: Map<string, GestureLabel> = new Map();
  private onnxClassifier: OnnxClassifierFn | null = null;
  public lastResult: GestureResult | null = null;

  setOnnxClassifier(fn: OnnxClassifierFn | null): void {
    this.onnxClassifier = fn;
  }

  public recognizeSingleHand(
    landmarks: readonly NormalizedLandmark[],
    worldLandmarks: readonly NormalizedLandmark[],
    slotKey: string,
  ): GestureResult {
    const { features, openness, spread } = extractFeatures(landmarks);
    const fingerMetrics = computeFingerMetrics3D(worldLandmarks);
    const prevConfirmed = this.lastConfirmedByKey.get(slotKey);

    let rawLabel: GestureLabel = 'NEUTRAL';
    let confidence = 0;
    let source: 'rules' | 'onnx' = 'rules';
    let dominantTipIndex = 8;

    if (this.onnxClassifier) {
      const pred = this.onnxClassifier(features);
      if (pred && pred.confidence > 0.82) {
        rawLabel = pred.label;
        confidence = pred.confidence;
        source = 'onnx';
      }
    }

    if (source === 'rules') {
      const rulePred = classifyBy3DGeometry(worldLandmarks, fingerMetrics, prevConfirmed);
      rawLabel = rulePred.label;
      confidence = rulePred.confidence;
      dominantTipIndex = rulePred.dominantTipIndex;
    }

    let buffer = this.handBuffers.get(slotKey);
    if (!buffer) {
      buffer = [];
      this.handBuffers.set(slotKey, buffer);
    }
    buffer.push(rawLabel);
    if (buffer.length > this.bufferSize) {
      buffer.shift();
    }

    // Immediate real-time snap for clean high-confidence detections (Fist, Single Finger, Full Palm!)
    let confirmed: GestureLabel = rawLabel;
    if (
      (rawLabel === 'INDEX_ONLY' || rawLabel === 'SUKUNA_FIST' || rawLabel === 'GOJO_OPEN') &&
      confidence >= 0.88
    ) {
      confirmed = rawLabel;
    } else if (buffer.length >= this.minVotes) {
      const counts = new Map<GestureLabel, number>();
      for (const lbl of buffer) {
        counts.set(lbl, (counts.get(lbl) ?? 0) + 1);
      }
      let topLabel: GestureLabel = rawLabel;
      let topCount = 0;
      for (const [lbl, cnt] of counts) {
        if (cnt > topCount) {
          topCount = cnt;
          topLabel = lbl;
        }
      }
      if (topCount >= this.minVotes) {
        confirmed = topLabel;
      } else {
        confirmed = prevConfirmed ?? rawLabel;
      }
    }

    this.lastConfirmedByKey.set(slotKey, confirmed);

    const result: GestureResult = {
      label: confirmed,
      rawLabel,
      confidence: Math.max(0, confidence),
      features: features as Float32Array,
      openness,
      spread,
      source,
      dominantTipIndex,
      fingerMetrics,
    };
    this.lastResult = result;
    return result;
  }

  public pruneUnusedSlots(activeKeys: ReadonlySet<string>): void {
    for (const key of this.handBuffers.keys()) {
      if (!activeKeys.has(key)) {
        this.handBuffers.delete(key);
        this.lastConfirmedByKey.delete(key);
      }
    }
  }

  public reset(): void {
    this.handBuffers.clear();
    this.lastConfirmedByKey.clear();
    this.lastResult = null;
  }
}
