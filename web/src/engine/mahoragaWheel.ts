import type { Point2D } from '../types/jjk';

interface GoldMote {
  angle: number;
  dist: number;
  speedR: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
}

interface HandleSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

function easeOutBack(t: number): number {
  const c1 = 2.05;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * MAPPA/Anime-inspired Eight-Handled Sword Divergent Sila Divine General Mahoraga
 * Dharma Wheel (法輪 / 魔虚羅) renderer.
 *
 * Features:
 *  - Brushed antique gold & bronze beveled rim, engraved inner shadow seams & central lotus boss
 *  - 8 thick tapered spokes with 8 iconic bulbous brass finial handles + specular highlights
 *  - Iconic anime stepped 45° "CLANK... CLICK" ratchet rotation with overshoot & lock rebound
 *  - Synchronized golden shockwave ring + handle-tip spark bursts + bronze gong audio callback
 *  - Gentle hover bob, sacred golden aura halo & rising gold dust motes
 */
export class MahoragaWheelEngine {
  private active = false;
  private manualActive = false;
  private alpha = 0;
  private scale = 0;
  private ageSec = 0;
  private currentAngle = 0;
  private stepBaseAngle = 0;
  private cycleTime = 0;
  private lastCycleTurned = false;
  private clickPulse = 0;
  private adaptCount = 0;
  private lingerTimer = 0;
  private anchor: Point2D | null = null;
  private headWidthPx: number | null = null;
  private faceTopY: number | null = null;
  private motes: GoldMote[] = [];
  private sparks: HandleSpark[] = [];
  private moteAccum = 0;

  private readonly cycleDuration = 1.4; // seconds between each 45° click
  private readonly spinDuration = 0.42; // heavy fast ratchet spin
  private readonly stepAngle = Math.PI / 4; // exact 45° (8 handles)

  public isActive(): boolean {
    return this.active || this.alpha > 0.01;
  }

  public getAdaptCount(): number {
    return this.adaptCount;
  }

  public getManualActive(): boolean {
    return this.manualActive;
  }

  public toggleManual(center: Point2D, onClick: (isSummon: boolean) => void): void {
    if (this.manualActive) {
      this.manualActive = false;
      this.lingerTimer = 0;
      return;
    }
    this.manualActive = true;
    this.anchor = center;
    this.summonInternal(onClick);
  }

  public reset(): void {
    this.active = false;
    this.manualActive = false;
    this.alpha = 0;
    this.scale = 0;
    this.lingerTimer = 0;
    this.clickPulse = 0;
    this.motes = [];
    this.sparks = [];
  }

  private summonInternal(onClick: (isSummon: boolean) => void): void {
    if (!this.active) {
      this.active = true;
      this.ageSec = 0;
      this.cycleTime = 0;
      this.lastCycleTurned = false;
      this.stepBaseAngle = this.currentAngle;
      this.adaptCount += 1;
      this.clickPulse = 1.0;
      onClick(true);
    }
    this.lingerTimer = 1.6;
  }

  public update(
    dt: number,
    signDetected: boolean,
    headAnchor: Point2D | null,
    headWidthPx: number | null,
    faceTopY: number | null,
    onClick: (isSummon: boolean) => void,
    canvasWidth: number,
    canvasHeight: number,
  ): void {
    if (signDetected) {
      this.summonInternal(onClick);
    } else if (this.manualActive) {
      this.lingerTimer = Math.max(this.lingerTimer, 1.0);
    } else if (this.active) {
      this.lingerTimer -= dt;
      if (this.lingerTimer <= 0) {
        this.active = false;
      }
    }

    // Always anchor the wheel ABOVE the user's HEAD (never on hand, never over face!)
    if (headAnchor) {
      this.anchor = this.anchor
        ? {
            x: this.anchor.x * 0.25 + headAnchor.x * 0.75,
            y: this.anchor.y * 0.25 + headAnchor.y * 0.75,
          }
        : { x: headAnchor.x, y: headAnchor.y };
      this.headWidthPx = headWidthPx;
      this.faceTopY = faceTopY;
    } else if (this.active || this.manualActive) {
      // Safe upper-center fallback above where head naturally sits
      this.anchor = { x: canvasWidth * 0.5, y: Math.max(72, canvasHeight * 0.16) };
      this.headWidthPx = null;
      this.faceTopY = null;
    }

    // Smooth fade & entrance pop (easeOutBack feel)
    const targetAlpha = this.active ? 1 : 0;
    this.alpha += (targetAlpha - this.alpha) * Math.min(1, dt * (this.active ? 9 : 4.5));
    const targetScale = this.active ? 1 : 0.72;
    this.scale += (targetScale - this.scale) * Math.min(1, dt * (this.active ? 8.5 : 4));

    if (this.alpha < 0.01 && !this.active) {
      this.motes = [];
      this.sparks = [];
      return;
    }

    this.ageSec += dt;
    this.clickPulse = Math.max(0, this.clickPulse - dt * 1.9);

    // Stepped 45° adaptation cycle!
    this.cycleTime += dt;
    if (this.cycleTime >= this.cycleDuration) {
      this.cycleTime -= this.cycleDuration;
      this.stepBaseAngle = this.currentAngle;
      this.lastCycleTurned = false;
    }

    if (this.cycleTime <= this.spinDuration) {
      const p = Math.min(1, this.cycleTime / this.spinDuration);
      this.currentAngle = this.stepBaseAngle + this.stepAngle * easeOutBack(p);
      // Fire synchronized "CLICK" bronze gong + spark burst right as the wheel snaps into place!
      if (p >= 0.76 && !this.lastCycleTurned && this.active) {
        this.lastCycleTurned = true;
        this.adaptCount += 1;
        this.clickPulse = 1.0;
        onClick(false);
        this.emitHandleSparks();
      }
    } else {
      // Lock cleanly at exact 45° step
      this.currentAngle = this.stepBaseAngle + this.stepAngle;
    }

    // Emit gentle golden aura dust motes
    this.moteAccum += dt;
    if (this.moteAccum >= 0.06 && this.active) {
      this.moteAccum = 0;
      if (this.motes.length < 48) {
        this.motes.push({
          angle: Math.random() * Math.PI * 2,
          dist: 0.55 + Math.random() * 0.75,
          speedR: 0.1 + Math.random() * 0.25,
          vy: -(18 + Math.random() * 34),
          size: 1.5 + Math.random() * 2.8,
          life: 0,
          maxLife: 0.8 + Math.random() * 0.8,
        });
      }
    }

    const aliveMotes: GoldMote[] = [];
    for (const m of this.motes) {
      m.life += dt;
      if (m.life >= m.maxLife) continue;
      m.dist += m.speedR * dt;
      aliveMotes.push(m);
    }
    this.motes = aliveMotes;

    const aliveSparks: HandleSpark[] = [];
    for (const s of this.sparks) {
      s.life += dt;
      if (s.life >= s.maxLife) continue;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.94;
      s.vy *= 0.94;
      aliveSparks.push(s);
    }
    this.sparks = aliveSparks;
  }

  private emitHandleSparks(): void {
    for (let i = 0; i < 8; i++) {
      const a = this.currentAngle + i * this.stepAngle;
      for (let k = 0; k < 2; k++) {
        const speed = 75 + Math.random() * 140;
        const spread = a + (Math.random() - 0.5) * 0.5;
        this.sparks.push({
          x: Math.cos(a),
          y: Math.sin(a),
          vx: Math.cos(spread) * speed,
          vy: Math.sin(spread) * speed,
          life: 0,
          maxLife: 0.3 + Math.random() * 0.22,
          size: 2.2 + Math.random() * 2.8,
        });
      }
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    canvasWidth: number,
    canvasHeight: number,
  ): void {
    if (this.alpha <= 0.01) return;

    const minDim = Math.min(canvasWidth, canvasHeight);
    // Natural anime crown proportion scaled to head width when face is detected
    const baseRadius =
      this.headWidthPx && this.headWidthPx > 40
        ? Math.max(66, Math.min(148, this.headWidthPx * 0.62))
        : Math.max(72, Math.min(142, minDim * 0.21));
    const wheelR = baseRadius * this.scale;
    const tiltY = 0.52; // Iconic floating horizontal halo perspective above the head!
    const hoverY = Math.sin(this.ageSec * 2.4) * 5;

    const rawX = this.anchor?.x ?? canvasWidth * 0.5;
    let rawY = this.anchor?.y ?? Math.max(76, canvasHeight * 0.16);

    // Hard safety guard: keep the wheel's bottom handle rim STRICTLY above the forehead/face!
    if (this.faceTopY !== null) {
      const wheelHalfH = wheelR * 1.38 * tiltY;
      const maxAllowedY = this.faceTopY - wheelHalfH - 10;
      if (rawY > maxAllowedY) rawY = maxAllowedY;
    }

    const padX = wheelR * 1.25;
    const minY = Math.max(46, wheelR * 0.72);
    const cx = Math.max(padX, Math.min(canvasWidth - padX, rawX));
    const cy = Math.max(minY, Math.min(canvasHeight * 0.42, rawY)) + hoverY;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, this.alpha));

    // 1. Sacred golden halo radiating behind the Dharma Wheel
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const haloR = wheelR * (1.85 + this.clickPulse * 0.35);
    const halo = ctx.createRadialGradient(cx, cy, wheelR * 0.15, cx, cy, haloR);
    halo.addColorStop(0, `rgba(255, 240, 175, ${(0.28 + this.clickPulse * 0.38).toFixed(3)})`);
    halo.addColorStop(0.45, `rgba(245, 180, 48, ${(0.18 + this.clickPulse * 0.22).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Expanding golden shockwave ring on every 45° click!
    if (this.clickPulse > 0.02) {
      const rp = 1 - this.clickPulse;
      const ringR = wheelR * (1.1 + rp * 1.45);
      ctx.strokeStyle = `rgba(254, 240, 138, ${(this.clickPulse * 0.85).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, 6 * this.clickPulse);
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Transform with iconic horizontal crown-halo 3D tilt above the head & stepped rotation
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, tiltY);
    ctx.rotate(this.currentAngle);

    // Metallic antique-gold brush gradient
    const rimGrad = ctx.createLinearGradient(-wheelR, -wheelR, wheelR, wheelR);
    rimGrad.addColorStop(0, '#fff3bf');
    rimGrad.addColorStop(0.24, '#f5c542');
    rimGrad.addColorStop(0.52, '#b87d14');
    rimGrad.addColorStop(0.78, '#fde047');
    rimGrad.addColorStop(1, '#714708');

    const rimThick = Math.max(9, wheelR * 0.14);
    const outerR = wheelR;
    const innerRingR = wheelR * 0.72;
    const hubR = wheelR * 0.24;

    // Drop shadow for physical bronze weight
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 18;

    // 2a. 8 Thick Tapered Spokes + Iconic Bulbous Finial Handles
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate(i * this.stepAngle);

      // Spoke shaft (hub -> outer rim)
      const spokeGrad = ctx.createLinearGradient(0, -10, 0, 10);
      spokeGrad.addColorStop(0, '#7c4d07');
      spokeGrad.addColorStop(0.35, '#fde68a');
      spokeGrad.addColorStop(0.7, '#d9991f');
      spokeGrad.addColorStop(1, '#5a3605');

      ctx.fillStyle = spokeGrad;
      ctx.strokeStyle = '#3d2403';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(hubR * 0.78, -rimThick * 0.36);
      ctx.lineTo(outerR + rimThick * 0.1, -rimThick * 0.56);
      ctx.lineTo(outerR + rimThick * 0.1, rimThick * 0.56);
      ctx.lineTo(hubR * 0.78, rimThick * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Protruding handle neck collar
      const handleBase = outerR + rimThick * 0.32;
      const handleTip = outerR + wheelR * 0.34;
      ctx.fillStyle = '#d99b1e';
      ctx.fillRect(handleBase - 3, -rimThick * 0.62, 6, rimThick * 1.24);
      ctx.strokeRect(handleBase - 3, -rimThick * 0.62, 6, rimThick * 1.24);

      // Tapered golden handle shaft
      ctx.fillStyle = spokeGrad;
      ctx.beginPath();
      ctx.moveTo(handleBase + 2, -rimThick * 0.32);
      ctx.lineTo(handleTip - wheelR * 0.08, -rimThick * 0.28);
      ctx.lineTo(handleTip - wheelR * 0.08, rimThick * 0.28);
      ctx.lineTo(handleBase + 2, rimThick * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bulbous rounded finial knob at tip (signature Mahoraga silhouette!)
      const knobR = Math.max(6, wheelR * 0.115);
      const knobGrad = ctx.createRadialGradient(
        handleTip - knobR * 0.32,
        -knobR * 0.3,
        1,
        handleTip,
        0,
        knobR * 1.15,
      );
      knobGrad.addColorStop(0, '#fffbeb');
      knobGrad.addColorStop(0.38, '#facc15');
      knobGrad.addColorStop(0.78, '#b47412');
      knobGrad.addColorStop(1, '#4a2b04');

      ctx.fillStyle = knobGrad;
      ctx.beginPath();
      ctx.arc(handleTip, 0, knobR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Click flash gleam dot on every handle knob!
      if (this.clickPulse > 0.15) {
        ctx.fillStyle = `rgba(255, 255, 235, ${(this.clickPulse * 0.9).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(handleTip, 0, knobR * (0.45 + this.clickPulse * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // 2b. Outer Beveled Sacred Golden Rim
    ctx.strokeStyle = '#3b2203';
    ctx.lineWidth = rimThick + 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = rimThick;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.stroke();

    // Inner bright highlight ring
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 251, 224, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, outerR - rimThick * 0.22, 0, Math.PI * 2);
    ctx.stroke();

    // Secondary engraved inner ring
    ctx.strokeStyle = '#4a2b04';
    ctx.lineWidth = rimThick * 0.42;
    ctx.beginPath();
    ctx.arc(0, 0, innerRingR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = rimThick * 0.26;
    ctx.beginPath();
    ctx.arc(0, 0, innerRingR, 0, Math.PI * 2);
    ctx.stroke();

    // 2c. Central Sacred Hub / Boss with lotus engraving
    const hubGrad = ctx.createRadialGradient(-hubR * 0.3, -hubR * 0.3, 1, 0, 0, hubR);
    hubGrad.addColorStop(0, '#fffbeb');
    hubGrad.addColorStop(0.32, '#facc15');
    hubGrad.addColorStop(0.72, '#a16207');
    hubGrad.addColorStop(1, '#3b2203');

    ctx.fillStyle = hubGrad;
    ctx.strokeStyle = '#2d1a02';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, hubR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner dark bronze core ring
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, hubR * 0.54, 0, Math.PI * 2);
    ctx.stroke();

    // Bright adaptation flash inside hub
    if (this.clickPulse > 0.05) {
      ctx.fillStyle = `rgba(255, 251, 210, ${(this.clickPulse * 0.72).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, hubR * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // 3. Handle-tip click sparks
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of this.sparks) {
      const p = s.life / s.maxLife;
      const sx = cx + s.x * wheelR * 1.32;
      const sy = cy + s.y * wheelR * 1.32 * tiltY;
      ctx.fillStyle = `rgba(254, 240, 138, ${(1 - p).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size * (1 - p * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Floating golden sacred dust motes
    for (const m of this.motes) {
      const p = m.life / m.maxLife;
      const mx = cx + Math.cos(m.angle) * wheelR * m.dist;
      const my = cy + Math.sin(m.angle) * wheelR * m.dist * tiltY + m.vy * m.life;
      ctx.fillStyle = `rgba(253, 224, 71, ${((1 - p) * 0.75).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5. Crisp Golden Label positioned cleanly ABOVE the wheel so ZERO text ever crosses over your face!
    const titleY = Math.max(24, cy - wheelR * tiltY - 26);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = Math.max(12, Math.min(18, Math.round(wheelR * 0.145)));
    ctx.font = `900 italic ${fontSize}px 'Inter', system-ui, sans-serif`;
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 16;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(20, 10, 2, 0.92)';
    const labelText =
      this.clickPulse > 0.25
        ? `MAHORAGA · ADAPTED ×${this.adaptCount}`
        : `MAHORAGA · 魔虚羅 ×${this.adaptCount}`;
    ctx.strokeText(labelText, cx, titleY);
    ctx.fillStyle = '#fef3c7';
    ctx.fillText(labelText, cx, titleY);
    ctx.restore();

    ctx.restore();
  }
}
