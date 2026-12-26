import type { CharacterMode } from '../types/jjk';

interface Shard {
  angle: number;
  dist: number;
  length: number;
  width: number;
  rotation: number;
  alpha: number;
  speed: number;
  hue: 'cyan' | 'white' | 'violet';
}

interface StarStreak {
  angle: number;
  dist: number;
  speed: number;
  length: number;
  alpha: number;
}

interface VoidChunk {
  angle: number;
  dist: number;
  size: number;
  rotation: number;
  angVel: number;
  points: { x: number; y: number }[];
}

interface ShrineCloud {
  xFrac: number;
  yFrac: number;
  rx: number;
  ry: number;
  speedX: number;
  alpha: number;
}

interface Ember {
  x: number;
  y: number;
  vy: number;
  vx: number;
  r: number;
  alpha: number;
  phase: number;
}

interface ShrineSlash {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  width: number;
}

interface ShrineSkull {
  xOff: number;
  yOff: number;
  r: number;
  shade: number;
}

/**
 * High-craft, anime-inspired CinematicSequencer:
 *  - Unlimited / Infinite Void (4.0s): Luminous accretion eclipse, starlight warp streaks,
 *    prism glass shards, concentric infinity rings, cosmic nebula & dramatic kanji reveal.
 *  - Malevolent Shrine (4.0s): Shibuya blood-moon eclipse, billowing ash clouds, detailed
 *    3-tier upturned pagoda shrine with demonic maw & bone skulls reflecting in a crimson blood pool,
 *    razor-white Cleave/Dismantle slash ribbons, crimson storm lightning & glowing embers.
 *  - Hollow Purple (2.5s): Dual Red/Blue gravitational convergence -> 2-frame anime impact cut
 *    -> expanding violet-white void sphere, radial speed lines, lightning & shattered debris.
 */
export class CinematicSequencer {
  public readonly domainDuration = 4.0;
  public readonly hollowPurpleDuration = 2.5;

  private width = 1280;
  private height = 720;
  private shards: Shard[] = [];
  private streaks: StarStreak[] = [];
  private chunks: VoidChunk[] = [];
  private clouds: ShrineCloud[] = [];
  private embers: Ember[] = [];
  private slashes: ShrineSlash[] = [];
  private skulls: ShrineSkull[] = [];
  private slashTimer = 0;

  constructor() {
    this.initAssets();
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
  }

  private initAssets(): void {
    // 60 prism glass shards (Infinite Void)
    this.shards = Array.from({ length: 60 }, (_, i) => ({
      angle: Math.random() * Math.PI * 2,
      dist: 55 + Math.random() * 340,
      length: 18 + Math.random() * 78,
      width: 2 + Math.random() * 4.2,
      rotation: Math.random() * Math.PI * 2,
      alpha: 0.4 + Math.random() * 0.6,
      speed: 40 + Math.random() * 90,
      hue: i % 5 === 0 ? 'violet' : i % 2 === 0 ? 'cyan' : 'white',
    }));

    // 70 radial warp starlight streaks (Infinite Void information flood)
    this.streaks = Array.from({ length: 70 }, () => ({
      angle: Math.random() * Math.PI * 2,
      dist: 0.08 + Math.random() * 0.9,
      speed: 0.45 + Math.random() * 0.95,
      length: 0.06 + Math.random() * 0.16,
      alpha: 0.25 + Math.random() * 0.7,
    }));

    // 14 floating polygonal obsidian chunks
    this.chunks = Array.from({ length: 14 }, () => {
      const points = Array.from({ length: 6 }, (_, i) => {
        const a = (i * Math.PI * 2) / 6;
        const r = 0.52 + Math.random() * 0.48;
        return { x: Math.cos(a) * r, y: Math.sin(a) * r };
      });
      return {
        angle: Math.random() * Math.PI * 2,
        dist: 110 + Math.random() * 290,
        size: 14 + Math.random() * 42,
        rotation: Math.random() * Math.PI * 2,
        angVel: (Math.random() - 0.5) * 0.85,
        points,
      };
    });

    // 18 billowing dark storm clouds (Malevolent Shrine)
    this.clouds = Array.from({ length: 18 }, () => ({
      xFrac: Math.random() * 1.4 - 0.2,
      yFrac: 0.05 + Math.random() * 0.56,
      rx: 120 + Math.random() * 210,
      ry: 34 + Math.random() * 58,
      speedX: (Math.random() > 0.5 ? 1 : -1) * (0.02 + Math.random() * 0.035),
      alpha: 0.35 + Math.random() * 0.35,
    }));

    // 42 rising incandescent embers
    this.embers = Array.from({ length: 42 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.06,
      vy: -(0.08 + Math.random() * 0.18),
      r: 1.3 + Math.random() * 2.8,
      alpha: 0.45 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
    }));

