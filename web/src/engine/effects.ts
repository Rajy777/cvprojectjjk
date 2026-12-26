import type { CharacterMode, Point2D } from '../types/jjk';

interface StarPoint {
  x: number;
  y: number;
  r: number;
  phase: number;
}

interface LightningBolt {
  points: Point2D[];
  color: string;
  width: number;
}

/**
 * Port of `desktop-python/modules/effects.py`.
 * Precomputes offscreen star field (120 stars) and vignette masks,
 * regenerating strictly on canvas resize.
 */
export class EffectsEngine {
  public width = 0;
  public height = 0;
  private stars: StarPoint[] = [];
  private standardVignette: HTMLCanvasElement | null = null;
  private heavyVignette: HTMLCanvasElement | null = null;
  private cosmicBackdrop: HTMLCanvasElement | null = null;
  private cachedBolts: LightningBolt[] = [];
  private lastBoltRefresh = -1;

  public resize(width: number, height: number): void {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    if (w === this.width && h === this.height && this.standardVignette) {
      return;
    }

    this.width = w;
    this.height = h;

    // 120-star field matching effects.py
    this.stars = Array.from({ length: 120 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() > 0.72 ? 1.8 : 1.0,
      phase: Math.random() * Math.PI * 2,
    }));

    this.standardVignette = this.buildVignetteCanvas(w, h, 0.45, 0.62);
    this.heavyVignette = this.buildVignetteCanvas(w, h, 0.3, 0.85);
    this.cosmicBackdrop = this.buildCosmicBackdrop(w, h);
  }

  private buildVignetteCanvas(
    w: number,
    h: number,
    sigmaScale: number,
    edgeOpacity: number,
  ): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    const cx = w * 0.5;
    const cy = h * 0.5;
    const innerR = Math.min(w, h) * sigmaScale * 0.5;
    const outerR = Math.hypot(cx, cy) * 1.05;

    const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(0.55, `rgba(0, 0, 0, ${(edgeOpacity * 0.38).toFixed(3)})`);
    grad.addColorStop(1, `rgba(0, 0, 0, ${edgeOpacity.toFixed(3)})`);

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    return canvas;
  }

  private buildCosmicBackdrop(w: number, h: number): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    const base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, '#04060d');
    base.addColorStop(0.52, '#070b17');
    base.addColorStop(1, '#040509');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    // Subtle deep nebula glow
    const neb = ctx.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, Math.max(w, h) * 0.65);
    neb.addColorStop(0, 'rgba(30, 58, 138, 0.22)');
    neb.addColorStop(0.55, 'rgba(15, 23, 42, 0.08)');
    neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, w, h);

    return canvas;
  }

  /**
   * Dark cosmic backdrop rendered when camera is off/denied (Touch-Only Mode).
   */
  public renderCosmicBackdrop(
    ctx: CanvasRenderingContext2D,
    character: CharacterMode,
    timeSec: number,
  ): void {
    if (this.cosmicBackdrop) {
      ctx.drawImage(this.cosmicBackdrop, 0, 0, this.width, this.height);
    } else {
      ctx.fillStyle = '#05070e';
      ctx.fillRect(0, 0, this.width, this.height);
    }

    const cx = this.width * 0.5;
    const cy = this.height * 0.46;
    const pulse = 0.88 + Math.sin(timeSec * 1.4) * 0.12;
    const maxR = Math.min(this.width, this.height) * 0.58;

    ctx.save();
    const aura = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR * pulse);
    if (character === 'gojo') {
      aura.addColorStop(0, 'rgba(56, 189, 248, 0.20)');
      aura.addColorStop(0.45, 'rgba(30, 64, 175, 0.14)');
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      aura.addColorStop(0, 'rgba(220, 38, 38, 0.22)');
      aura.addColorStop(0.45, 'rgba(127, 29, 29, 0.15)');
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    }
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle geometric infinity / shrine ring motif
    ctx.strokeStyle =
      character === 'gojo' ? 'rgba(96, 200, 255, 0.12)' : 'rgba(248, 113, 113, 0.12)';
    ctx.lineWidth = 1.25;
    const ringR = Math.min(this.width, this.height) * 0.28;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR * (0.96 + Math.sin(timeSec * 0.8) * 0.04), 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([8, 12]);
    ctx.beginPath();
    ctx.arc(cx, cy, ringR * 1.32, timeSec * 0.12, timeSec * 0.12 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Ambient twinkling 120-star field
    this.renderStars(ctx, timeSec, 0.65);
    ctx.restore();
  }

  public renderStars(ctx: CanvasRenderingContext2D, timeSec: number, alphaScale = 1): void {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i]!;
      const twinkle = 0.45 + 0.55 * Math.sin(timeSec * 2.1 + s.phase);
      if (twinkle < 0.18) continue;
      ctx.globalAlpha = twinkle * alphaScale;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Subtle ambient Infinite Void overlay (matching main.py 20% blend of Gojo void).
   */
  public applyAmbientInfiniteVoid(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    intensity = 0.28,
  ): void {
    const cx = this.width * 0.5;
    const cy = this.height * 0.5;

    ctx.save();
    // Blue desaturation tint (BGR 200,0,30 -> RGB 30,0,200)
    ctx.fillStyle = `rgba(22, 62, 198, ${(0.36 * intensity).toFixed(3)})`;
    ctx.fillRect(0, 0, this.width, this.height);

    // Central glow
    const glowR = Math.min(this.width, this.height) * 0.42;
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR);
    glow.addColorStop(0, `rgba(220, 245, 255, ${(0.24 * intensity).toFixed(3)})`);
    glow.addColorStop(0.35, `rgba(56, 189, 248, ${(0.12 * intensity).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, this.width, this.height);

    // Twinkling stars
    this.renderStars(ctx, timeSec, 0.55 * Math.min(1, intensity * 2.2));

    // Standard vignette mask
    if (this.standardVignette) {
      ctx.globalAlpha = 0.72;
      ctx.drawImage(this.standardVignette, 0, 0, this.width, this.height);
    }
    ctx.restore();
  }

  /**
   * Subtle ambient Malevolent Shrine overlay (crimson aura + heavy vignette + edge flicker).
   */
  public applyAmbientMalevolentShrine(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    intensity = 0.34,
  ): void {
    ctx.save();
    // Red aura (BGR 0,0,180 -> RGB 180,0,0)
    ctx.fillStyle = `rgba(180, 10, 18, ${(0.38 * intensity).toFixed(3)})`;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle chromatic edge strips mimicking ±3px R/B shift without slow getImageData
    const edgeAlpha = 0.08 + Math.sin(timeSec * 8) * 0.02;
    ctx.fillStyle = `rgba(255, 0, 32, ${edgeAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, 4, this.height);
    ctx.fillStyle = `rgba(0, 140, 255, ${(edgeAlpha * 0.7).toFixed(3)})`;
    ctx.fillRect(this.width - 4, 0, 4, this.height);

    // Heavy vignette mask (mask^1.6)
    if (this.heavyVignette) {
      ctx.globalAlpha = 0.86;
      ctx.drawImage(this.heavyVignette, 0, 0, this.width, this.height);
    }
    ctx.restore();
  }

  /**
   * MAPPA-inspired Black Flash (0.35s VFX):
   *  - < 0.055s: stark white-on-black negative impact frame + converging manga speed lines
   *  - 0.055-0.16s: pitch-black spatial tear ringed in blazing crimson & white + branching lightning
   *  - 0.16-0.35s: twin expanding shockwave rings + crackling bolts + "BLACK FLASH" impact stamp
   */
  public renderBlackFlash(
    ctx: CanvasRenderingContext2D,
    t: number,
    intensity: number,
    origin: Point2D,
  ): { shakeX: number; shakeY: number } {
    const duration = 0.35;
    const clampedT = Math.max(0, Math.min(duration, t));
    const scale = Math.min(this.width, this.height) / 720;

    const shakeMag = (1 - clampedT / duration) * 22 * Math.max(0.65, intensity);
    const shakeX = (Math.random() - 0.5) * 2 * shakeMag;
    const shakeY = (Math.random() - 0.5) * 2 * shakeMag;

    ctx.save();

    if (Math.floor(clampedT * 32) !== this.lastBoltRefresh) {
      this.lastBoltRefresh = Math.floor(clampedT * 32);
      this.cachedBolts = this.generateLightningBolts(origin, 9, 180 * scale, 560 * scale);
    }

    if (clampedT < 0.055) {
      // Phase 1: Stark anime negative impact cut with converging radial lines!
      ctx.fillStyle = clampedT < 0.025 ? 'rgba(255, 255, 255, 0.96)' : 'rgba(6, 0, 4, 0.92)';
      ctx.fillRect(0, 0, this.width, this.height);

      const lineColor = clampedT < 0.025 ? '#050004' : '#ff1e3c';
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 3.2 * scale;
      const maxLen = Math.hypot(this.width, this.height);
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        const rIn = (40 + (i % 3) * 35) * scale;
        ctx.beginPath();
        ctx.moveTo(origin.x + Math.cos(a) * rIn, origin.y + Math.sin(a) * rIn);
        ctx.lineTo(origin.x + Math.cos(a) * maxLen, origin.y + Math.sin(a) * maxLen);
        ctx.stroke();
      }
    } else if (clampedT < 0.16) {
      // Phase 2: Black/crimson spatial distortion tear
      ctx.fillStyle = 'rgba(8, 0, 4, 0.62)';
      ctx.fillRect(0, 0, this.width, this.height);
      const radial = ctx.createRadialGradient(
        origin.x,
        origin.y,
        0,
        origin.x,
        origin.y,
        340 * scale,
      );
      radial.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      radial.addColorStop(0.24, 'rgba(255, 28, 60, 0.8)');
      radial.addColorStop(0.58, 'rgba(0, 0, 0, 0.92)');
      radial.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, this.width, this.height);
    } else {
      // Phase 3: Twin razor shockwave rings
      const p = (clampedT - 0.16) / 0.19;
      const radius = p * 420 * scale;
      const alpha = Math.max(0, 1 - p);

      ctx.strokeStyle = `rgba(255, 38, 68, ${alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(2, 9 * alpha);
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.9).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, 3.5 * alpha);
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, radius * 0.64, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Thick black-core + crimson-glow + white-hot jagged spatial lightning bolts
    const boltAlpha = Math.max(0, 1 - clampedT / duration);
    for (const bolt of this.cachedBolts) {
      if (bolt.points.length < 2) continue;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.globalAlpha = boltAlpha;

      // Wide outer crimson aura
      ctx.strokeStyle = '#e11d48';
      ctx.shadowColor = '#ff1744';
      ctx.shadowBlur = 22;
      ctx.lineWidth = bolt.width * 3.1;
      ctx.beginPath();
      ctx.moveTo(bolt.points[0]!.x, bolt.points[0]!.y);
      for (let j = 1; j < bolt.points.length; j++) {
        ctx.lineTo(bolt.points[j]!.x, bolt.points[j]!.y);
      }
      ctx.stroke();

      // Pitch-black cursed energy center lightning
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#050003';
      ctx.lineWidth = bolt.width * 1.6;
      ctx.stroke();

      // Razor white edge highlight
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, bolt.width * 0.45);
      ctx.stroke();
    }

    // Crisp fading "BLACK FLASH · 黒閃" impact stamp
    const stampAlpha = Math.max(0, 1 - clampedT / duration);
    const titleSize = Math.max(24, Math.min(64, Math.round(this.width * 0.06)));
    ctx.globalAlpha = stampAlpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 italic ${titleSize}px 'Inter', system-ui, sans-serif`;
    ctx.shadowColor = '#ff1744';
    ctx.shadowBlur = 26;
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#040003';
    ctx.strokeText('BLACK FLASH', this.width * 0.5, this.height * 0.5);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('BLACK FLASH', this.width * 0.5, this.height * 0.5);

    ctx.restore();
    return { shakeX, shakeY };
  }

  private generateLightningBolts(
    origin: Point2D,
    count: number,
    minLen: number,
    maxLen: number,
  ): LightningBolt[] {
    const bolts: LightningBolt[] = [];
    for (let i = 0; i < count; i++) {
      const baseAngle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
      const totalLen = minLen + Math.random() * (maxLen - minLen);
      const segs = 7;
      const pts: Point2D[] = [{ x: origin.x, y: origin.y }];

      let cx = origin.x;
      let cy = origin.y;
      for (let s = 1; s <= segs; s++) {
        const step = totalLen / segs;
        const jitterAngle = baseAngle + (Math.random() - 0.5) * 0.95;
        cx += Math.cos(jitterAngle) * step;
        cy += Math.sin(jitterAngle) * step;
        pts.push({ x: cx, y: cy });
      }

      bolts.push({
        points: pts,
        color: i % 2 === 0 ? '#e11d48' : '#110006',
        width: 2.5 + Math.random() * 2.5,
      });
    }
    return bolts;
  }

  /**
   * 8-frame wrist motion trail (BGR 255,100,0 -> RGB 0,100,255 for Gojo; RGB 200,0,0 for Sukuna).
   */
  public renderMotionTrail(
    ctx: CanvasRenderingContext2D,
    trail: readonly Point2D[],
    character: CharacterMode,
  ): void {
    if (trail.length === 0) return;
    const baseColor = character === 'gojo' ? '0, 140, 255' : '220, 24, 38';

    ctx.save();
    for (let i = 0; i < trail.length; i++) {
      const pos = trail[i]!;
      const ratio = (i + 1) / trail.length;
      const alpha = ratio * 0.5;
      const radius = 3 + i * 0.9;
      ctx.fillStyle = `rgba(${baseColor}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
