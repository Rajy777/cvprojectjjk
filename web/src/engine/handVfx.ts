import type { PerHandAnalysis, Point2D } from '../types/jjk';

interface FlameParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  isBlackCore: boolean;
  seed: number;
}

interface FistBolt {
  points: Point2D[];
  life: number;
  maxLife: number;
  color: string;
  width: number;
}

/**
 * Hand-locked real-time AR VFX engine for JJK cursed techniques:
 *  - Black-Blue Neon Fist of Fire (`BLACK FLASH` / 黒閃) engulfed around closed fists
 *  - Cursed Technique Reversal: RED (赫) locked to left index fingertip
 *  - Cursed Technique Lapse: BLUE (蒼) locked to right index fingertip
 *  - Hollow Purple (虚式「茈」) fusing right between combined index tips
 *  - Infinite Void / Malevolent Shrine hold-charge rings
 *  - Gojo palm Limitless ring & Sukuna Claw crimson slashes
 */
export class HandVfxEngine {
  private fistFlames: FlameParticle[] = [];
  private fistBolts: FistBolt[] = [];
  private spawnAccum = 0;
  private boltAccum = 0;

  public update(dt: number): void {
    // Update rising black-blue fire particles
    const aliveFlames: FlameParticle[] = [];
    for (let i = 0; i < this.fistFlames.length; i++) {
      const f = this.fistFlames[i]!;
      f.life += dt;
      if (f.life >= f.maxLife) continue;
      // Turbulent rising plasma motion
      const sway = Math.sin(f.life * 18 + f.seed) * 48;
      f.x += (f.vx + sway) * dt;
      f.y += f.vy * dt;
      f.vy -= 90 * dt; // upward buoyancy
      aliveFlames.push(f);
    }
    this.fistFlames = aliveFlames;

    const aliveBolts: FistBolt[] = [];
    for (let i = 0; i < this.fistBolts.length; i++) {
      const b = this.fistBolts[i]!;
      b.life += dt;
      if (b.life < b.maxLife) {
        aliveBolts.push(b);
      }
    }
    this.fistBolts = aliveBolts;
  }

  public clear(): void {
    this.fistFlames = [];
    this.fistBolts = [];
  }

  /**
   * Emits black-blue neon fire tongues & lightning wrapping the user's closed fist!
   */
  public emitBlackFlashFist(hand: PerHandAnalysis, dt: number): void {
    const scale = Math.max(0.55, Math.min(2.2, hand.handSizePx / 95));
    const knuckleIndices = [0, 2, 5, 6, 9, 10, 13, 14, 17, 18];

    this.spawnAccum += dt;
    if (this.spawnAccum >= 0.014) {
      this.spawnAccum = 0;
      // Spawn vivid outer neon-blue flames + inner pitch-black cursed energy flames
      for (let k = 0; k < 5; k++) {
        if (this.fistFlames.length > 260) {
          this.fistFlames.shift();
        }
        const idx = knuckleIndices[Math.floor(Math.random() * knuckleIndices.length)]!;
        const anchor = hand.canvasPoints[idx] ?? hand.fistCenterCanvas;
        const isBlackCore = Math.random() < 0.34;
        const spreadX = (Math.random() - 0.5) * 32 * scale;
        const spreadY = (Math.random() - 0.5) * 26 * scale;

        this.fistFlames.push({
          x: anchor.x + spreadX,
          y: anchor.y + spreadY,
          vx: (Math.random() - 0.5) * 85 * scale,
          vy: -(110 + Math.random() * 190) * scale,
          size: (isBlackCore ? 15 + Math.random() * 18 : 20 + Math.random() * 26) * scale,
          life: 0,
          maxLife: isBlackCore ? 0.22 + Math.random() * 0.16 : 0.28 + Math.random() * 0.24,
          isBlackCore,
          seed: Math.random() * Math.PI * 2,
        });
      }
    }

    // Spawn snapping neon-blue & black lightning bolts wrapping the fist
    this.boltAccum += dt;
    if (this.boltAccum >= 0.045) {
      this.boltAccum = 0;
      const center = hand.fistCenterCanvas;
      const boltsToAdd = 2;
      for (let b = 0; b < boltsToAdd; b++) {
        if (this.fistBolts.length > 18) this.fistBolts.shift();
        const startAng = Math.random() * Math.PI * 2;
        const startR = (10 + Math.random() * 26) * scale;
        let cx = center.x + Math.cos(startAng) * startR;
        let cy = center.y + Math.sin(startAng) * startR;
        const pts: Point2D[] = [{ x: cx, y: cy }];
        const segs = 5;
        let ang = startAng + (Math.random() - 0.5) * 1.1;
        for (let s = 0; s < segs; s++) {
          const step = (18 + Math.random() * 22) * scale;
          ang += (Math.random() - 0.5) * 1.3;
          cx += Math.cos(ang) * step;
          cy += Math.sin(ang) * step;
          pts.push({ x: cx, y: cy });
        }

        this.fistBolts.push({
          points: pts,
          life: 0,
          maxLife: 0.1 + Math.random() * 0.08,
          color: Math.random() > 0.28 ? '#00f2ff' : '#000814',
          width: (2.2 + Math.random() * 2.4) * Math.min(1.5, scale),
        });
      }
    }
  }