    // Mound of pale bone skulls resting around the shrine base
    this.skulls = Array.from({ length: 34 }, (_, i) => {
      const spread = (i / 33 - 0.5) * 1.6;
      return {
        xOff: spread,
        yOff: (Math.random() - 0.5) * 0.16 - Math.abs(spread) * 0.03,
        r: 4.5 + Math.random() * 4.5,
        shade: 135 + Math.floor(Math.random() * 65),
      };
    });
  }

  public update(dt: number, domainActive: boolean, character: CharacterMode): void {
    if (!domainActive) {
      this.slashes = [];
      return;
    }

    const maxDist = Math.hypot(this.width, this.height) * 0.65;
    if (character === 'gojo') {
      for (const s of this.shards) {
        s.angle += 0.38 * dt;
        s.dist += s.speed * dt;
        s.rotation += 0.9 * dt;
        if (s.dist > maxDist) {
          s.dist = 42 + Math.random() * 45;
          s.angle = Math.random() * Math.PI * 2;
        }
      }
      for (const st of this.streaks) {
        st.dist += st.speed * dt;
        if (st.dist > 1.15) {
          st.dist = 0.06 + Math.random() * 0.12;
          st.angle = Math.random() * Math.PI * 2;
        }
      }
      for (const c of this.chunks) {
        c.angle += 0.2 * dt;
        c.rotation += c.angVel * dt;
      }
    } else {
      for (const cloud of this.clouds) {
        cloud.xFrac += cloud.speedX * dt;
        if (cloud.xFrac > 1.35) cloud.xFrac = -0.35;
        if (cloud.xFrac < -0.35) cloud.xFrac = 1.35;
      }
      for (const e of this.embers) {
        e.x += (e.vx + Math.sin(e.phase + e.y * 8) * 0.02) * dt;
        e.y += e.vy * dt;
        if (e.y < -0.05) {
          e.y = 1.03;
          e.x = Math.random();
        }
        if (e.x < -0.05) e.x = 1.05;
        if (e.x > 1.05) e.x = -0.05;
      }

      // Spawn crisp anime Cleave / Dismantle slash ribbons continuously
      this.slashTimer += dt;
      if (this.slashTimer >= 0.075) {
        this.slashTimer = 0;
        const count = Math.random() > 0.45 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const cx = Math.random() * this.width;
          const cy = Math.random() * this.height;
          const angle = Math.random() * Math.PI * 2;
          const len = Math.max(this.width, this.height) * (0.45 + Math.random() * 0.55);
          this.slashes.push({
            x1: cx - Math.cos(angle) * len * 0.5,
            y1: cy - Math.sin(angle) * len * 0.5,
            x2: cx + Math.cos(angle) * len * 0.5,
            y2: cy + Math.sin(angle) * len * 0.5,
            life: 0,
            maxLife: 0.16 + Math.random() * 0.12,
            width: 2.2 + Math.random() * 4.2,
          });
        }
        if (this.slashes.length > 16) {
          this.slashes.splice(0, this.slashes.length - 16);
        }
      }

      const aliveSlashes: ShrineSlash[] = [];
      for (const s of this.slashes) {
        s.life += dt;
        if (s.life < s.maxLife) aliveSlashes.push(s);
      }
      this.slashes = aliveSlashes;
    }
  }

  /**
   * Renders the 4.0s Domain Expansion cinematic sequence.
   */
  public renderDomain(
    ctx: CanvasRenderingContext2D,
    t: number,
    character: CharacterMode,
  ): void {
    const w = this.width;
    const h = this.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const minDim = Math.min(w, h);

    ctx.save();

    // 0.00 - 0.24s: Dramatic shutter cut to obsidian
    if (t < 0.24) {
      const p = t / 0.24;
      ctx.fillStyle = `rgba(0, 0, 0, ${(p * 0.92).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      // Horizontal anime energy slit opening across center
      const slitH = 3 + p * 18;
      ctx.fillStyle = character === 'gojo' ? 'rgba(186, 230, 253, 0.9)' : 'rgba(255, 42, 68, 0.9)';
      ctx.fillRect(0, cy - slitH * 0.5, w, slitH);
      ctx.restore();
      return;
    }

    // 0.24 - 0.52s: Name impact cut ("GOJO SATORU" / "RYOMEN SUKUNA")
    if (t < 0.52) {
      const p = (t - 0.24) / 0.28;
      const flash = Math.max(0, 1 - p * 1.45);
      ctx.fillStyle = '#03040a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle =
        character === 'gojo'
          ? `rgba(224, 247, 255, ${(flash * 0.85).toFixed(3)})`
          : `rgba(220, 20, 42, ${(flash * 0.72).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);

      // Dramatic angled slash band behind text
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(character === 'gojo' ? -0.06 : 0.06);
      ctx.fillStyle =
        character === 'gojo' ? 'rgba(0, 229, 255, 0.24)' : 'rgba(255, 24, 48, 0.34)';
      ctx.fillRect(-w, -minDim * 0.14, w * 2, minDim * 0.28);
      ctx.restore();

      const name = character === 'gojo' ? 'GOJO SATORU' : 'RYOMEN SUKUNA';
      const kanji = character === 'gojo' ? '無量空処' : '伏魔御廚子';
      const fontSize = Math.max(26, Math.min(76, Math.round(w * 0.07)));
      ctx.font = `900 italic ${fontSize}px 'Inter', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = character === 'gojo' ? '#00e5ff' : '#ff1736';
      ctx.shadowBlur = 30;
      ctx.lineWidth = Math.max(3, fontSize * 0.1);
      ctx.strokeStyle = '#000000';
      ctx.strokeText(name, cx, cy - fontSize * 0.14);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(name, cx, cy - fontSize * 0.14);

      ctx.font = `700 ${Math.max(15, Math.round(fontSize * 0.42))}px 'JetBrains Mono', monospace`;
      ctx.fillStyle = character === 'gojo' ? '#bae6fd' : '#fecdd3';
      ctx.fillText(kanji, cx, cy + fontSize * 0.62);
      ctx.restore();
      return;
    }

    // >= 0.52s: Full animated Domain Expansion landscape
    const fadeIn = Math.min(1, (t - 0.52) / 0.22);
    const fadeOut = t > 3.5 ? Math.max(0, 1 - (t - 3.5) / 0.5) : 1;
    ctx.globalAlpha = fadeIn * fadeOut;

    if (character === 'gojo') {
      this.renderInfiniteVoidScene(ctx, w, h, cx, cy, minDim, t);
    } else {
      this.renderMalevolentShrineScene(ctx, w, h, cx, cy, minDim, t);
    }

    // Letter-by-letter title reveal
    const fullText = 'DOMAIN EXPANSION';
    const charsToShow = Math.min(fullText.length, Math.floor((t - 0.52) * 24));
    const displayText = fullText.slice(0, Math.max(0, charsToShow));

    const titleSize = Math.max(22, Math.min(68, Math.round(w * 0.058)));
    ctx.font = `900 italic ${titleSize}px 'Inter', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleY = character === 'gojo' ? cy - minDim * 0.24 : h * 0.2;

    ctx.shadowColor = character === 'gojo' ? '#00e5ff' : '#ff1e2d';
    ctx.shadowBlur = 32;
    ctx.lineWidth = Math.max(3.5, titleSize * 0.11);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.92)';
    ctx.strokeText(displayText, cx, titleY);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(displayText, cx, titleY);

    if (t > 0.92) {
      const subAlpha = Math.min(1, (t - 0.92) / 0.35) * fadeOut;
      ctx.globalAlpha = subAlpha;
      const subText =
        character === 'gojo' ? '無量空処 · INFINITE VOID' : '伏魔御廚子 · MALEVOLENT SHRINE';
      const subSize = Math.max(12, Math.min(24, Math.round(w * 0.022)));
      ctx.font = `700 ${subSize}px 'JetBrains Mono', monospace`;
      ctx.shadowBlur = 18;
      ctx.fillStyle = character === 'gojo' ? '#a5f3fc' : '#fda4af';
      ctx.fillText(subText, cx, titleY + titleSize * 0.9);
    }

    ctx.restore();
  }

  private renderInfiniteVoidScene(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    cx: number,
    cy: number,
    minDim: number,
    t: number,
  ): void {
    const maxR = Math.hypot(cx, cy);

    // 1. Deep cosmos gradient with swirling indigo-cyan-violet nebula
    const bg = ctx.createRadialGradient(cx, cy, minDim * 0.05, cx, cy, maxR);
    bg.addColorStop(0, 'rgba(6, 26, 62, 0.92)');
    bg.addColorStop(0.32, 'rgba(4, 14, 48, 0.94)');
    bg.addColorStop(0.68, 'rgba(12, 6, 36, 0.96)');
    bg.addColorStop(1, 'rgba(0, 0, 4, 0.99)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 2. Soft rotating aurora nebula petals
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const a = t * (0.14 + i * 0.05) + (i * Math.PI) / 2;
      const nx = cx + Math.cos(a) * minDim * 0.22;
      const ny = cy + Math.sin(a) * minDim * 0.14;
      const neb = ctx.createRadialGradient(nx, ny, 0, nx, ny, minDim * 0.45);
      if (i % 2 === 0) {
        neb.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
        neb.addColorStop(0.5, 'rgba(37, 99, 235, 0.08)');
      } else {
        neb.addColorStop(0, 'rgba(192, 132, 252, 0.18)');
        neb.addColorStop(0.5, 'rgba(107, 33, 168, 0.06)');
      }
      neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, w, h);
    }

    // 3. Radial starlight warp streaks (sensory overload of Infinite Void)
    ctx.lineCap = 'round';
    for (const st of this.streaks) {
      const r1 = st.dist * maxR;
      const r2 = (st.dist + st.length) * maxR;
      ctx.strokeStyle = `rgba(210, 245, 255, ${(st.alpha * Math.min(1, st.dist * 2)).toFixed(3)})`;
      ctx.lineWidth = 0.8 + st.dist * 2.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(st.angle) * r1, cy + Math.sin(st.angle) * r1);
      ctx.lineTo(cx + Math.cos(st.angle) * r2, cy + Math.sin(st.angle) * r2);
      ctx.stroke();
    }
    ctx.restore();

    // 4. Expanding concentric cyan/white event-horizon rings
    for (let rIdx = 0; rIdx < 4; rIdx++) {
      const ringP = (t * 1.15 + rIdx * 0.25) % 1.0;
      const radius = minDim * 0.14 + ringP * maxR * 0.72;
      const alpha = (1 - ringP) * 0.75;
      ctx.strokeStyle =
        rIdx % 2 === 0
          ? `rgba(0, 242, 255, ${alpha.toFixed(3)})`
          : `rgba(232, 248, 255, ${(alpha * 0.7).toFixed(3)})`;
      ctx.lineWidth = 1.2 + alpha * 4;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. Floating translucent glass / prism shards with specular highlight
    ctx.save();
    for (const shard of this.shards) {
      const sx = cx + Math.cos(shard.angle) * shard.dist;
      const sy = cy + Math.sin(shard.angle) * shard.dist;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(shard.rotation);
      const fill =
        shard.hue === 'violet'
          ? `rgba(192, 132, 252, ${(shard.alpha * 0.22).toFixed(2)})`
          : shard.hue === 'cyan'
            ? `rgba(56, 189, 248, ${(shard.alpha * 0.2).toFixed(2)})`
            : `rgba(255, 255, 255, ${(shard.alpha * 0.18).toFixed(2)})`;
      ctx.fillStyle = fill;
      ctx.strokeStyle = `rgba(235, 252, 255, ${shard.alpha.toFixed(2)})`;
      ctx.lineWidth = 1.25;
      const half = shard.length * 0.28;
      ctx.beginPath();
      ctx.moveTo(-shard.width * 2.1, 0);
      ctx.lineTo(0, -half);
      ctx.lineTo(shard.width * 2.1, 0);
      ctx.lineTo(0, half * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // 6. Floating void chunks
    ctx.save();
    for (const chunk of this.chunks) {
      const x = cx + Math.cos(chunk.angle) * chunk.dist;
      const y = cy + Math.sin(chunk.angle) * chunk.dist;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(chunk.rotation);
      ctx.fillStyle = 'rgba(2, 6, 18, 0.72)';
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.34)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      chunk.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x * chunk.size, pt.y * chunk.size);
        else ctx.lineTo(pt.x * chunk.size, pt.y * chunk.size);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // 7. Hypnotic black-hole iris / accretion disk at center (iconic Infinite Void centerpiece!)
    const coreR = Math.min(118, minDim * 0.18) * (0.96 + Math.sin(t * 3.2) * 0.04);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Tilted luminous white-cyan accretion ring
    ctx.strokeStyle = 'rgba(224, 248, 255, 0.85)';
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 28;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, coreR * 1.9, coreR * 0.44, -0.22 + Math.sin(t * 0.5) * 0.05, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, coreR * 1.55, coreR * 0.35, 0.18, 0, Math.PI * 2);
    ctx.stroke();

    // Bright halo corona
    const corona = ctx.createRadialGradient(cx, cy, coreR * 0.85, cx, cy, coreR * 1.8);
    corona.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    corona.addColorStop(0.28, 'rgba(0, 232, 255, 0.55)');
    corona.addColorStop(0.65, 'rgba(59, 130, 246, 0.15)');
    corona.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR * 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Solid pitch-black event horizon singularity
    ctx.save();
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e0faff';
    ctx.shadowColor = '#00f2ff';
    ctx.shadowBlur = 22;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.restore();
  }

  private renderMalevolentShrineScene(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    cx: number,
    cy: number,
    minDim: number,
    t: number,
  ): void {
    void cy;
    const groundY = h * 0.72;

    // 1. Ominous Shibuya crimson-obsidian storm sky
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, 'rgba(28, 0, 4, 0.96)');
    sky.addColorStop(0.38, 'rgba(98, 6, 16, 0.94)');
    sky.addColorStop(0.68, 'rgba(42, 0, 6, 0.95)');
    sky.addColorStop(1, 'rgba(8, 0, 2, 0.98)');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 2. Massive Blood-Moon / Eclipse halo rising directly behind the shrine
    const moonR = minDim * 0.34;
    const moonY = groundY - minDim * 0.28;
    const moonGlow = ctx.createRadialGradient(cx, moonY, moonR * 0.65, cx, moonY, moonR * 1.9);
    moonGlow.addColorStop(0, 'rgba(255, 42, 54, 0.85)');
    moonGlow.addColorStop(0.38, 'rgba(180, 12, 24, 0.42)');
    moonGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = moonGlow;
    ctx.fillRect(0, 0, w, h);

    const moonDisc = ctx.createRadialGradient(cx, moonY - moonR * 0.15, moonR * 0.1, cx, moonY, moonR);
    moonDisc.addColorStop(0, '#ff3b47');
    moonDisc.addColorStop(0.65, '#990814');
    moonDisc.addColorStop(1, '#3b0206');
    ctx.fillStyle = moonDisc;
    ctx.beginPath();
    ctx.arc(cx, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();

    // 3. Billowing dark storm clouds drifting across the blood moon
    ctx.save();
    for (const cloud of this.clouds) {
      ctx.fillStyle = `rgba(10, 0, 2, ${cloud.alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(cloud.xFrac * w, cloud.yFrac * h, cloud.rx, cloud.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 4. Reflective obsidian blood floor
    const floorGrad = ctx.createLinearGradient(0, groundY, 0, h);
    floorGrad.addColorStop(0, 'rgba(38, 2, 6, 0.96)');
    floorGrad.addColorStop(0.35, 'rgba(18, 0, 3, 0.98)');
    floorGrad.addColorStop(1, 'rgba(4, 0, 1, 1)');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, groundY, w, h - groundY);

    // Blood pool shimmer ripples beneath the shrine
    const pool = ctx.createRadialGradient(cx, groundY + 12, 0, cx, groundY + 12, w * 0.48);
    pool.addColorStop(0, 'rgba(210, 16, 30, 0.62)');
    pool.addColorStop(0.55, 'rgba(95, 4, 12, 0.25)');
    pool.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, groundY, w, h - groundY);

    // 5. Mound of skulls framing the shrine base
    ctx.save();
    for (const sk of this.skulls) {
      const sx = cx + sk.xOff * minDim * 0.46;
      const sy = groundY + 6 + sk.yOff * minDim * 0.25;
      ctx.fillStyle = `rgb(${sk.shade}, ${Math.round(sk.shade * 0.88)}, ${Math.round(sk.shade * 0.86)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sk.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#100002';
      ctx.beginPath();
      ctx.arc(sx - sk.r * 0.34, sy - sk.r * 0.08, sk.r * 0.22, 0, Math.PI * 2);
      ctx.arc(sx + sk.r * 0.34, sy - sk.r * 0.08, sk.r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 6. Iconic 3-tier upturned Malevolent Shrine silhouette (Fukuma Mizushi)
    const sW = minDim * 0.48;
    const sH = minDim * 0.46;
    const baseY = groundY + 10;
    const pulse = 1 + Math.sin(t * 2.8) * 0.015;

    ctx.save();
    ctx.translate(cx, baseY);
    ctx.scale(pulse, pulse);

    // Stone pedestal base
    ctx.fillStyle = '#070102';
    ctx.fillRect(-sW * 0.56, -sH * 0.08, sW * 1.12, sH * 0.1);

    // Inner crimson glowing maw/cavity behind fangs
    const mawGlow = ctx.createRadialGradient(0, -sH * 0.22, 2, 0, -sH * 0.22, sW * 0.42);
    mawGlow.addColorStop(0, `rgba(255, 38, 48, ${(0.72 + Math.sin(t * 6) * 0.18).toFixed(2)})`);
    mawGlow.addColorStop(0.55, 'rgba(130, 6, 16, 0.72)');
    mawGlow.addColorStop(1, 'rgba(12, 0, 2, 0.95)');
    ctx.fillStyle = mawGlow;
    ctx.fillRect(-sW * 0.34, -sH * 0.48, sW * 0.68, sH * 0.4);

    // Flanking shrine columns
    ctx.fillStyle = '#050102';
    ctx.fillRect(-sW * 0.44, -sH * 0.52, sW * 0.1, sH * 0.46);
    ctx.fillRect(sW * 0.34, -sH * 0.52, sW * 0.1, sH * 0.46);

    // Jagged demonic mouth fangs (upper & lower jaw silhouette)
    ctx.fillStyle = '#050102';
    for (let i = 0; i < 9; i++) {
      const tx = -sW * 0.3 + (i / 8) * sW * 0.6;
      const toothH = sH * (0.14 + (i % 2) * 0.06);
      ctx.beginPath();
      ctx.moveTo(tx - 8, -sH * 0.48);
      ctx.lineTo(tx, -sH * 0.48 + toothH);
      ctx.lineTo(tx + 8, -sH * 0.48);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(tx - 7, -sH * 0.08);
      ctx.lineTo(tx, -sH * 0.08 - toothH * 0.72);
      ctx.lineTo(tx + 7, -sH * 0.08);
      ctx.closePath();
      ctx.fill();
    }

    // Triple-tiered sweeping pagoda roofs with sharp upturned horn eaves
    ctx.strokeStyle = 'rgba(255, 52, 66, 0.42)';
    ctx.lineWidth = 1.6;
    for (let tier = 0; tier < 3; tier++) {
      const yBase = -sH * (0.48 + tier * 0.17);
      const halfSpan = sW * (0.86 - tier * 0.18);
      const archH = sH * (0.14 - tier * 0.015);
      const lipUp = sH * 0.055;

      ctx.fillStyle = '#040102';
      ctx.beginPath();
      ctx.moveTo(-halfSpan, yBase - lipUp);
      ctx.quadraticCurveTo(-halfSpan * 0.55, yBase + archH * 0.25, 0, yBase - archH);
      ctx.quadraticCurveTo(halfSpan * 0.55, yBase + archH * 0.25, halfSpan, yBase - lipUp);
      ctx.lineTo(halfSpan * 0.88, yBase + archH * 0.35);
      ctx.quadraticCurveTo(0, yBase - archH * 0.15, -halfSpan * 0.88, yBase + archH * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Crown finial spire on top of shrine
    const spireY = -sH * 0.94;
    ctx.fillStyle = '#050102';
    ctx.beginPath();
    ctx.moveTo(-8, spireY + sH * 0.14);
    ctx.lineTo(0, spireY - sH * 0.12);
    ctx.lineTo(8, spireY + sH * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 7. Crimson sky lightning flashing behind clouds
    if (Math.sin(t * 23) > 0.72) {
      ctx.save();
      ctx.strokeStyle = '#ff2a3c';
      ctx.shadowColor = '#ff0022';
      ctx.shadowBlur = 22;
      ctx.lineWidth = 2.6;
      const seed = Math.floor(t * 15);
      let lx = ((Math.sin(seed * 19.3) * 0.4 + 0.5) * w);
      let ly = 0;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      for (let i = 0; i < 6; i++) {
        lx += Math.sin(seed + i * 7.1) * 65;
        ly += groundY / 6;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 8. Razor-white anime Cleave & Dismantle (解・捌) slash ribbons
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of this.slashes) {
      const p = s.life / s.maxLife;
      const alpha = Math.pow(1 - p, 1.4);
      ctx.strokeStyle = `rgba(255, 42, 62, ${(alpha * 0.85).toFixed(3)})`;
      ctx.lineWidth = s.width * (1.8 - p * 0.9);
      ctx.shadowColor = '#ff1e3c';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 245, 245, ${alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(1, s.width * 0.45 * (1 - p));
      ctx.stroke();
    }
    ctx.restore();

    // 9. Rising glowing embers & ash
    ctx.save();
    for (const e of this.embers) {
      const flicker = 0.65 + Math.sin(t * 10 + e.phase) * 0.35;
      ctx.fillStyle = `rgba(255, 130, 32, ${(e.alpha * flicker).toFixed(2)})`;
      ctx.shadowColor = '#ff4500';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(e.x * w, e.y * h, e.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Renders the 2.5s anime Hollow Purple (虚式「茈」) convergence & void detonation.
   */
  public renderHollowPurple(
    ctx: CanvasRenderingContext2D,
    t: number,
  ): { shakeX: number; shakeY: number } {
    const w = this.width;
    const h = this.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const minDim = Math.min(w, h);
    const maxR = Math.hypot(cx, cy);
    let shakeX = 0;
    let shakeY = 0;

    ctx.save();
    if (t < 1.25) {
      // Phase 1: Dual Red & Blue spiraling convergence
      const p = t / 1.25;
      const eased = p * p * (3 - 2 * p);
      const sep = (1 - eased) * Math.min(w * 0.36, 320);
      const orbR = minDim * (0.075 + eased * 0.065);

      ctx.fillStyle = `rgba(8, 2, 20, ${(0.38 + p * 0.42).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);

      // Lensing swirl halo at midpoint as power builds
      if (p > 0.25) {
        const ringAlpha = ((p - 0.25) / 0.75) * 0.55;
        ctx.strokeStyle = `rgba(192, 132, 252, ${ringAlpha.toFixed(3)})`;
        ctx.lineWidth = 2 + p * 3;
        ctx.beginPath();
        ctx.arc(cx, cy, orbR * (2.6 - p * 1.1), 0, Math.PI * 2);
        ctx.stroke();
      }

      // Orbiting blue (left) and red (right) orbs
      const wobbleY = Math.sin(t * 14) * 14 * (1 - eased);
      this.drawOrb(ctx, cx - sep, cy + wobbleY, orbR, '#00e5ff', 'rgba(29, 78, 216, 0.42)');
      this.drawOrb(ctx, cx + sep, cy - wobbleY, orbR, '#ff1e4d', 'rgba(185, 28, 28, 0.42)');

      // Dramatic anime flash-rim right before impact
      if (p > 0.65) {
        const s = (p - 0.65) / 0.35;
        shakeX = (Math.random() - 0.5) * 10 * s;
        shakeY = (Math.random() - 0.5) * 10 * s;
      }

      const fontSize = Math.max(14, Math.min(28, Math.round(w * 0.028)));
      ctx.font = `900 italic ${fontSize}px 'Inter', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(243, 232, 255, ${(0.55 + p * 0.45).toFixed(2)})`;
      ctx.shadowColor = '#a855f7';
      ctx.shadowBlur = 18;
      ctx.fillText('BLUE × RED  ·  蒼 × 赫', cx, cy + minDim * 0.27);
    } else {
      // Phase 2: Imaginary Mass void detonation!
      const p = Math.min(1, (t - 1.25) / 1.25);
      const blastR = minDim * 0.14 + Math.pow(p, 0.68) * maxR * 1.25;
      const fade = Math.max(0, 1 - Math.pow(p, 1.35));

      shakeX = (Math.random() - 0.5) * 24 * fade;
      shakeY = (Math.random() - 0.5) * 24 * fade;

      // Iconic 2-frame stark anime white/black impact cut
      if (p < 0.07) {
        ctx.fillStyle = '#070010';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath();
        ctx.arc(cx, cy, minDim * 0.28, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Expanding violet-white shockwave sphere
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createRadialGradient(cx, cy, Math.max(0, blastR * 0.2), cx, cy, blastR);
        grad.addColorStop(0, `rgba(255, 255, 255, ${(0.92 * fade).toFixed(3)})`);
        grad.addColorStop(0.28, `rgba(216, 180, 254, ${(0.9 * fade).toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(147, 51, 234, ${(0.78 * fade).toFixed(3)})`);
        grad.addColorStop(0.82, `rgba(88, 28, 135, ${(0.35 * fade).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, blastR, 0, Math.PI * 2);
        ctx.fill();

        // Radial anime speed lines exploding outward
        ctx.strokeStyle = `rgba(245, 224, 255, ${(0.7 * fade).toFixed(3)})`;
        ctx.lineWidth = 2.2;
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2 + p * 0.4;
          const r1 = minDim * 0.16 + p * maxR * 0.35;
          const r2 = r1 + minDim * (0.28 + (i % 3) * 0.12);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
          ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';
      }

      // Razor shockwave ring edge
      ctx.strokeStyle = `rgba(243, 232, 255, ${(fade * 0.95).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, 8 * fade);
      ctx.beginPath();
      ctx.arc(cx, cy, blastR * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      // Void singularity core shrinking smoothly
      const coreR = Math.max(2, minDim * 0.16 * (1 - p * 0.72));
      ctx.fillStyle = `rgba(4, 0, 12, ${(0.95 * fade).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(233, 213, 255, ${fade.toFixed(3)})`;
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Title banner
      const titleSize = Math.max(24, Math.min(68, Math.round(w * 0.064)));
      ctx.font = `900 italic ${titleSize}px 'Inter', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 34;
      ctx.lineWidth = Math.max(3.5, titleSize * 0.1);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
      ctx.strokeText('HOLLOW PURPLE', cx, cy);
      ctx.fillStyle = `rgba(255, 255, 255, ${fade.toFixed(3)})`;
      ctx.fillText('HOLLOW PURPLE', cx, cy);

      ctx.font = `700 ${Math.max(14, Math.round(titleSize * 0.36))}px 'JetBrains Mono', monospace`;
      ctx.fillStyle = `rgba(233, 213, 255, ${fade.toFixed(3)})`;
      ctx.fillText('虚式「茈」', cx, cy + titleSize * 0.82);
    }
    ctx.restore();

    return { shakeX, shakeY };
  }

  private drawOrb(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    coreColor: string,
    glowColor: string,
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const outer = ctx.createRadialGradient(x, y, 0, x, y, r * 2.3);
    outer.addColorStop(0, coreColor);
    outer.addColorStop(0.35, glowColor);
    outer.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.3, 0, Math.PI * 2);
    ctx.fill();

    const core = ctx.createRadialGradient(x, y, 0, x, y, r * 0.78);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.45, coreColor);
    core.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
