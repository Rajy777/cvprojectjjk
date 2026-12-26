import { FaceDetector, FilesetResolver } from '@mediapipe/tasks-vision';
import type { CoverTransform, Point2D } from '../types/jjk';

const TASKS_VISION_VERSION = '0.10.21';
const WASM_CDN_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VISION_VERSION}/wasm`;
const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

export interface HeadCrownResult {
  /** Canvas position clearly ABOVE the top of the user's head/hair (never on face!) */
  crownPos: Point2D;
  /** Estimated head width in canvas pixels for natural halo scaling */
  headWidthPx: number;
  /** Top boundary of forehead in canvas pixels so the wheel bottom edge stays clear of face */
  faceTopY: number;
}

/**
 * Lightweight local head tracker using BlazeFace (`@mediapipe/tasks-vision`).
 * Lazily initialized & only invoked when Mahoraga Wheel needs head placement,
 * keeping FPS crisp and keeping 100% of frames strictly on-device.
 */
export class HeadTrackerService {
  private detector: FaceDetector | null = null;
  private loadingPromise: Promise<void> | null = null;
  private lastVideoTime = -1;
  private smoothedCrown: Point2D | null = null;
  private smoothedWidth = 140;
  private cachedResult: HeadCrownResult | null = null;
  public state: 'idle' | 'loading' | 'ready' | 'error' = 'idle';

  public async ensureInit(): Promise<void> {
    if (this.state === 'ready' || this.state === 'error') return;
    if (this.loadingPromise) return this.loadingPromise;

    this.state = 'loading';
    this.loadingPromise = (async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(WASM_CDN_URL);
        try {
          this.detector = await FaceDetector.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: FACE_MODEL_URL,
              delegate: 'GPU',
            },
            runningMode: 'VIDEO',
            minDetectionConfidence: 0.4,
          });
        } catch {
          this.detector = await FaceDetector.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: FACE_MODEL_URL,
              delegate: 'CPU',
            },
            runningMode: 'VIDEO',
            minDetectionConfidence: 0.4,
          });
        }
        this.state = 'ready';
      } catch {
        this.state = 'error';
        this.detector = null;
      } finally {
        this.loadingPromise = null;
      }
    })();

    return this.loadingPromise;
  }

  public detectHeadCrown(
    video: HTMLVideoElement,
    timestampMs: number,
    coverTransform: CoverTransform,
  ): HeadCrownResult | null {
    if (!this.detector || video.readyState < 2 || video.videoWidth === 0) {
      return this.cachedResult;
    }

    if (video.currentTime === this.lastVideoTime) {
      return this.cachedResult;
    }
    this.lastVideoTime = video.currentTime;

    try {
      const result = this.detector.detectForVideo(video, timestampMs);
      const det = result.detections?.[0];
      const bb = det?.boundingBox;
      if (!bb || bb.width <= 0 || bb.height <= 0) {
        return this.cachedResult;
      }

      // Convert raw video pixel bounding box into exact object-cover mirrored canvas coordinates
      const scaleX = coverTransform.drawWidth / video.videoWidth;
      const scaleY = coverTransform.drawHeight / video.videoHeight;

      const rawCenterX = (bb.originX + bb.width * 0.5) * scaleX;
      const canvasCenterX = coverTransform.mirror
        ? coverTransform.offsetX + (coverTransform.drawWidth - rawCenterX)
        : coverTransform.offsetX + rawCenterX;

      const faceTopY = coverTransform.offsetY + bb.originY * scaleY;
      const headWidthPx = bb.width * scaleX;
      const faceHeightPx = bb.height * scaleY;

      // Place wheel center well ABOVE the forehead / top of hair so it hovers like a halo
      // and NEVER covers eyes, nose, or face!
      const rawCrownY = faceTopY - faceHeightPx * 0.58;

      if (!this.smoothedCrown) {
        this.smoothedCrown = { x: canvasCenterX, y: rawCrownY };
        this.smoothedWidth = headWidthPx;
      } else {
        this.smoothedCrown = {
          x: this.smoothedCrown.x * 0.25 + canvasCenterX * 0.75,
          y: this.smoothedCrown.y * 0.25 + rawCrownY * 0.75,
        };
        this.smoothedWidth = this.smoothedWidth * 0.3 + headWidthPx * 0.7;
      }

      this.cachedResult = {
        crownPos: { ...this.smoothedCrown },
        headWidthPx: this.smoothedWidth,
        faceTopY,
      };
      return this.cachedResult;
    } catch {
      return this.cachedResult;
    }
  }

  public dispose(): void {
    try {
      this.detector?.close();
    } catch {
      // ignore close errors
    }
    this.detector = null;
    this.cachedResult = null;
    this.smoothedCrown = null;
    this.state = 'idle';
  }
}