  /**
   * Renders the glowing BLACK-BLUE NEON FIST OF FIRE particles, bolts, halo & floating label.
   */
  public renderBlackFlashFist(
    ctx: CanvasRenderingContext2D,
    fists: readonly PerHandAnalysis[],
    timeSec: number,
  ): void {
    if (this.fistFlames.length === 0 && fists.length === 0) return;

    ctx.save();

    // 1. Intense neon electric-blue plasma halo wrapping each closed fist
    ctx.globalCompositeOperation = 'lighter';
    for (const hand of fists) {
      const c = hand.fistCenterCanvas;
      const r = Math.max(48, hand.handSizePx * 1.35);
      const pulse = 0.92 + Math.sin(timeSec * 22) * 0.08;

      const halo = ctx.createRadialGradient(c.x, c.y, r * 0.08, c.x, c.y, r * 1.35 * pulse);
      halo.addColorStop(0, 'rgba(0, 242, 255, 0.72)');
      halo.addColorStop(0.35, 'rgba(0, 110, 255, 0.45)');
      halo.addColorStop(0.68, 'rgba(12, 32, 160, 0.18)');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r * 1.35 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Render pure, feathered neon-blue flames (NO solid circle, NO hard-edged shapes!)
    for (const f of this.fistFlames) {
      if (f.isBlackCore) continue;
      const p = f.life / f.maxLife;
      const alpha = Math.pow(1 - p, 1.3);
      const rad = Math.max(4, f.size * (1.05 - p * 0.55));
      const stretch = 1.45 + Math.sin(timeSec * 18 + f.seed) * 0.2;

      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(Math.atan2(f.vx, -Math.max(40, Math.abs(f.vy))) * 0.35);
      ctx.scale(0.82, stretch);

      const grad = ctx.createRadialGradient(0, rad * 0.1, 0, 0, 0, rad);
      grad.addColorStop(0, `rgba(225, 253, 255, ${(0.9 * alpha).toFixed(3)})`);
      grad.addColorStop(0.28, `rgba(0, 232, 255, ${(0.78 * alpha).toFixed(3)})`);
      grad.addColorStop(0.62, `rgba(0, 102, 255, ${(0.36 * alpha).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Soft wispy pitch-black cursed energy flame wisps inside the neon-blue aura (feathered gradient, zero sharp border!)
    ctx.globalCompositeOperation = 'source-over';
    for (const f of this.fistFlames) {
      if (!f.isBlackCore) continue;
      const p = f.life / f.maxLife;
      const alpha = Math.pow(1 - p, 1.2) * 0.72;
      const rad = Math.max(3, f.size * (0.95 - p * 0.45));

      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(Math.atan2(f.vx, -Math.max(40, Math.abs(f.vy))) * 0.35);
      ctx.scale(0.75, 1.45);
      const bGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
      bGrad.addColorStop(0, `rgba(0, 2, 10, ${alpha.toFixed(3)})`);
      bGrad.addColorStop(0.55, `rgba(0, 6, 22, ${(alpha * 0.65).toFixed(3)})`);
      bGrad.addColorStop(0.82, `rgba(0, 210, 255, ${(alpha * 0.28).toFixed(3)})`);
      bGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. High-voltage neon-blue/black/white jagged lightning bolts crackling directly off the real fist!
    for (const bolt of this.fistBolts) {
      if (bolt.points.length < 2) continue;
      const alpha = 1 - bolt.life / bolt.maxLife;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = bolt.color;
      ctx.shadowColor = '#00f2ff';
      ctx.shadowBlur = 18;
      ctx.lineWidth = bolt.width * 2;
      ctx.beginPath();
      ctx.moveTo(bolt.points[0]!.x, bolt.points[0]!.y);
      for (let i = 1; i < bolt.points.length; i++) {
        ctx.lineTo(bolt.points[i]!.x, bolt.points[i]!.y);
      }
      ctx.stroke();

      // White-hot lightning spine
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#e6fbff';
      ctx.lineWidth = Math.max(1, bolt.width * 0.65);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 6. Floating "BLACK FLASH" (黒閃) neon badge anchored above each active fist
    for (const hand of fists) {
      const c = hand.fistCenterCanvas;
      const labelY = c.y - Math.max(58, hand.handSizePx * 1.15);
      const fontSize = Math.max(15, Math.min(24, Math.round(hand.handSizePx * 0.24)));

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 italic ${fontSize}px 'Inter', system-ui, sans-serif`;

      ctx.shadowColor = '#00f2ff';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = '#020612';
      ctx.strokeText('BLACK FLASH', c.x, labelY);
      ctx.fillStyle = '#e0faff';
      ctx.fillText('BLACK FLASH', c.x, labelY);

      ctx.font = `700 ${Math.max(10, Math.round(fontSize * 0.58))}px 'JetBrains Mono', monospace`;
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('黒閃', c.x, labelY + fontSize * 0.85);
    }

    ctx.restore();
  }

  /**
   * Renders Cursed Technique Reversal: RED (赫) locked to Left index fingertip.
   */
  public renderRedOrb(
    ctx: CanvasRenderingContext2D,
    pos: Point2D,
    handSizePx: number,
    timeSec: number,
  ): void {
    const r = Math.max(30, Math.min(72, handSizePx * 0.62));
    this.renderSwirlingOrb(ctx, pos, r, timeSec, {
      core: '#fff5f7',
      mid: '#ff1240',
      outer: 'rgba(190, 0, 32, 0.42)',
      ring: '#ff4d6d',
      label: 'RED · 赫',
      clockwise: true,
    });
  }

  /**
   * Renders Cursed Technique Lapse: BLUE (蒼) locked to Right index fingertip.
   */
  public renderBlueOrb(
    ctx: CanvasRenderingContext2D,
    pos: Point2D,
    handSizePx: number,
    timeSec: number,
  ): void {
    const r = Math.max(30, Math.min(72, handSizePx * 0.62));
    this.renderSwirlingOrb(ctx, pos, r, timeSec, {
      core: '#f0fdff',
      mid: '#00d4ff',
      outer: 'rgba(0, 96, 255, 0.42)',
      ring: '#38bdf8',
      label: 'BLUE · 蒼',
      clockwise: false,
    });
  }

  private renderSwirlingOrb(
    ctx: CanvasRenderingContext2D,
    pos: Point2D,
    r: number,
    timeSec: number,
    theme: {
      core: string;
      mid: string;
      outer: string;
      ring: string;
      label: string;
      clockwise: boolean;
    },
  ): void {
    const dir = theme.clockwise ? 1 : -1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Outer plasma glow
    const outer = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, r * 2.15);
    outer.addColorStop(0, theme.mid);
    outer.addColorStop(0.35, theme.outer);
    outer.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r * 2.15, 0, Math.PI * 2);
    ctx.fill();

    // Swirling orbiting filaments
    for (let i = 0; i < 10; i++) {
      const a = dir * timeSec * 7.5 + (i / 10) * Math.PI * 2;
      const dist = r * (0.48 + Math.sin(timeSec * 11 + i) * 0.22);
      const px = pos.x + Math.cos(a) * dist;
      const py = pos.y + Math.sin(a) * dist;
      const pr = r * (0.28 + (i % 3) * 0.12);
      const g = ctx.createRadialGradient(px, py, 0, px, py, pr);
      g.addColorStop(0, theme.mid);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Incandescent core
    const core = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, r * 0.72);
    core.addColorStop(0, theme.core);
    core.addColorStop(0.42, theme.mid);
    core.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Pulsing directional physics ring: Red pushes OUTWARD (repulsion), Blue pulls INWARD (attraction)!
    for (let k = 0; k < 2; k++) {
      const rawPhase = (timeSec * 1.9 + k * 0.5) % 1.0;
      const p = theme.clockwise ? rawPhase : 1 - rawPhase;
      const ringR = r * (0.45 + p * 1.45);
      const ringAlpha = theme.clockwise ? (1 - rawPhase) * 0.65 : rawPhase * 0.65;
      ctx.strokeStyle = theme.ring;
      ctx.globalAlpha = ringAlpha;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Rotating orbital energy ellipse
    ctx.strokeStyle = theme.ring;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(
      pos.x,
      pos.y,
      r * 1.18,
      r * 0.42,
      dir * timeSec * 4.2,
      0,
      Math.PI * 2,
    );
    ctx.stroke();

    // 4-point anime star flare glint at center
    const flareR = r * (0.72 + Math.sin(timeSec * 16) * 0.14);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rad = i % 2 === 0 ? flareR : flareR * 0.16;
      const a = (i / 8) * Math.PI * 2 + dir * timeSec * 1.8;
      const px = pos.x + Math.cos(a) * rad;
      const py = pos.y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.globalCompositeOperation = 'source-over';
    ctx.font = '800 italic 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = theme.mid;
    ctx.shadowBlur = 10;
    ctx.fillText(theme.label, pos.x, pos.y - r * 1.38);
    ctx.restore();
  }

  /**
   * Crackling purple-white arc pulling Red and Blue fingertips together.
   */
  public renderConvergenceBridge(
    ctx: CanvasRenderingContext2D,
    redPos: Point2D,
    bluePos: Point2D,
    proximity: number, // 0..1 (1 = almost touching)
  ): void {
    ctx.save();
    ctx.strokeStyle = `rgba(216, 180, 254, ${(0.35 + proximity * 0.65).toFixed(2)})`;
    ctx.shadowColor = '#a855f7';
    ctx.shadowBlur = 16;
    ctx.lineWidth = 1.8 + proximity * 3;
    ctx.beginPath();
    ctx.moveTo(redPos.x, redPos.y);
    const segs = 7;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const jitter = (16 + proximity * 26) * Math.sin(t * Math.PI);
      const px = redPos.x + (bluePos.x - redPos.x) * t + (Math.random() - 0.5) * jitter;
      const py = redPos.y + (bluePos.y - redPos.y) * t + (Math.random() - 0.5) * jitter;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(bluePos.x, bluePos.y);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Blazing Hollow Purple (虚式「茈」) imaginary mass locked directly between combined fingers!
   */
  public renderHollowPurpleAtHands(
    ctx: CanvasRenderingContext2D,
    pos: Point2D,
    handSizePx: number,
    timeSec: number,
  ): void {
    const r = Math.max(58, Math.min(130, handSizePx * 1.08));
    ctx.save();

    // Outer violet halo
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(pos.x, pos.y, r * 0.1, pos.x, pos.y, r * 2.2);
    halo.addColorStop(0, 'rgba(240, 200, 255, 0.95)');
    halo.addColorStop(0.28, 'rgba(168, 85, 247, 0.85)');
    halo.addColorStop(0.62, 'rgba(91, 33, 182, 0.38)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r * 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting Red + Blue spiral remnants inside Purple
    for (let i = 0; i < 16; i++) {
      const a = timeSec * 10 + (i / 16) * Math.PI * 2;
      const rad = r * (0.55 + Math.sin(timeSec * 14 + i) * 0.28);
      const px = pos.x + Math.cos(a) * rad;
      const py = pos.y + Math.sin(a) * rad;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 40, 120, 0.5)' : 'rgba(56, 189, 248, 0.5)';
      ctx.beginPath();
      ctx.arc(px, py, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lightning whipping radially out of Purple
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = '#c084fc';
    ctx.shadowBlur = 18;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 6; i++) {
      const baseA = Math.random() * Math.PI * 2;
      let cx = pos.x;
      let cy = pos.y;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        const step = r * 0.36;
        cx += Math.cos(baseA + (Math.random() - 0.5) * 1.1) * step;
        cy += Math.sin(baseA + (Math.random() - 0.5) * 1.1) * step;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    // Pitch-black void singularity center
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(6, 0, 14, 0.92)';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e9d5ff';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Floating title above Hollow Purple
    ctx.textAlign = 'center';
    ctx.font = '900 italic 17px "Inter", system-ui, sans-serif';
    ctx.shadowColor = '#c084fc';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('HOLLOW PURPLE · 虚式「茈」', pos.x, pos.y - r * 1.32);

    ctx.restore();
  }

  /**
   * Subtle Limitless infinity ring on Gojo's open palm.
   */
  public renderGojoPalmAura(
    ctx: CanvasRenderingContext2D,
    hand: PerHandAnalysis,
    timeSec: number,
  ): void {
    const p = hand.palmCenterCanvas;
    const r = Math.max(22, hand.handSizePx * 0.42);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 1.9);
    g.addColorStop(0, 'rgba(186, 230, 253, 0.5)');
    g.addColorStop(0.45, 'rgba(56, 189, 248, 0.25)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, timeSec * 2.2, timeSec * 2.2 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  /**
   * Crimson Cleave/Dismantle slash streaks erupting from Sukuna's claw fingertips.
   */
  public renderSukunaClawAura(
    ctx: CanvasRenderingContext2D,
    hand: PerHandAnalysis,
    timeSec: number,
  ): void {
    const tips = [8, 12, 16, 20];
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 50, 70, 0.85)';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2;
    for (let i = 0; i < tips.length; i++) {
      const pt = hand.canvasPoints[tips[i]!];
      if (!pt) continue;
      const len = 18 + Math.sin(timeSec * 16 + i * 1.4) * 14;
      const ang = -Math.PI * 0.5 + (i - 1.5) * 0.32 + Math.sin(timeSec * 12 + i) * 0.2;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x + Math.cos(ang) * len, pt.y + Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Circular charge ring displayed while holding a Domain Expansion mudra.
   */
  public renderChargeRing(
    ctx: CanvasRenderingContext2D,
    pos: Point2D,
    radius: number,
    progress: number,
    color: string,
    label: string,
  ): void {
    const p = Math.max(0, Math.min(1, progress));
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
    ctx.stroke();

    ctx.shadowBlur = 8;
    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, pos.x, pos.y + radius + 18);
    ctx.restore();
  }
}
