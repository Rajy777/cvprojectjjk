import type { BlackFlashTrigger, Point2D } from '../types/jjk';

const BASELINE_WIDTH = 1280;
const BASELINE_HEIGHT = 720;
const BASELINE_DIAG = Math.hypot(BASELINE_WIDTH, BASELINE_HEIGHT);

const POS_HISTORY_LEN = 12;
const VEL_HISTORY_LEN = 8;

const BF_SPEED_THRESHOLD = 900; // px/s on 1280x720 baseline
const BF_ACCEL_THRESHOLD = 4000; // px/s^2 on 1280x720 baseline
const BF_ANGLE_THRESHOLD_DEG = 110; // direction shift vs 4 frames prior
const BF_COOLDOWN_SEC = 1.2;
const THRUST_SPEED_THRESHOLD = 600; // px/s baseline

interface TimedPoint {
  pos: Point2D;
  timeSec: number;
}

interface VelocitySample {
  vx: number;
  vy: number;
  mag: number;
}

export class HandTracker {
  public posHistory: TimedPoint[] = [];
  public velocityHistory: VelocitySample[] = [];
  public lastSpeed = 0;

  update(canvasPos: Point2D, timeSec: number, scaleFactor: number): {
    speed: number;
    accel: number;
    triggered: boolean;
    intensity: number;
  } {
    let speed = 0;
    let accel = 0;
    let triggered = false;
    let intensity = 0;

    if (this.posHistory.length > 0) {
      const prev = this.posHistory[this.posHistory.length - 1]!;
      const dt = timeSec - prev.timeSec;

      if (dt > 0.001 && dt < 0.25) {
        // Normalize raw pixel displacement against the 1280x720 desktop baseline
        // so phone portrait/compact canvases trigger Black Flash as reliably as webcams.
        const vx = ((canvasPos.x - prev.pos.x) / dt) * scaleFactor;
        const vy = ((canvasPos.y - prev.pos.y) / dt) * scaleFactor;
        speed = Math.hypot(vx, vy);

        this.velocityHistory.push({ vx, vy, mag: speed });
        if (this.velocityHistory.length > VEL_HISTORY_LEN) {
          this.velocityHistory.shift();
        }

        if (this.velocityHistory.length > 1) {
          const prevVel = this.velocityHistory[this.velocityHistory.length - 2]!;
          const ax = (vx - prevVel.vx) / dt;
          const ay = (vy - prevVel.vy) / dt;
          accel = Math.hypot(ax, ay);

          if (this.checkDirectionShift(speed, accel)) {
            triggered = true;
            intensity = Math.min(1, speed / 2500) * Math.min(1, accel / 8000);
            intensity = Math.max(0.45, Math.min(1, intensity));
          }
        }
      }
    }

    this.lastSpeed = speed;
    this.posHistory.push({ pos: { x: canvasPos.x, y: canvasPos.y }, timeSec });
    if (this.posHistory.length > POS_HISTORY_LEN) {
      this.posHistory.shift();
    }

    return { speed, accel, triggered, intensity };
  }

  private checkDirectionShift(speed: number, accel: number): boolean {
    if (speed < BF_SPEED_THRESHOLD || accel < BF_ACCEL_THRESHOLD) {
      return false;
    }
    if (this.velocityHistory.length < 4) {
      return false;
    }

    const curr = this.velocityHistory[this.velocityHistory.length - 1]!;
    const prev = this.velocityHistory[this.velocityHistory.length - 4]!;
    if (curr.mag <= 0 || prev.mag <= 0) {
      return false;
    }

    const cosTheta = Math.max(
      -1,
      Math.min(1, (curr.vx * prev.vx + curr.vy * prev.vy) / (curr.mag * prev.mag)),
    );
    const angleDeg = (Math.acos(cosTheta) * 180) / Math.PI;
    return angleDeg >= BF_ANGLE_THRESHOLD_DEG;
  }

  isThrusting(): boolean {
    return this.lastSpeed > THRUST_SPEED_THRESHOLD;
  }

  getMotionTrail(n = 8): Point2D[] {
    const start = Math.max(0, this.posHistory.length - n);
    return this.posHistory.slice(start).map((item) => item.pos);
  }

  reset(): void {
    this.posHistory = [];
    this.velocityHistory = [];
    this.lastSpeed = 0;
  }
}

export class MotionTracker {
  public readonly hands: [HandTracker, HandTracker] = [new HandTracker(), new HandTracker()];
  private lastBlackFlashTime = -Infinity;

  update(
    wristsCanvas: readonly (Point2D | null)[],
    canvasWidth: number,
    canvasHeight: number,
    timeSec: number,
  ): { triggers: BlackFlashTrigger[]; maxSpeed: number; thrusting: boolean } {
    const diag = Math.hypot(canvasWidth, canvasHeight);
    const scaleFactor = diag > 0 ? BASELINE_DIAG / diag : 1;

    const triggers: BlackFlashTrigger[] = [];
    let maxSpeed = 0;
    let thrusting = false;

    for (let i = 0; i < 2; i++) {
      const wrist = wristsCanvas[i];
      if (!wrist) {
        this.hands[i]!.lastSpeed *= 0.85;
        continue;
      }

      const res = this.hands[i]!.update(wrist, timeSec, scaleFactor);
      if (res.speed > maxSpeed) maxSpeed = res.speed;
      if (this.hands[i]!.isThrusting()) thrusting = true;

      if (res.triggered && timeSec - this.lastBlackFlashTime >= BF_COOLDOWN_SEC) {
        this.lastBlackFlashTime = timeSec;
        triggers.push({
          handIndex: i,
          pos: wrist,
          intensity: res.intensity,
        });
      }
    }

    return { triggers, maxSpeed, thrusting };
  }

  getMotionTrail(handIndex: number, n = 8): Point2D[] {
    const tracker = this.hands[handIndex];
    return tracker ? tracker.getMotionTrail(n) : [];
  }

  canTriggerBlackFlash(timeSec: number): boolean {
    return timeSec - this.lastBlackFlashTime >= BF_COOLDOWN_SEC;
  }

  markBlackFlashTriggered(timeSec: number): void {
    this.lastBlackFlashTime = timeSec;
  }

  reset(): void {
    this.hands[0].reset();
    this.hands[1].reset();
    this.lastBlackFlashTime = -Infinity;
  }
}
