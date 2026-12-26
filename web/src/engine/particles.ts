import type { Point2D } from '../types/jjk';

export type ParticleType = 'orb' | 'spark' | 'dust' | 'curse_energy';

export interface Particle {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  life: number;
  decayRate: number;
  color: string;
  size: number;
  type: ParticleType;
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function randGauss(sigma: number): number {
  const u1 = Math.max(1e-7, Math.random());
  const u2 = Math.random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * sigma;
}

/**
 * Port of `desktop-python/modules/particle.py` with dynamic mobile/FPS particle capping.
 * Desktop cap: 500 | Mobile or low-FPS cap: 180-250.
 */
export class ParticleSystem {
  public particles: Particle[] = [];
  public maxParticles: number;

  constructor(maxParticles = 500) {
    this.maxParticles = maxParticles;
  }

  public setCap(cap: number): void {
    this.maxParticles = Math.max(120, Math.min(500, Math.round(cap)));
    if (this.particles.length > this.maxParticles) {
      this.particles.splice(0, this.particles.length - this.maxParticles);
    }
  }

  public emit(
    origin: Point2D,
    count: number,
    velRange: readonly [number, number, number, number],
    color: string,
    type: ParticleType,
    spread = 1.0,
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) {
        this.particles.shift();
      }
      const vx = randRange(velRange[0], velRange[1]) + randGauss(spread);
      const vy = randRange(velRange[2], velRange[3]) + randGauss(spread);
      const life = randRange(0.6, 1.0);
      const decayRate = randRange(0.5, 1.5);
      const size = type === 'orb' ? randRange(3, 8) : randRange(1.2, 4.2);

      this.particles.push({
        x: origin.x,
        y: origin.y,
        prevX: origin.x,
        prevY: origin.y,
        vx,
        vy,
        life,
        decayRate,
        color,
        size,
        type,
      });
    }
  }

  public update(dt: number): void {
    const alive: Particle[] = [];
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i]!;
      p.prevX = p.x;
      p.prevY = p.y;

      if (p.type === 'spark') {
        p.vy += 200 * dt;
      } else if (p.type === 'dust') {
        p.vy += 500 * dt;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= p.decayRate * dt;

      if (p.life > 0) {
        alive.push(p);
      }
    }
    this.particles = alive;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (this.particles.length === 0) return;
    ctx.save();

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i]!;
      const alpha = Math.max(0, Math.min(1, p.life)) * 0.78;
      ctx.globalAlpha = alpha;

      if (p.type === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, p.size * 0.85);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.prevX, p.prevY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }

      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /** Gojo preset: blue/white orbs drifting upward (BGR 255,200,100 -> RGB 100,200,255) */
  public emitGojoParticles(origin: Point2D, count = 8): void {
    this.emit(origin, count, [-55, 55, -155, -50], 'rgb(100, 200, 255)', 'orb', 10);
  }

  /** Sukuna preset: crimson sparks bursting outward (BGR 0,0,180 -> RGB 180,0,0) */
  public emitSukunaParticles(origin: Point2D, count = 12): void {
    this.emit(origin, count, [-300, 300, -300, 300], 'rgb(215, 28, 38)', 'spark', 15);
  }

  /** Black Flash preset: high-velocity white/crimson sparks */
  public emitBlackFlash(origin: Point2D, intensity = 1.0): void {
    const clamped = Math.max(0.4, Math.min(1.5, intensity));
    const whiteCount = Math.round(22 * clamped);
    const crimsonCount = Math.round(14 * clamped);
    this.emit(origin, whiteCount, [-800, 800, -800, 800], 'rgb(255, 255, 255)', 'spark', 25);
    this.emit(origin, crimsonCount, [-650, 650, -650, 650], 'rgb(255, 36, 68)', 'spark', 20);
  }

  /** Hollow Purple convergence/blast burst */
  public emitHollowPurple(origin: Point2D, count = 18): void {
    this.emit(origin, count, [-420, 420, -420, 420], 'rgb(188, 92, 255)', 'orb', 18);
    this.emit(origin, Math.round(count * 0.6), [-580, 580, -580, 580], 'rgb(245, 210, 255)', 'spark', 16);
  }

  public clear(): void {
    this.particles = [];
  }
}
