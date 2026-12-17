import {
  drawDitheredCircle,
  drawPixelCircle,
  drawPixelLine,
  drawPixelPolygon,
  fillPixelCircle,
} from './pixelDraw';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  drag: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
}

export interface Telegraph {
  kind: 'circle' | 'line' | 'ring';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  radius: number;
  maxRadius?: number;
  width?: number;
  timer: number;
  duration: number;
  color: string;
  label?: string;
}

export interface HazardZone {
  kind: 'ice_zone' | 'void_blast' | 'beam' | 'shockwave_ring';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  radius: number;
  maxRadius?: number;
  width?: number;
  life: number;
  maxLife: number;
  color: string;
  damageAppliedToPlayer: boolean;
  evadedByDash?: boolean;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  alpha: number;
}

export interface ResidualBeam {
  x: number;
  y: number;
  x2: number;
  y2: number;
  width: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface StarFlash {
  x: number;
  y: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

const BRAZIER_FLAME_POINTS: Array<[number, number]> = [
  [12, 37],
  [464, 37],
  [12, 237],
  [464, 237],
  [162, 19],
  [314, 19],
];

const ditherLightCache = new Map<string, HTMLCanvasElement>();

function getDitherLightSprite(color: string, radius = 26): HTMLCanvasElement {
  const key = `${color}_${radius}`;
  const cached = ditherLightCache.get(key);
  if (cached) return cached;

  const size = radius * 2 + 2;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const cctx = c.getContext('2d');
  if (cctx) {
    cctx.fillStyle = color;
    drawDitheredCircle(cctx, radius + 1, radius + 1, radius, 0.95);
  }
  ditherLightCache.set(key, c);
  return c;
}

export class EffectsManager {
  particles: Particle[] = [];
  ambientParticles: AmbientParticle[] = [];
  shockwaves: Shockwave[] = [];
  telegraphs: Telegraph[] = [];
  hazards: HazardZone[] = [];
  residualBeams: ResidualBeam[] = [];
  starFlashes: StarFlash[] = [];
  texts: FloatingText[] = [];
  shakeTime = 0;
  shakeIntensity = 0;
  flashAlpha = 0;
  flashColor = '#67e8f9';
  private ambientSpawnTimer = 0;

  clear(): void {
    this.particles.length = 0;
    this.ambientParticles.length = 0;
    this.shockwaves.length = 0;
    this.telegraphs.length = 0;
    this.hazards.length = 0;
    this.residualBeams.length = 0;
    this.starFlashes.length = 0;
    this.texts.length = 0;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.flashAlpha = 0;
    this.ambientSpawnTimer = 0;
  }

  addShake(intensity: number, duration: number, enabled: boolean): void {
    if (!enabled) return;
    // Cap shake intensity so bullets always remain readable
    this.shakeIntensity = Math.min(4.5, Math.max(this.shakeIntensity, intensity));
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  addScreenFlash(color: string, alpha = 0.25): void {
    this.flashColor = color;
    this.flashAlpha = Math.min(0.52, Math.max(this.flashAlpha, alpha));
  }

  spawnParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    speedMin: number,
    speedMax: number,
    life = 0.35,
    size = 2
  ): void {
    const cap = 260;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= cap) {
        this.particles.shift();
      }
      const angle = Math.random() * Math.PI * 2;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: life,
        size,
        color,
        drag: 0.92,
      });
    }
  }

  spawnDirectionalParticles(
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    spreadRad: number,
    count: number,
    color: string,
    speedMin: number,
    speedMax: number,
    life = 0.28,
    size = 2
  ): void {
    const cap = 260;
    const baseAngle = Math.atan2(dirY, dirX);
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= cap) {
        this.particles.shift();
      }
      const angle = baseAngle + (Math.random() - 0.5) * spreadRad;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: life,
        size,
        color,
        drag: 0.9,
      });
    }
  }

  spawnShockwave(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    duration = 0.28,
    lineWidth = 2
  ): void {
    this.shockwaves.push({
      x,
      y,
      radius: 4,
      maxRadius,
      life: duration,
      maxLife: duration,
      color,
      lineWidth,
    });
  }

  spawnText(x: number, y: number, text: string, color: string): void {
    this.texts.push({
      x,
      y,
      vy: -24,
      text,
      color,
      life: 0.65,
      maxLife: 0.65,
    });
  }

  spawnStarFlash(
    x: number,
    y: number,
    size = 8,
    color = '#67e8f9',
    duration = 0.22
  ): void {
    this.starFlashes.push({
      x,
      y,
      size,
      color,
      life: duration,
      maxLife: duration,
    });
  }

  update(dt: number): void {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeIntensity = 0;
    }
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.8);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const d = Math.pow(p.drag, dt * 60);
      p.vx *= d;
      p.vy *= d;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const progress = 1 - s.life / s.maxLife;
      s.radius = 4 + (s.maxRadius - 4) * (1 - Math.pow(1 - progress, 2));
    }

    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.timer -= dt;
      if (t.timer <= 0) {
        this.telegraphs.splice(i, 1);
      }
    }

    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      if (h.life <= 0) {
        if (h.kind === 'beam' && h.x2 !== undefined && h.y2 !== undefined) {
          this.residualBeams.push({
            x: h.x,
            y: h.y,
            x2: h.x2,
            y2: h.y2,
            width: Math.max(4, Math.round((h.width ?? 12) * 0.55)),
            color: h.color,
            life: 0.42,
            maxLife: 0.42,
          });
          for (let s = 1; s <= 6; s++) {
            const t = s / 7;
            this.spawnParticles(
              h.x + (h.x2 - h.x) * t,
              h.y + (h.y2 - h.y) * t,
              1,
              h.color,
              6,
              22,
              0.26,
              1
            );
          }
        }
        this.hazards.splice(i, 1);
        continue;
      }
      if (h.kind === 'shockwave_ring' && h.maxRadius) {
        const progress = 1 - h.life / h.maxLife;
        h.radius = 12 + (h.maxRadius - 12) * progress;
      }
    }

    for (let i = this.residualBeams.length - 1; i >= 0; i--) {
      this.residualBeams[i].life -= dt;
      if (this.residualBeams[i].life <= 0) {
        this.residualBeams.splice(i, 1);
      }
    }

    for (let i = this.starFlashes.length - 1; i >= 0; i--) {
      this.starFlashes[i].life -= dt;
      if (this.starFlashes[i].life <= 0) {
        this.starFlashes.splice(i, 1);
      }
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const tx = this.texts[i];
      tx.life -= dt;
      if (tx.life <= 0) {
        this.texts.splice(i, 1);
        continue;
      }
      tx.y += tx.vy * dt;
    }
  }

  updateAmbient(dt: number, bossId: number, bossPhase: number): void {
    this.ambientSpawnTimer -= dt;
    const targetCap = bossPhase >= 3 ? 46 : bossPhase >= 2 ? 36 : 26;
    const spawnInterval = bossPhase >= 3 ? 0.045 : 0.075;

    if (this.ambientSpawnTimer <= 0 && this.ambientParticles.length < targetCap) {
      this.ambientSpawnTimer = spawnInterval;
      if (bossId === 0) {
        // Rising embers
        const fromBrazier = Math.random() < 0.45;
        const brazier = BRAZIER_FLAME_POINTS[Math.floor(Math.random() * BRAZIER_FLAME_POINTS.length)];
        const x = fromBrazier ? brazier[0] + (Math.random() - 0.5) * 6 : 24 + Math.random() * 432;
        const y = fromBrazier ? brazier[1] : 40 + Math.random() * 205;
        this.ambientParticles.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 14,
          vy: -14 - Math.random() * 18,
          life: 1.1 + Math.random() * 0.9,
          maxLife: 2.0,
          color: Math.random() < 0.5 ? '#fb923c' : '#fde047',
          alpha: 0.36,
        });
      } else if (bossId === 1) {
        // Drifting frost crystals
        this.ambientParticles.push({
          x: 24 + Math.random() * 432,
          y: 28 + Math.random() * 12,
          vx: -10 + Math.random() * 18,
          vy: 14 + Math.random() * 16,
          life: 1.6 + Math.random() * 1.2,
          maxLife: 2.8,
          color: Math.random() < 0.55 ? '#bae6fd' : '#38bdf8',
          alpha: 0.35,
        });
      } else if (bossId === 2) {
        // Floating abyssal void motes
        this.ambientParticles.push({
          x: 24 + Math.random() * 432,
          y: 34 + Math.random() * 212,
          vx: (Math.random() - 0.5) * 10,
          vy: -7 - Math.random() * 10,
          life: 1.3 + Math.random() * 1.1,
          maxLife: 2.4,
          color: Math.random() < 0.5 ? '#c084fc' : '#e879f9',
          alpha: 0.32,
        });
      } else {
        // Mirror King: silver/cyan dust, or tri-elemental sparks in Phase 3!
        let color = Math.random() < 0.5 ? '#67e8f9' : '#e2e8f0';
        if (bossPhase >= 3) {
          const r = Math.random();
          color = r < 0.33 ? '#fb923c' : r < 0.66 ? '#38bdf8' : '#facc15';
        }
        this.ambientParticles.push({
          x: 24 + Math.random() * 432,
          y: 34 + Math.random() * 212,
          vx: (Math.random() - 0.5) * 12,
          vy: -9 - Math.random() * 12,
          life: 1.2 + Math.random() * 1.0,
          maxLife: 2.2,
          color,
          alpha: bossPhase >= 3 ? 0.42 : 0.32,
        });
      }
    }

    for (let i = this.ambientParticles.length - 1; i >= 0; i--) {
      const a = this.ambientParticles[i];
      a.life -= dt;
      if (a.life <= 0) {
        this.ambientParticles.splice(i, 1);
        continue;
      }
      a.x += a.vx * dt;
      a.y += a.vy * dt;
    }
  }

  renderArenaAtmosphere(
    ctx: CanvasRenderingContext2D,
    bossId: number,
    bossPhase: number,
    time: number
  ): void {
    const cx = 240;
    const cy = 140;

    // Mirror King Phase 3 dramatic arena color shift + tri-elemental floor sigil
    if (bossId === 3 && bossPhase >= 3) {
      ctx.save();
      ctx.fillStyle = 'rgba(46, 16, 101, 0.24)';
      ctx.fillRect(22, 30, 436, 220);

      // Corner fractured pixel light rays
      ctx.globalAlpha = 0.14 + 0.05 * Math.sin(time * 4);
      ctx.fillStyle = '#67e8f9';
      drawPixelLine(ctx, 22, 30, 135, 110, 1);
      drawPixelLine(ctx, 458, 30, 345, 110, 1);
      drawPixelLine(ctx, 22, 250, 135, 175, 1);
      drawPixelLine(ctx, 458, 250, 345, 175, 1);

      // Rotating tri-elemental inner pixel triangles (Fire / Ice / Lightning)
      const colors = ['#f97316', '#38bdf8', '#facc15'];
      for (let tri = 0; tri < 3; tri++) {
        ctx.fillStyle = colors[tri];
        ctx.globalAlpha = 0.24;
        const baseA = time * (tri % 2 === 0 ? 0.55 : -0.45) + (tri * Math.PI * 2) / 9;
        const r = 52 + tri * 12;
        const verts: Array<[number, number]> = [];
        for (let v = 0; v < 3; v++) {
          const a = baseA + (v * Math.PI * 2) / 3;
          verts.push([Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r)]);
        }
        drawPixelPolygon(ctx, verts, true, 1);
      }
      ctx.restore();
    }

    // Subtle rotating outer rune markers for all bosses (accelerates in Phase 2+)
    const runeColors = ['#f97316', '#38bdf8', '#c084fc', '#67e8f9'];
    const runeColor = runeColors[bossId] ?? '#67e8f9';
    const rotSpeed = bossPhase >= 3 ? 0.75 : bossPhase >= 2 ? 0.45 : 0.22;
    ctx.save();
    ctx.fillStyle = runeColor;
    ctx.globalAlpha = bossPhase >= 2 ? 0.28 : 0.16;
    for (let i = 0; i < 8; i++) {
      const a = time * rotSpeed + (i * Math.PI) / 4;
      const rx = Math.round(cx + Math.cos(a) * 68);
      const ry = Math.round(cy + Math.sin(a) * 68);
      ctx.fillRect(rx - 1, ry - 1, 2, 2);
    }
    ctx.restore();

    // Animated brazier flames + flickering Bayer-dithered torchlight on the 6 arena braziers
    const flicker = Math.floor(time * 10);
    for (let idx = 0; idx < BRAZIER_FLAME_POINTS.length; idx++) {
      const [bx, by] = BRAZIER_FLAME_POINTS[idx];
      let flameColor = runeColor;
      if (bossId === 3 && bossPhase >= 3) {
        const triCols = ['#f97316', '#38bdf8', '#facc15'];
        flameColor = triCols[(idx + Math.floor(time * 2)) % 3];
      }
      const lightSprite = getDitherLightSprite(flameColor, 26);
      const pulseAlpha = 0.08 + 0.04 * Math.sin(time * 7.5 + idx * 1.9);
      ctx.save();
      ctx.globalAlpha = pulseAlpha;
      ctx.drawImage(
        lightSprite,
        Math.round(bx + 2 - lightSprite.width * 0.5),
        Math.round(by + 1 - lightSprite.height * 0.5)
      );
      ctx.restore();

      const hOffset = (flicker + idx) % 3;
      ctx.fillStyle = flameColor;
      ctx.fillRect(bx, by - hOffset, 4, 2);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(bx + 1, by - (hOffset % 2), 2, 1);
    }

    // Ambient background motes (rendered behind bullets & characters)
    for (const a of this.ambientParticles) {
      const ratio = Math.min(1, a.life / Math.min(0.4, a.maxLife));
      ctx.save();
      ctx.globalAlpha = a.alpha * ratio;
      ctx.fillStyle = a.color;
      ctx.fillRect(Math.round(a.x), Math.round(a.y), 1, 1);
      ctx.restore();
    }
  }

  getShakeOffset(): { ox: number; oy: number } {
    if (this.shakeTime <= 0 || this.shakeIntensity <= 0) {
      return { ox: 0, oy: 0 };
    }
    return {
      ox: Math.round((Math.random() * 2 - 1) * this.shakeIntensity),
      oy: Math.round((Math.random() * 2 - 1) * this.shakeIntensity),
    };
  }

  renderUnderlay(ctx: CanvasRenderingContext2D): void {
    // Draw crisp pixel telegraphs on the floor
    for (const t of this.telegraphs) {
      const p = 1 - Math.max(0, t.timer) / t.duration;
      ctx.save();
      if (t.kind === 'circle') {
        ctx.fillStyle = t.color;
        ctx.globalAlpha = 0.14;
        fillPixelCircle(ctx, t.x, t.y, t.radius);

        // Outer dashed pixel warning ring + shrinking timing ring
        ctx.globalAlpha = 0.9;
        drawPixelCircle(ctx, t.x, t.y, t.radius, 1, 3, 3);

        ctx.globalAlpha = 0.72;
        drawPixelCircle(ctx, t.x, t.y, Math.max(2, Math.round(t.radius * (1 - p))), 1);

        // Crisp center crosshair pixel marker
        ctx.globalAlpha = 0.85;
        ctx.fillRect(Math.round(t.x) - 3, Math.round(t.y), 7, 1);
        ctx.fillRect(Math.round(t.x), Math.round(t.y) - 3, 1, 7);
      } else if (t.kind === 'line' && t.x2 !== undefined && t.y2 !== undefined) {
        ctx.fillStyle = t.color;
        ctx.globalAlpha = 0.28 + 0.5 * p;
        const w = Math.max(1, Math.round((t.width ?? 10) * (1 - 0.5 * p)));
        drawPixelLine(ctx, t.x, t.y, t.x2, t.y2, w, 5, 3);
        if (p > 0.65) {
          ctx.globalAlpha = 0.8;
          ctx.fillStyle = '#f8fafc';
          drawPixelLine(ctx, t.x, t.y, t.x2, t.y2, 1);
        }
      } else if (t.kind === 'ring') {
        ctx.fillStyle = t.color;
        ctx.globalAlpha = 0.35 + 0.5 * p;
        drawPixelCircle(ctx, t.x, t.y, Math.round(t.radius * (0.4 + 0.6 * p)), 2, 4, 3);
      }
      ctx.restore();
    }

    // Draw active pixel ground hazards
    for (const h of this.hazards) {
      const alpha = Math.min(1, h.life / Math.min(0.25, h.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      if (h.kind === 'ice_zone') {
        const hx = Math.round(h.x);
        const hy = Math.round(h.y);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
        fillPixelCircle(ctx, hx, hy, h.radius);
        ctx.fillStyle = '#7dd3fc';
        drawPixelCircle(ctx, hx, hy, h.radius, 1);
        // Pixel frost glints inside the ice patch
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(hx - 6, hy - 4, 2, 1);
        ctx.fillRect(hx + 5, hy + 3, 2, 1);
        ctx.fillRect(hx - 2, hy + 7, 1, 2);
        ctx.fillRect(hx + 3, hy - 7, 1, 2);
      } else if (h.kind === 'void_blast') {
        ctx.fillStyle = 'rgba(168, 85, 247, 0.42)';
        fillPixelCircle(ctx, h.x, h.y, h.radius);
        ctx.fillStyle = '#f0abfc';
        drawPixelCircle(ctx, h.x, h.y, h.radius, 2);
      } else if (h.kind === 'beam' && h.x2 !== undefined && h.y2 !== undefined) {
        const w = Math.max(4, Math.round(h.width ?? 12));
        ctx.fillStyle = h.color;
        drawPixelLine(ctx, h.x, h.y, h.x2, h.y2, w);
        ctx.fillStyle = '#fdf4ff';
        drawPixelLine(ctx, h.x, h.y, h.x2, h.y2, Math.max(2, Math.round(w * 0.35)));
      } else if (h.kind === 'shockwave_ring') {
        const ringW = Math.max(2, Math.round(h.width ?? 5));
        ctx.fillStyle = h.color;
        drawPixelCircle(ctx, h.x, h.y, Math.round(h.radius), ringW);
        ctx.fillStyle = '#fef08a';
        drawPixelCircle(ctx, h.x, h.y, Math.max(2, Math.round(h.radius) - 1), 1);
      }
      ctx.restore();
    }
    // Residual beam afterglow trails
    for (const r of this.residualBeams) {
      const ratio = Math.max(0, r.life / r.maxLife);
      const w = Math.max(1, Math.round(r.width * ratio));
      ctx.save();
      ctx.globalAlpha = 0.42 * ratio;
      ctx.fillStyle = r.color;
      drawPixelLine(ctx, r.x, r.y, r.x2, r.y2, w);
      ctx.globalAlpha = 0.5 * ratio;
      ctx.fillStyle = '#fdf4ff';
      drawPixelLine(ctx, r.x, r.y, r.x2, r.y2, 1);
      ctx.restore();
    }
  }

  renderOverlay(ctx: CanvasRenderingContext2D, lowHpActive = false, time = 0): void {
    // Pixel shockwaves
    for (const s of this.shockwaves) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      drawPixelCircle(ctx, s.x, s.y, Math.round(s.radius), Math.max(1, Math.round(s.lineWidth)));
      ctx.restore();
    }

    // Star-flash deflection & impact afterglows
    for (const sf of this.starFlashes) {
      const ratio = Math.max(0, sf.life / sf.maxLife);
      const arm = Math.max(2, Math.round(sf.size * ratio));
      const sx = Math.round(sf.x);
      const sy = Math.round(sf.y);
      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 1.25);
      ctx.fillStyle = sf.color;
      ctx.fillRect(sx - arm, sy, arm * 2 + 1, 1);
      ctx.fillRect(sx, sy - arm, 1, arm * 2 + 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 1, sy - 1, 3, 3);
      ctx.restore();
    }

    // Crisp pixel particles
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - p.size * 0.5), Math.round(p.y - p.size * 0.5), p.size, p.size);
      ctx.restore();
    }

    // Floating combat feedback text (pixel-sharp monospace)
    for (const tx of this.texts) {
      const alpha = Math.min(1, (tx.life / tx.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '8px "Galmuri9", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#05070e';
      ctx.fillText(tx.text, Math.round(tx.x) + 1, Math.round(tx.y) + 1);
      ctx.fillStyle = tx.color;
      ctx.fillText(tx.text, Math.round(tx.x), Math.round(tx.y));
      ctx.restore();
    }

    // Low-HP (1 HP) pulsing pixel crimson perimeter & dithered corner vignette
    if (lowHpActive) {
      const heartbeat = Math.pow(0.5 + 0.5 * Math.sin(time * 6.2), 1.6);
      const outerAlpha = 0.22 + 0.34 * heartbeat;
      const innerAlpha = 0.08 + 0.16 * heartbeat;

      ctx.save();
      ctx.fillStyle = '#dc2626';
      ctx.globalAlpha = outerAlpha;
      ctx.fillRect(0, 0, 480, 3);
      ctx.fillRect(0, 267, 480, 3);
      ctx.fillRect(0, 3, 3, 264);
      ctx.fillRect(477, 3, 3, 264);

      ctx.fillStyle = '#ef4444';
      ctx.globalAlpha = innerAlpha;
      ctx.fillRect(3, 3, 474, 2);
      ctx.fillRect(3, 265, 474, 2);
      ctx.fillRect(3, 5, 2, 260);
      ctx.fillRect(475, 5, 2, 260);

      // Stepped pixel-art dithered corner danger wedges (leaves center arena unobstructed)
      const cornerDepth = 22;
      for (let y = 0; y < cornerDepth; y += 2) {
        const span = cornerDepth - y;
        for (let x = 0; x < span; x += 2) {
          if ((x + y) % 4 !== 0) continue;
          const fade = 1 - (x + y) / (cornerDepth * 1.1);
          if (fade <= 0) continue;
          ctx.globalAlpha = outerAlpha * 0.85 * fade;
          ctx.fillRect(x, y, 2, 2);
          ctx.fillRect(478 - x, y, 2, 2);
          ctx.fillRect(x, 268 - y, 2, 2);
          ctx.fillRect(478 - x, 268 - y, 2, 2);
        }
      }
      ctx.restore();
    }

    // Subtle screen flash on parry or release
    if (this.flashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, 480, 270);
      ctx.restore();
    }
  }
}
