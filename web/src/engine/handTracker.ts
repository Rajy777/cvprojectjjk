import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { NormalizedLandmark } from '../types/jjk';

const TASKS_VISION_VERSION = '0.10.21';
const WASM_CDN_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VISION_VERSION}/wasm`;
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export const HAND_CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export interface TrackedHandResult {
  landmarks: NormalizedLandmark[];
  /** Metric 3D palm-centered landmarks — immune to sideways fist & perspective distortion! */
  worldLandmarks: NormalizedLandmark[];
  handedness: 'Left' | 'Right';
}

export class HandTrackerService {
  private landmarker: HandLandmarker | null = null;
  private loadingPromise: Promise<void> | null = null;
  private lastVideoTime = -1;
  private cachedHands: TrackedHandResult[] = [];
  public state: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
  public errorMessage: string | null = null;

  async init(): Promise<void> {
    if (this.state === 'ready') return;
    if (this.loadingPromise) return this.loadingPromise;

    this.state = 'loading';
    this.errorMessage = null;

    this.loadingPromise = (async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(WASM_CDN_URL);
        // Tuned to 0.40 confidence for reliable webcam & dim indoor lighting tracking
        const baseConfig = {
          runningMode: 'VIDEO' as const,
          numHands: 2,
          minHandDetectionConfidence: 0.4,
          minHandPresenceConfidence: 0.4,
          minTrackingConfidence: 0.4,
        };

        try {
          this.landmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: MODEL_URL,
              delegate: 'GPU',
            },
            ...baseConfig,
          });
        } catch {
          // Graceful CPU fallback when WebGL GPU delegate is unavailable
          this.landmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: MODEL_URL,
              delegate: 'CPU',
            },
            ...baseConfig,
          });
        }
        this.state = 'ready';
      } catch (err) {
        this.state = 'error';
        this.errorMessage =
          err instanceof Error
            ? err.message
            : 'Hand tracking model failed to load. Touch controls remain active.';
        this.landmarker = null;
      } finally {
        this.loadingPromise = null;
      }
    })();

    return this.loadingPromise;
  }

  detect(video: HTMLVideoElement, timestampMs: number): TrackedHandResult[] {
    if (!this.landmarker || video.readyState < 2 || video.videoWidth === 0) {
      return [];
    }

    if (video.currentTime === this.lastVideoTime) {
      return this.cachedHands;
    }
    this.lastVideoTime = video.currentTime;

    try {
      const result = this.landmarker.detectForVideo(video, timestampMs);
      const hands: TrackedHandResult[] = [];

      for (let i = 0; i < result.landmarks.length && i < 2; i++) {
        const lmList = result.landmarks[i];
        if (!lmList || lmList.length < 21) continue;
        const wList = result.worldLandmarks?.[i];
        const handedCategory = result.handedness[i]?.[0]?.categoryName;
        const handedness: 'Left' | 'Right' = handedCategory === 'Left' ? 'Left' : 'Right';
        hands.push({
          landmarks: lmList.map((lm) => ({ x: lm.x, y: lm.y, z: lm.z })),
          worldLandmarks:
            wList && wList.length >= 21
              ? wList.map((lm) => ({ x: lm.x, y: lm.y, z: lm.z }))
              : lmList.map((lm) => ({ x: lm.x, y: lm.y, z: lm.z })),
          handedness,
        });
      }

      this.cachedHands = hands;
      return hands;
    } catch {
      return this.cachedHands;
    }
  }

  dispose(): void {
    try {
      this.landmarker?.close();
    } catch {
      // ignore close errors on disposed runtime
    }
    this.landmarker = null;
    this.cachedHands = [];
    this.lastVideoTime = -1;
    this.state = 'idle';
  }
}
