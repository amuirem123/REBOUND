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
  kind: 'ice_zone' | 'frost_shatter' | 'void_blast' | 'fire_slam' | 'beam' | 'shockwave_ring' | 'arena_cover_wave';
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
  guardedByPillar?: boolean;
}

export interface ArenaPillar {
  x: number;
  y: number;
  radius: number;
  state: 'telegraph' | 'rising' | 'standing' | 'crumbling';
  timer: number;
  duration: number;
  riseProgress: number;
  eruptDamageApplied: boolean;
  theme?: 'mirror';
}

export interface IcePillar {
  x: number;
  y: number;
  radius: number;
  impactRadius: number;
  explodeRadius: number;
  state: 'telegraph' | 'falling' | 'standing';
  timer: number;
  duration: number;
  fallHeight: number;
  theme?: 'mirror';
}

export interface MagneticField {
  x: number;
  y: number;
  radius: number;
  startRadius: number;
  targetRadius: number;
  state: 'shrinking' | 'locked' | 'fading';
  timer: number;
  duration: number;
  pulseTime: number;
  theme?: 'mirror';
}

export interface VoidRift {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  openTime: number;
  pulseTime: number;
}

export interface BlackHole {
  x: number;
  y: number;
  radius: number;
  charge: number;
  maxCharge: number;
  state: 'spawning' | 'active' | 'swallowing';
  timer: number;
  duration: number;
  pulseTime: number;
  flashTimer: number;
  swallowStartRadius: number;
  swallowTargetX: number;
  swallowTargetY: number;
}

export interface PrismNode {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  pulseTime: number;
  flashTimer: number;
}

export interface FrostBlossom {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  pulseTime: number;
  rotation: number;
}

export interface MirrorCrack {
  x: number;
  y: number;
  rays: Array<{
    angle: number;
    len: number;
    kinks: Array<{ dx: number; dy: number }>;
  }>;
  life: number;
  maxLife: number;
  persistent: boolean;
}

export function isPointBehindPillar(
  px: number,
  py: number,
  originX: number,
  originY: number,
  pillars: ArenaPillar[]
): boolean {
  const playerDx = px - originX;
  const playerDy = py - originY;
  const playerDist = Math.hypot(playerDx, playerDy);
  if (playerDist < 1) return false;
  const playerAngle = Math.atan2(playerDy, playerDx);

  for (const pillar of pillars) {
    if (pillar.state !== 'standing' && pillar.state !== 'rising') continue;
    const pDx = pillar.x - originX;
    const pDy = pillar.y - originY;
    const pDist = Math.hypot(pDx, pDy);
    if (pDist < 1 || playerDist <= pDist + pillar.radius * 0.25) continue;

    const pAngle = Math.atan2(pDy, pDx);
    let diff = playerAngle - pAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const halfCone = Math.asin(Math.min(0.95, (pillar.radius + 3.5) / pDist));
    if (Math.abs(diff) <= halfCone) {
      return true;
    }
  }
  return false;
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

const iceSpearCache = new Map<string, HTMLCanvasElement>();

function getIceSpearSprite(flash: boolean, isMirror = false): HTMLCanvasElement {
  const key = `${flash ? 1 : 0}_${isMirror ? 'm' : 'i'}`;
  const cached = iceSpearCache.get(key);
  if (cached) return cached;

  const w = 44;
  const h = 56;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return c;
  g.imageSmoothingEnabled = false;

  const tipX = 20;
  const tipY = 50;
  const dirX = 0.16;
  const dirY = -0.987;
  const perpX = 0.987;
  const perpY = 0.16;

  const pt = (along: number, side: number): [number, number] => [
    Math.round(tipX + dirX * along + perpX * side),
    Math.round(tipY + dirY * along + perpY * side),
  ];

  const drawDiamond = (along: number, side: number, r: number, color: string): void => {
    const [cx, cy] = pt(along, side);
    g.fillStyle = color;
    for (let dy = -r; dy <= r; dy++) {
      const span = r - Math.abs(dy);
      g.fillRect(cx - span, cy + dy, span * 2 + 1, 1);
    }
  };

  const drawSegment = (
    a1: number,
    s1: number,
    a2: number,
    s2: number,
    width: number,
    color: string
  ): void => {
    const [x1, y1] = pt(a1, s1);
    const [x2, y2] = pt(a2, s2);
    g.fillStyle = color;
    drawPixelLine(g, x1, y1, x2, y2, width);
  };

  const outline = isMirror ? '#1e1b4b' : '#082f49';
  const darkIce = isMirror
    ? flash ? '#a5b4fc' : '#4338ca'
    : flash ? '#7dd3fc' : '#0284c7';
  const midIce = isMirror
    ? flash ? '#e0e7ff' : '#818cf8'
    : flash ? '#bae6fd' : '#38bdf8';
  const aqua = isMirror
    ? flash ? '#ffffff' : '#67e8f9'
    : flash ? '#e0f2fe' : '#67e8f9';
  const glint = '#ffffff';

  // 1. Crisp dark outer outline
  drawSegment(0, 0, 46, 0, 3, outline); // main shaft
  drawSegment(1, 0, 12, 0, 6, outline); // plunged spearhead base
  drawDiamond(15, 0, 4, outline); // central guard crystal
  drawDiamond(25, 0, 2, outline); // mid shaft node
  drawDiamond(43, 0, 3, outline); // top collar
  drawSegment(44, 0, 48, 0, 2, outline); // finial tip
  // Sweeping twin wing-prongs
  drawSegment(8, -1.5, 16, -7.5, 4, outline);
  drawSegment(16, -7.5, 27, -14, 3, outline);
  drawDiamond(16, -7.5, 3, outline);
  drawSegment(8, 1.5, 16, 7.5, 4, outline);
  drawSegment(16, 7.5, 27, 14, 3, outline);
  drawDiamond(16, 7.5, 3, outline);

  // 2. Deep ice body
  drawSegment(1, 0, 46, 0, 2, darkIce);
  drawSegment(2, 0, 12, 0, 4, darkIce);
  drawDiamond(15, 0, 3, darkIce);
  drawDiamond(25, 0, 1, darkIce);
  drawDiamond(43, 0, 2, darkIce);
  drawSegment(44, 0, 47, 0, 1, darkIce);
  drawSegment(8, -1.5, 16, -7.5, 2, darkIce);
  drawSegment(16, -7.5, 26.5, -13.7, 1, darkIce);
  drawDiamond(16, -7.5, 2, darkIce);
  drawSegment(8, 1.5, 16, 7.5, 2, darkIce);
  drawSegment(16, 7.5, 26.5, 13.7, 1, darkIce);
  drawDiamond(16, 7.5, 2, darkIce);

  // 3. Mid cyan facets (left-lit crystal planes)
  drawSegment(2, -0.5, 45, -0.5, 1, midIce);
  drawSegment(3, -1, 11, -1, 2, midIce);
  drawDiamond(15, -0.5, 2, midIce);
  drawDiamond(43, -0.4, 1, midIce);
  drawSegment(9, -2, 25.5, -13, 1, midIce);
  drawDiamond(16, -7.5, 1, midIce);
  drawSegment(9, 1.5, 22, 11, 1, midIce);

  // 4. Aquamarine & white specular crystal highlights
  drawSegment(12, -0.6, 42, -0.6, 1, aqua);
  drawSegment(4, -0.7, 10, -0.7, 1, aqua);
  drawSegment(10, -2.5, 26, -13.4, 1, aqua);
  drawSegment(18, 8.5, 26, 13.4, 1, aqua);
  drawDiamond(15, 0, 1, glint);
  drawDiamond(16, -7.5, 1, glint);
  drawDiamond(16, 7.5, 1, aqua);
  drawDiamond(43, 0, 1, glint);
  const [fx, fy] = pt(47, 0);
  g.fillStyle = glint;
  g.fillRect(fx, fy, 1, 1);
  const [lx, ly] = pt(26, -13.5);
  g.fillRect(lx, ly, 1, 1);
  const [rx, ry] = pt(26, 13.5);
  g.fillRect(rx, ry, 1, 1);

  iceSpearCache.set(key, c);
  return c;
}

export class EffectsManager {
  particles: Particle[] = [];
  ambientParticles: AmbientParticle[] = [];
  shockwaves: Shockwave[] = [];
  telegraphs: Telegraph[] = [];
  hazards: HazardZone[] = [];
  pillars: ArenaPillar[] = [];
  icePillars: IcePillar[] = [];
  magneticField: MagneticField | null = null;
  voidRifts: VoidRift[] = [];
  blackHole: BlackHole | null = null;
  prismNodes: PrismNode[] = [];
  frostBlossoms: FrostBlossom[] = [];
  mirrorCracks: MirrorCrack[] = [];
  mirrorFinaleBorderActive = false;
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
    this.pillars.length = 0;
    this.icePillars.length = 0;
    this.magneticField = null;
    this.voidRifts.length = 0;
    this.blackHole = null;
    this.prismNodes.length = 0;
    this.frostBlossoms.length = 0;
    this.mirrorCracks.length = 0;
    this.mirrorFinaleBorderActive = false;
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

  spawnMirrorCrack(
    x: number,
    y: number,
    rayCount = 9,
    maxLen = 280,
    duration = 1.8,
    persistent = false
  ): void {
    const rays: MirrorCrack['rays'] = [];
    for (let i = 0; i < rayCount; i++) {
      const baseAngle = (Math.PI * 2 * i) / rayCount + (Math.random() - 0.5) * 0.35;
      const len = maxLen * (0.65 + Math.random() * 0.45);
      const segs = 5 + Math.floor(Math.random() * 3);
      const kinks: Array<{ dx: number; dy: number }> = [];
      let curX = 0;
      let curY = 0;
      for (let s = 1; s <= segs; s++) {
        const segDist = (len / segs) * (0.85 + Math.random() * 0.3);
        const a = baseAngle + (Math.random() - 0.5) * 0.45;
        curX += Math.cos(a) * segDist;
        curY += Math.sin(a) * segDist;
        kinks.push({ dx: curX, dy: curY });
      }
      rays.push({ angle: baseAngle, len, kinks });
    }
    this.mirrorCracks.push({ x, y, rays, life: duration, maxLife: duration, persistent });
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

  update(dt: number): { iceLanded: number; iceShattered: number; blackHoleSwallowed: boolean } {
    let iceLanded = 0;
    let iceShattered = 0;
    let blackHoleSwallowed = false;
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
      if ((h.kind === 'shockwave_ring' || h.kind === 'arena_cover_wave') && h.maxRadius) {
        const progress = 1 - h.life / h.maxLife;
        h.radius = 12 + (h.maxRadius - 12) * progress;
      }
    }

    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const pil = this.pillars[i];
      if (pil.state === 'telegraph') {
        pil.timer -= dt;
        if (pil.timer <= 0) {
          pil.state = 'rising';
          pil.duration = 0.22;
          pil.timer = 0.22;
          pil.riseProgress = 0;
          pil.eruptDamageApplied = false;
          this.spawnShockwave(pil.x, pil.y, 26, '#f97316', 0.28, 2);
          this.spawnParticles(pil.x, pil.y, 14, '#fb923c', 25, 85, 0.36, 2);
        }
      } else if (pil.state === 'rising') {
        pil.timer -= dt;
        pil.riseProgress = Math.min(1, 1 - pil.timer / Math.max(0.01, pil.duration));
        if (pil.timer <= 0) {
          pil.state = 'standing';
          pil.riseProgress = 1;
        }
      } else if (pil.state === 'crumbling') {
        pil.timer -= dt;
        pil.riseProgress = Math.max(0, pil.timer / Math.max(0.01, pil.duration));
        if (pil.timer <= 0) {
          this.spawnParticles(
            pil.x,
            pil.y,
            10,
            pil.theme === 'mirror' ? '#67e8f9' : '#78350f',
            15,
            60,
            0.32,
            2
          );
          this.pillars.splice(i, 1);
        }
      }
    }

    for (let i = this.icePillars.length - 1; i >= 0; i--) {
      const ip = this.icePillars[i];
      ip.timer -= dt;
      if (ip.state === 'telegraph') {
        if (ip.timer <= 0) {
          ip.state = 'falling';
          ip.duration = 0.22;
          ip.timer = 0.22;
          ip.fallHeight = 195;
        }
      } else if (ip.state === 'falling') {
        const progress = 1 - Math.max(0, ip.timer / Math.max(0.01, ip.duration));
        ip.fallHeight = 195 * (1 - Math.pow(progress, 2.6));
        if (ip.timer <= 0) {
          ip.state = 'standing';
          ip.duration = 3.0;
          ip.timer = 3.0;
          ip.fallHeight = 0;
          iceLanded++;
          const isMirror = ip.theme === 'mirror';
          this.hazards.push({
            kind: 'frost_shatter',
            x: ip.x,
            y: ip.y,
            radius: ip.impactRadius,
            life: 0.12,
            maxLife: 0.12,
            color: isMirror ? '#818cf8' : '#7dd3fc',
            damageAppliedToPlayer: false,
          });
          this.spawnShockwave(ip.x, ip.y, 28, isMirror ? '#a5b4fc' : '#bae6fd', 0.22, 2.5);
          this.spawnShockwave(ip.x, ip.y, 16, '#ffffff', 0.16, 1.5);
          this.spawnStarFlash(ip.x, ip.y, 9, isMirror ? '#e0e7ff' : '#e0f2fe', 0.18);
          this.spawnDirectionalParticles(
            ip.x,
            ip.y - 2,
            0,
            -1,
            1.9,
            14,
            isMirror ? '#e0f2fe' : '#e0f2fe',
            38,
            120,
            0.34,
            2
          );
          this.spawnParticles(ip.x, ip.y, 8, isMirror ? '#818cf8' : '#38bdf8', 25, 85, 0.28, 2);
        }
      } else {
        const isMirror = ip.theme === 'mirror';
        if (Math.random() < dt * 5) {
          this.spawnParticles(
            ip.x + (Math.random() - 0.5) * 14,
            ip.y - 6 - Math.random() * 14,
            1,
            ip.timer <= 1.0 ? '#ffffff' : isMirror ? '#a5b4fc' : '#7dd3fc',
            6,
            22,
            0.28,
            1
          );
        }
        if (ip.timer <= 0) {
          iceShattered++;
          this.hazards.push({
            kind: 'frost_shatter',
            x: ip.x,
            y: ip.y,
            radius: ip.explodeRadius,
            life: 0.16,
            maxLife: 0.16,
            color: isMirror ? '#818cf8' : '#38bdf8',
            damageAppliedToPlayer: false,
          });
          this.spawnShockwave(ip.x, ip.y, ip.explodeRadius, isMirror ? '#e0e7ff' : '#e0f2fe', 0.3, 2.5);
          this.spawnShockwave(ip.x, ip.y, ip.explodeRadius * 0.72, isMirror ? '#67e8f9' : '#38bdf8', 0.26, 2);
          this.spawnParticles(ip.x, ip.y, 22, isMirror ? '#e0f2fe' : '#e0f2fe', 45, 130, 0.4, 2);
          this.spawnParticles(ip.x, ip.y, 12, isMirror ? '#818cf8' : '#38bdf8', 30, 95, 0.35, 2);
          this.spawnStarFlash(ip.x, ip.y, 10, '#ffffff', 0.22);
          this.icePillars.splice(i, 1);
        }
      }
    }

    if (this.magneticField) {
      const mf = this.magneticField;
      const isMirror = mf.theme === 'mirror';
      mf.pulseTime += dt;
      if (mf.state === 'shrinking') {
        mf.timer = Math.max(0, mf.timer - dt);
        const progress = 1 - mf.timer / Math.max(0.01, mf.duration);
        mf.radius = mf.startRadius + (mf.targetRadius - mf.startRadius) * progress;
        if (mf.timer <= 0) {
          mf.state = 'locked';
          mf.radius = mf.targetRadius;
          this.spawnShockwave(mf.x, mf.y, mf.targetRadius + 8, isMirror ? '#67e8f9' : '#c084fc', 0.35, 2);
        }
      } else if (mf.state === 'fading') {
        mf.timer -= dt;
        const progress = 1 - Math.max(0, mf.timer) / Math.max(0.01, mf.duration);
        mf.radius = mf.targetRadius + (265 - mf.targetRadius) * progress;
        if (mf.timer <= 0) {
          this.magneticField = null;
        }
      }
      if (this.magneticField && mf.state !== 'fading' && Math.random() < dt * 24) {
        const a = Math.random() * Math.PI * 2;
        this.spawnParticles(
          mf.x + Math.cos(a) * mf.radius,
          mf.y + Math.sin(a) * mf.radius,
          1,
          isMirror
            ? Math.random() < 0.5 ? '#67e8f9' : '#e0e7ff'
            : Math.random() < 0.5 ? '#c084fc' : '#f0abfc',
          6,
          24,
          0.24,
          1
        );
      }
    }

    for (let i = this.voidRifts.length - 1; i >= 0; i--) {
      const r = this.voidRifts[i];
      r.life -= dt;
      r.pulseTime += dt;
      if (r.life <= 0) {
        this.spawnParticles(r.x, r.y, 8, '#c084fc', 15, 52, 0.25, 2);
        this.voidRifts.splice(i, 1);
      } else if (Math.random() < dt * 10) {
        this.spawnParticles(
          r.x + (Math.random() - 0.5) * 10,
          r.y + (Math.random() - 0.5) * 20,
          1,
          Math.random() < 0.5 ? '#a855f7' : '#f0abfc',
          5,
          18,
          0.24,
          1
        );
      }
    }

    for (let i = this.prismNodes.length - 1; i >= 0; i--) {
      const p = this.prismNodes[i];
      p.life -= dt;
      p.pulseTime += dt;
      if (p.flashTimer > 0) p.flashTimer = Math.max(0, p.flashTimer - dt);
      if (p.life <= 0) {
        this.spawnParticles(p.x, p.y, 12, '#67e8f9', 18, 64, 0.28, 2);
        this.spawnParticles(p.x, p.y, 6, '#ffffff', 12, 42, 0.2, 1);
        this.prismNodes.splice(i, 1);
      } else if (Math.random() < dt * 7) {
        const a = Math.random() * Math.PI * 2;
        this.spawnParticles(
          p.x + Math.cos(a) * 10,
          p.y + Math.sin(a) * 10,
          1,
          Math.random() < 0.5 ? '#a5f3fc' : '#f0f9ff',
          4,
          14,
          0.22,
          1
        );
      }
    }

    for (let i = this.frostBlossoms.length - 1; i >= 0; i--) {
      const fb = this.frostBlossoms[i];
      fb.life -= dt;
      fb.pulseTime += dt;
      const progress = 1 - Math.max(0, fb.life / fb.maxLife);
      fb.rotation += dt * (1.6 + progress * 2.8);
      if (fb.life <= 0) {
        this.spawnShockwave(fb.x, fb.y, 26, '#e0f2fe', 0.24, 2);
        this.spawnShockwave(fb.x, fb.y, 16, '#38bdf8', 0.2, 1.5);
        this.spawnStarFlash(fb.x, fb.y, 10, '#ffffff', 0.2);
        this.spawnParticles(fb.x, fb.y, 12, '#e0f2fe', 20, 72, 0.3, 2);
        this.spawnParticles(fb.x, fb.y, 8, '#38bdf8', 15, 58, 0.26, 1);
        this.frostBlossoms.splice(i, 1);
      } else if (Math.random() < dt * 9) {
        const a = Math.random() * Math.PI * 2;
        const dist = 10 + Math.random() * 6;
        this.spawnParticles(
          fb.x + Math.cos(a) * dist,
          fb.y + Math.sin(a) * dist,
          1,
          Math.random() < 0.45 ? '#ffffff' : '#bae6fd',
          4,
          14,
          0.22,
          1
        );
      }
    }

    for (let i = this.mirrorCracks.length - 1; i >= 0; i--) {
      const mc = this.mirrorCracks[i];
      if (!mc.persistent) {
        mc.life -= dt;
        if (mc.life <= 0) this.mirrorCracks.splice(i, 1);
      } else if (mc.life > mc.maxLife * 0.28) {
        mc.life = Math.max(mc.maxLife * 0.28, mc.life - dt);
      }
    }

    if (this.blackHole) {
      const bh = this.blackHole;
      bh.pulseTime += dt;
      if (bh.flashTimer > 0) bh.flashTimer = Math.max(0, bh.flashTimer - dt);

      if (bh.state === 'spawning') {
        bh.timer = Math.max(0, bh.timer - dt);
        const p = 1 - bh.timer / Math.max(0.01, bh.duration);
        bh.radius = 4 + 10 * (1 - Math.pow(1 - p, 2));
        if (bh.timer <= 0) {
          bh.state = 'active';
          bh.radius = 14;
        }
      } else if (bh.state === 'active') {
        const chargeRatio = Math.max(0, Math.min(1, bh.charge / Math.max(1, bh.maxCharge)));
        const targetR = 14 + chargeRatio * 24;
        bh.radius += (targetR - bh.radius) * Math.min(1, dt * 8);
        if (Math.random() < dt * (20 + chargeRatio * 26)) {
          const a = Math.random() * Math.PI * 2;
          const spawnDist = bh.radius + 12 + Math.random() * 14;
          const px = bh.x + Math.cos(a) * spawnDist;
          const py = bh.y + Math.sin(a) * spawnDist;
          this.particles.push({
            x: px,
            y: py,
            vx: -Math.cos(a) * 58 - Math.sin(a) * 24,
            vy: -Math.sin(a) * 58 + Math.cos(a) * 24,
            life: 0.28,
            maxLife: 0.28,
            size: Math.random() < 0.35 ? 2 : 1,
            color: Math.random() < 0.5 ? '#c084fc' : '#f5d0fe',
            drag: 0.96,
          });
        }
      } else if (bh.state === 'swallowing') {
        bh.timer = Math.max(0, bh.timer - dt);
        const p = 1 - bh.timer / Math.max(0.01, bh.duration);
        const ease = p * p;
        bh.radius = bh.swallowStartRadius + (64 - bh.swallowStartRadius) * ease;
        if (Math.random() < dt * 55) {
          const a = Math.random() * Math.PI * 2;
          const d = bh.radius + 18 + Math.random() * 18;
          this.particles.push({
            x: bh.x + Math.cos(a) * d,
            y: bh.y + Math.sin(a) * d,
            vx: -Math.cos(a) * 115 - Math.sin(a) * 32,
            vy: -Math.sin(a) * 115 + Math.cos(a) * 32,
            life: 0.28,
            maxLife: 0.28,
            size: 2,
            color: Math.random() < 0.4 ? '#ffffff' : '#c084fc',
            drag: 0.95,
          });
        }
        if (bh.timer <= 0) {
          blackHoleSwallowed = true;
          this.blackHole = null;
        }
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
    return { iceLanded, iceShattered, blackHoleSwallowed };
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
    // Draw Abyssal Watcher shrinking/locked/fading void magnetic field
    if (this.magneticField) {
      const mf = this.magneticField;
      const alpha =
        mf.state === 'fading'
          ? Math.max(0, mf.timer / Math.max(0.01, mf.duration))
          : 1;
      const r = Math.max(6, Math.round(mf.radius));

      const isMirror = mf.theme === 'mirror';
      ctx.save();
      ctx.beginPath();
      ctx.rect(22, 30, 436, 220);
      ctx.arc(mf.x, mf.y, r, 0, Math.PI * 2, true);
      ctx.clip();

      ctx.fillStyle = isMirror
        ? `rgba(30, 27, 75, ${(0.56 * alpha).toFixed(3)})`
        : `rgba(59, 7, 100, ${(0.56 * alpha).toFixed(3)})`;
      ctx.fillRect(22, 30, 436, 220);

      // Animated pixel interference scanlines inside the danger zone
      const scanOffset = Math.floor(mf.pulseTime * 22) % 8;
      ctx.fillStyle = isMirror ? '#38bdf8' : '#9333ea';
      ctx.globalAlpha = 0.22 * alpha;
      for (let y = 30 + scanOffset; y < 250; y += 8) {
        ctx.fillRect(22, y, 436, 1);
      }
      ctx.restore();

      // Target center-circle preview while shrinking
      if (mf.state === 'shrinking') {
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = isMirror ? '#a5f3fc' : '#d8b4fe';
        drawPixelCircle(ctx, mf.x, mf.y, mf.targetRadius, 1, 4, 4);
        ctx.restore();
      }

      // Glowing magnetic boundary wall
      ctx.save();
      ctx.globalAlpha = 0.92 * alpha;
      ctx.fillStyle = isMirror ? '#38bdf8' : '#a855f7';
      drawPixelCircle(ctx, mf.x, mf.y, r, 2);
      ctx.fillStyle = isMirror ? '#e0f2fe' : '#f5d0fe';
      drawPixelCircle(ctx, mf.x, mf.y, Math.max(2, r - 1), 1, 5, 3);
      ctx.restore();
    }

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
      } else if (h.kind === 'frost_shatter') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
        fillPixelCircle(ctx, h.x, h.y, h.radius);
        ctx.fillStyle = '#e0f2fe';
        drawPixelCircle(ctx, h.x, h.y, h.radius, 2);
        ctx.fillStyle = '#38bdf8';
        drawPixelCircle(ctx, h.x, h.y, Math.max(4, h.radius - 4), 1);
      } else if (h.kind === 'void_blast') {
        ctx.fillStyle = 'rgba(168, 85, 247, 0.42)';
        fillPixelCircle(ctx, h.x, h.y, h.radius);
        ctx.fillStyle = '#f0abfc';
        drawPixelCircle(ctx, h.x, h.y, h.radius, 2);
      } else if (h.kind === 'fire_slam') {
        ctx.fillStyle = 'rgba(234, 88, 12, 0.42)';
        fillPixelCircle(ctx, h.x, h.y, h.radius);
        ctx.fillStyle = '#fde047';
        drawPixelCircle(ctx, h.x, h.y, h.radius, 2);
      } else if (h.kind === 'beam' && h.x2 !== undefined && h.y2 !== undefined) {
        const w = Math.max(4, Math.round(h.width ?? 12));
        ctx.fillStyle = h.color;
        drawPixelLine(ctx, h.x, h.y, h.x2, h.y2, w);
        ctx.fillStyle = '#fdf4ff';
        drawPixelLine(ctx, h.x, h.y, h.x2, h.y2, Math.max(2, Math.round(w * 0.35)));
      } else if (h.kind === 'shockwave_ring' || h.kind === 'arena_cover_wave') {
        const ringW = Math.max(2, Math.round(h.width ?? 5));
        ctx.fillStyle = h.color;
        drawPixelCircle(ctx, h.x, h.y, Math.round(h.radius), ringW);
        ctx.fillStyle = h.kind === 'arena_cover_wave' ? '#ffffff' : '#fef08a';
        drawPixelCircle(ctx, h.x, h.y, Math.max(2, Math.round(h.radius) - 1), 1);
      }
      ctx.restore();
    }

    // Draw safe shadow wedges behind pillars whenever an arena cover wave telegraph or wave is active
    const coverOrigin =
      this.hazards.find((h) => h.kind === 'arena_cover_wave') ??
      this.telegraphs.find((t) => t.kind === 'ring' && t.radius >= 180);
    if (coverOrigin && this.pillars.length > 0) {
      for (const pil of this.pillars) {
        if (pil.state !== 'standing' && pil.state !== 'rising') continue;
        const dx = pil.x - coverOrigin.x;
        const dy = pil.y - coverOrigin.y;
        const dp = Math.hypot(dx, dy) || 1;
        const angle = Math.atan2(dy, dx);
        const halfCone = Math.asin(Math.min(0.95, (pil.radius + 3.5) / dp));
        const innerR = dp + pil.radius * 0.3;
        const outerR = 290;
        const x1 = coverOrigin.x + Math.cos(angle - halfCone) * innerR;
        const y1 = coverOrigin.y + Math.sin(angle - halfCone) * innerR;
        const x2 = coverOrigin.x + Math.cos(angle - halfCone) * outerR;
        const y2 = coverOrigin.y + Math.sin(angle - halfCone) * outerR;
        const x3 = coverOrigin.x + Math.cos(angle + halfCone) * outerR;
        const y3 = coverOrigin.y + Math.sin(angle + halfCone) * outerR;
        const x4 = coverOrigin.x + Math.cos(angle + halfCone) * innerR;
        const y4 = coverOrigin.y + Math.sin(angle + halfCone) * innerR;

        ctx.save();
        ctx.fillStyle = 'rgba(45, 212, 191, 0.14)';
        ctx.beginPath();
        ctx.moveTo(Math.round(x1), Math.round(y1));
        ctx.lineTo(Math.round(x2), Math.round(y2));
        ctx.lineTo(Math.round(x3), Math.round(y3));
        ctx.lineTo(Math.round(x4), Math.round(y4));
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#5eead4';
        ctx.globalAlpha = 0.55;
        drawPixelLine(ctx, x1, y1, x2, y2, 1, 4, 3);
        drawPixelLine(ctx, x4, y4, x3, y3, 1, 4, 3);
        ctx.restore();
      }
    }

    // Draw obsidian ember pillars (telegraph / rising / standing / crumbling)
    for (const pil of this.pillars) {
      const px = Math.round(pil.x);
      const py = Math.round(pil.y);
      const isMirror = pil.theme === 'mirror';
      if (pil.state === 'telegraph') {
        const p = 1 - Math.max(0, pil.timer) / Math.max(0.01, pil.duration);
        ctx.save();
        ctx.fillStyle = isMirror ? 'rgba(56, 189, 248, 0.24)' : 'rgba(239, 68, 68, 0.24)';
        fillPixelCircle(ctx, px, py, pil.radius + 2);
        ctx.fillStyle = isMirror ? '#67e8f9' : '#fb923c';
        drawPixelCircle(ctx, px, py, pil.radius + 2, 1, 3, 2);
        ctx.fillStyle = isMirror ? '#e0f2fe' : '#fef08a';
        drawPixelCircle(ctx, px, py, Math.max(2, Math.round((pil.radius + 2) * (1 - p))), 1);
        ctx.restore();
      } else {
        const h = Math.max(3, Math.round(24 * pil.riseProgress));
        const w = pil.radius * 2;
        const left = px - pil.radius;
        const top = py - h + 6;
        ctx.save();
        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        fillPixelCircle(ctx, px, py + 4, pil.radius + 1);
        // Pillar body (dark obsidian stone OR faceted mirror crystal monolith)
        ctx.fillStyle = isMirror ? '#1e293b' : '#18141c';
        ctx.fillRect(left, top, w, h);
        // Stepped highlight & right shade
        ctx.fillStyle = isMirror ? '#38bdf8' : '#33293a';
        ctx.fillRect(left + 2, top + 2, 4, Math.max(1, h - 3));
        ctx.fillStyle = isMirror ? '#0f172a' : '#0c090e';
        ctx.fillRect(left + w - 4, top + 2, 3, Math.max(1, h - 3));
        // Top cap rim
        ctx.fillStyle = isMirror ? '#67e8f9' : '#52435c';
        ctx.fillRect(left - 1, top - 2, w + 2, 4);
        ctx.fillStyle = isMirror ? '#f0f9ff' : '#786285';
        ctx.fillRect(left + 1, top - 1, w - 4, 2);
        // Glowing veins
        ctx.fillStyle = isMirror
          ? pil.state === 'rising' ? '#ffffff' : '#67e8f9'
          : pil.state === 'rising' ? '#fef08a' : '#f97316';
        if (h > 8) {
          ctx.fillRect(px - 2, top + 5, 2, Math.max(2, h - 9));
          ctx.fillRect(px + 2, top + 8, 1, Math.max(2, h - 12));
        }
        if (pil.state === 'rising') {
          ctx.fillStyle = isMirror ? '#a5f3fc' : '#fb923c';
          drawPixelCircle(ctx, px, py + 2, pil.radius + 3, 1);
        }
        ctx.restore();
      }
    }

    // Draw Frost Witch falling / shattering ice pillars
    for (const ip of this.icePillars) {
      const px = Math.round(ip.x);
      const py = Math.round(ip.y);
      const isMirror = ip.theme === 'mirror';
      ctx.save();

      if (ip.state === 'telegraph') {
        const p = 1 - Math.max(0, ip.timer) / Math.max(0.01, ip.duration);
        const pulse = ip.timer <= 0.18 && Math.floor(ip.timer * 32) % 2 === 0;
        ctx.fillStyle = pulse
          ? 'rgba(224, 242, 254, 0.28)'
          : isMirror ? 'rgba(129, 140, 248, 0.22)' : 'rgba(56, 189, 248, 0.2)';
        fillPixelCircle(ctx, px, py, ip.impactRadius);
        ctx.fillStyle = pulse ? '#ffffff' : isMirror ? '#818cf8' : '#38bdf8';
        drawPixelCircle(ctx, px, py, ip.impactRadius, 1, 3, 2);
        ctx.fillStyle = isMirror ? '#e0e7ff' : '#e0f2fe';
        drawPixelCircle(ctx, px, py, Math.max(2, Math.round(ip.impactRadius * (1 - p))), 1);
        // Sharp crosshair warning mark where the spear tip will strike
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 4, py, 9, 1);
        ctx.fillRect(px, py - 4, 1, 9);
      } else if (ip.state === 'falling') {
        const p = 1 - Math.max(0, ip.timer) / Math.max(0.01, ip.duration);
        ctx.fillStyle = isMirror ? 'rgba(224, 231, 255, 0.28)' : 'rgba(224, 242, 254, 0.26)';
        fillPixelCircle(ctx, px, py, ip.impactRadius);
        ctx.fillStyle = '#ffffff';
        drawPixelCircle(ctx, px, py, ip.impactRadius, 1);
        // Rapidly expanding shadow as spear slams down
        ctx.fillStyle = 'rgba(2, 6, 23, 0.6)';
        fillPixelCircle(ctx, px, py + 2, Math.max(3, Math.round(ip.radius * (0.4 + 0.6 * p))));
      } else {
        // Standing ground shadow + imminent explosion AoE telegraph (last 1.4s)
        ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
        fillPixelCircle(ctx, px, py + 3, ip.radius + 1);

        if (ip.timer <= 1.4) {
          const warnP = 1 - Math.max(0, ip.timer) / 1.4;
          const pulse = ip.timer <= 0.45 && Math.floor(ip.timer * 24) % 2 === 0;
          ctx.fillStyle = pulse
            ? 'rgba(224, 242, 254, 0.22)'
            : isMirror ? 'rgba(129, 140, 248, 0.16)' : 'rgba(56, 189, 248, 0.13)';
          fillPixelCircle(ctx, px, py, ip.explodeRadius);
          ctx.fillStyle = pulse ? '#ffffff' : isMirror ? '#818cf8' : '#7dd3fc';
          drawPixelCircle(ctx, px, py, ip.explodeRadius, 1, 4, 3);
          ctx.fillStyle = isMirror ? '#e0f2fe' : '#e0f2fe';
          drawPixelCircle(
            ctx,
            px,
            py,
            Math.max(ip.radius + 2, Math.round(ip.explodeRadius * warnP)),
            1
          );
        } else {
          // Subtle icy/mirror aura ring showing shatter countdown
          ctx.fillStyle = isMirror ? 'rgba(129, 140, 248, 0.34)' : 'rgba(56, 189, 248, 0.28)';
          drawPixelCircle(ctx, px, py, ip.radius + 3, 1, 2, 3);
        }
      }

      if (ip.state !== 'telegraph') {
        // Draw winged crystalline ice spear plunging along its shaft angle and embedding deep into the floor
        const embedRecoil =
          ip.state === 'standing' && ip.timer >= 2.88
            ? (Math.floor(ip.timer * 75) % 2 === 0 ? -1 : 1)
            : 0;
        const shatterShake =
          ip.state === 'standing' && ip.timer <= 0.65
            ? (Math.floor(ip.timer * 40) % 2 === 0 ? -1 : 1)
            : 0;
        const jitterX = embedRecoil + shatterShake;
        const fallOffsetX = ip.state === 'falling' ? Math.round(ip.fallHeight * 0.16) : 0;
        const embedDepth = ip.state === 'standing' ? 3 : 0;
        const drawY = py + embedDepth - Math.round(ip.fallHeight);
        const drawX = px + fallOffsetX + jitterX;
        const isFlash = ip.state === 'standing' && ip.timer <= 0.45 && Math.floor(ip.timer * 22) % 2 === 0;

        // Kinetic downward speed-streak lines behind the spear as it plummets
        if (ip.state === 'falling') {
          const fallP = 1 - Math.max(0, ip.timer) / Math.max(0.01, ip.duration);
          if (fallP > 0.15) {
            const streakLen = Math.round(18 + 38 * fallP);
            ctx.save();
            ctx.globalAlpha = 0.72 * fallP;
            ctx.fillStyle = '#bae6fd';
            drawPixelLine(
              ctx,
              drawX + 3,
              drawY - 18,
              drawX + 3 + Math.round(streakLen * 0.16),
              drawY - 18 - streakLen,
              2
            );
            ctx.fillStyle = '#ffffff';
            drawPixelLine(
              ctx,
              drawX - 4,
              drawY - 22,
              drawX - 4 + Math.round(streakLen * 0.16),
              drawY - 22 - Math.round(streakLen * 0.8),
              1
            );
            ctx.fillStyle = '#ffffff';
            drawPixelLine(
              ctx,
              drawX + 10,
              drawY - 20,
              drawX + 10 + Math.round(streakLen * 0.16),
              drawY - 20 - Math.round(streakLen * 0.8),
              1
            );
            ctx.restore();
          }
        }

        // Cracked frost impact crater around planted spear tip
        if (ip.state === 'standing') {
          ctx.fillStyle = isFlash ? '#ffffff' : isMirror ? '#818cf8' : '#38bdf8';
          drawPixelCircle(ctx, px, py + 1, ip.radius, 1, 2, 2);
          ctx.fillStyle = isMirror ? '#e0e7ff' : '#e0f2fe';
          ctx.fillRect(px - 7, py + 1, 4, 1);
          ctx.fillRect(px + 4, py + 1, 4, 1);
          ctx.fillRect(px - 3, py - 2, 2, 1);
          ctx.fillRect(px + 2, py + 3, 2, 1);
        }

        const spearSprite = getIceSpearSprite(isFlash, isMirror);
        ctx.drawImage(spearSprite, drawX - 20, drawY - 50);

        // Glowing shatter pulse along the spear core in the final 1.4s
        if (ip.state === 'standing' && ip.timer <= 1.4) {
          const pulse = Math.floor(ip.timer * 18) % 2 === 0;
          if (pulse) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(drawX + 1, drawY - 16, 3, 3);
            ctx.fillRect(drawX - 6, drawY - 17, 2, 2);
            ctx.fillRect(drawX + 9, drawY - 15, 2, 2);
          }
        }
      }

      ctx.restore();
    }
    // Draw Abyssal Watcher dimensional void rifts
    for (const r of this.voidRifts) {
      const openRatio = Math.min(1, r.pulseTime / Math.max(0.05, r.openTime));
      const closeRatio = Math.min(1, r.life / 0.25);
      const scale = Math.min(openRatio, closeRatio);
      const rx = Math.round(r.x);
      const ry = Math.round(r.y);
      const halfH = Math.max(2, Math.round(18 * scale));
      const halfW = Math.max(1, Math.round((5 + Math.sin(r.pulseTime * 16) * 1.5) * scale));

      ctx.save();
      ctx.fillStyle = 'rgba(168, 85, 247, 0.28)';
      for (let dy = -halfH - 2; dy <= halfH + 2; dy += 2) {
        const t = 1 - Math.abs(dy) / (halfH + 3);
        const w = Math.max(1, Math.round((halfW + 3) * t));
        ctx.fillRect(rx - w, ry + dy, w * 2, 2);
      }
      ctx.fillStyle = '#0f0318';
      for (let dy = -halfH; dy <= halfH; dy++) {
        const t = 1 - Math.abs(dy) / (halfH + 1);
        const w = Math.max(1, Math.round(halfW * t));
        ctx.fillRect(rx - w, ry + dy, w * 2, 1);
      }
      ctx.fillStyle = '#e879f9';
      drawPixelLine(ctx, rx, ry - halfH, rx - halfW, ry, 1);
      drawPixelLine(ctx, rx - halfW, ry, rx, ry + halfH, 1);
      drawPixelLine(ctx, rx, ry - halfH, rx + halfW, ry, 1);
      drawPixelLine(ctx, rx + halfW, ry, rx, ry + halfH, 1);
      ctx.fillStyle = '#fdf4ff';
      ctx.fillRect(rx, ry - Math.round(halfH * 0.45), 1, Math.max(2, Math.round(halfH * 0.9)));
      ctx.restore();
    }

    // Draw Abyssal Watcher Last Stand Black Hole singularity
    if (this.blackHole) {
      const bh = this.blackHole;
      const bx = Math.round(bh.x);
      const by = Math.round(bh.y);
      const r = Math.max(4, Math.round(bh.radius));
      const coreR = Math.max(2, Math.round(r * 0.68));
      const chargeRatio = Math.max(0, Math.min(1, bh.charge / Math.max(1, bh.maxCharge)));
      const flash = bh.flashTimer > 0;

      ctx.save();
      // Outer gravity pull distortion rings
      ctx.fillStyle = 'rgba(168, 85, 247, 0.16)';
      fillPixelCircle(ctx, bx, by, r + 10);
      ctx.fillStyle = 'rgba(192, 132, 252, 0.25)';
      drawPixelCircle(ctx, bx, by, r + 14 + Math.round(Math.sin(bh.pulseTime * 9) * 2), 1, 3, 5);

      // Swirling accretion disk rings
      ctx.fillStyle = flash ? '#ffffff' : '#9333ea';
      drawPixelCircle(ctx, bx, by, r + 3, 2);
      ctx.fillStyle = flash ? '#fdf4ff' : '#e879f9';
      drawPixelCircle(ctx, bx, by, r + 1, 2, 6, 3, Math.floor(bh.pulseTime * 34));
      ctx.fillStyle = '#67e8f9';
      drawPixelCircle(ctx, bx, by, Math.max(3, r - 2), 1, 4, 5, -Math.floor(bh.pulseTime * 48));

      // Event horizon dark abyss core
      ctx.fillStyle = '#03000a';
      fillPixelCircle(ctx, bx, by, coreR);
      ctx.fillStyle = flash ? '#f5d0fe' : '#581c87';
      drawPixelCircle(ctx, bx, by, coreR, 1);

      // High-contrast circular charge gauge & pulsing hit-target reticle
      if (bh.state === 'active') {
        const arcR = r + 8;
        const segments = 32;
        const filled = Math.round(chargeRatio * segments);
        const nearFull = chargeRatio > 0.75;
        const gaugeColor = flash ? '#ffffff' : nearFull ? '#fde047' : '#67e8f9';

        // Periodic inward/outward ping ring when charge is low to draw the player's eye
        if (chargeRatio < 0.3) {
          const pingT = (bh.pulseTime * 0.9) % 1;
          const pingR = Math.round(arcR + 18 - pingT * 14);
          ctx.globalAlpha = (1 - pingT) * 0.58 * (0.65 + 0.35 * Math.sin(bh.pulseTime * 10));
          ctx.fillStyle = '#e0f2fe';
          drawPixelCircle(ctx, bx, by, pingR, 1);
          ctx.globalAlpha = 1;
        }

        // Dark backing ring so filled & unfilled segments pop clearly against the vortex
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = '#09051a';
        drawPixelCircle(ctx, bx, by, arcR, 4);
        ctx.globalAlpha = 1;

        for (let i = 0; i < segments; i++) {
          const a = -Math.PI / 2 + (Math.PI * 2 * i) / segments;
          const ax = Math.round(bx + Math.cos(a) * arcR);
          const ay = Math.round(by + Math.sin(a) * arcR);
          if (i < filled) {
            ctx.fillStyle = gaugeColor;
            ctx.fillRect(ax - 1, ay - 1, 3, 3);
          } else {
            ctx.fillStyle = 'rgba(165, 243, 252, 0.28)';
            ctx.fillRect(ax - 1, ay - 1, 2, 2);
          }
        }

        // Bright sparkle tip at the leading edge of the charge arc
        if (filled > 0 && filled < segments) {
          const tipA = -Math.PI / 2 + (Math.PI * 2 * filled) / segments;
          const tx = Math.round(bx + Math.cos(tipA) * arcR);
          const ty = Math.round(by + Math.sin(tipA) * arcR);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(tx - 1, ty - 1, 3, 3);
          if (Math.floor(bh.pulseTime * 14) % 2 === 0) {
            ctx.fillRect(tx - 3, ty, 7, 1);
            ctx.fillRect(tx, ty - 3, 1, 7);
          }
        }

        // 4 pulsing inward-pointing pixel chevron reticles (clear non-verbal "aim here")
        const pulseSpeed = nearFull ? 13 : 7.5;
        const retDist =
          arcR + 7 + (flash ? 2 : 0) + Math.round(Math.sin(bh.pulseTime * pulseSpeed) * 2.2);
        const blinkBright =
          flash || (chargeRatio < 0.25 && Math.floor(bh.pulseTime * 10) % 2 === 0);
        const chevColor = blinkBright ? '#ffffff' : nearFull ? '#fde047' : '#a5f3fc';
        ctx.fillStyle = chevColor;
        // Top chevron pointing down
        ctx.fillRect(bx - 1, by - retDist + 1, 3, 1);
        ctx.fillRect(bx - 2, by - retDist, 5, 1);
        ctx.fillRect(bx - 3, by - retDist - 1, 2, 1);
        ctx.fillRect(bx + 2, by - retDist - 1, 2, 1);
        // Bottom chevron pointing up
        ctx.fillRect(bx - 1, by + retDist - 1, 3, 1);
        ctx.fillRect(bx - 2, by + retDist, 5, 1);
        ctx.fillRect(bx - 3, by + retDist + 1, 2, 1);
        ctx.fillRect(bx + 2, by + retDist + 1, 2, 1);
        // Left chevron pointing right
        ctx.fillRect(bx - retDist + 1, by - 1, 1, 3);
        ctx.fillRect(bx - retDist, by - 2, 1, 5);
        ctx.fillRect(bx - retDist - 1, by - 3, 1, 2);
        ctx.fillRect(bx - retDist - 1, by + 2, 1, 2);
        // Right chevron pointing left
        ctx.fillRect(bx + retDist - 1, by - 1, 1, 3);
        ctx.fillRect(bx + retDist, by - 2, 1, 5);
        ctx.fillRect(bx + retDist + 1, by - 3, 1, 2);
        ctx.fillRect(bx + retDist + 1, by + 2, 1, 2);
      }
      ctx.restore();
    }

    // Draw Mirror King refracting crystal prism nodes
    for (const p of this.prismNodes) {
      const px = Math.round(p.x);
      const py = Math.round(p.y + Math.sin(p.pulseTime * 5) * 1.5);
      const flash = p.flashTimer > 0;
      const r = 10 + Math.round(Math.sin(p.pulseTime * 9) * 1);
      const fade = Math.min(1, p.life / 0.25);

      ctx.save();
      ctx.globalAlpha = fade;
      // Outer refraction aura ring
      ctx.fillStyle = flash ? 'rgba(255,255,255,0.45)' : 'rgba(103,232,249,0.22)';
      fillPixelCircle(ctx, px, py, r + 5);
      ctx.fillStyle = flash ? '#ffffff' : '#38bdf8';
      drawPixelCircle(ctx, px, py, r + 4, 1, 3, 5, Math.floor(p.pulseTime * 22));

      // Faceted diamond crystal silhouette
      const h = 13;
      const w = 9;
      for (let dy = -h; dy <= h; dy++) {
        const span = Math.round((1 - Math.abs(dy) / h) * w);
        if (span <= 0) continue;
        ctx.fillStyle = flash ? '#ffffff' : dy < -2 ? '#e0f2fe' : dy < 4 ? '#67e8f9' : '#0284c7';
        ctx.fillRect(px - span, py + dy, span * 2, 1);
      }
      // Sharp inner mirror highlight ridge
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - 1, py - h + 2, 2, h * 2 - 4);
      ctx.fillRect(px - 4, py - 1, 8, 1);
      // Border facets
      ctx.fillStyle = '#cffafe';
      ctx.fillRect(px - 1, py - h, 2, 1);
      ctx.fillRect(px - 1, py + h, 2, 1);
      ctx.restore();
    }

    // Draw Frost Witch floating 6-pointed snowflake blossoms
    for (const fb of this.frostBlossoms) {
      const progress = 1 - Math.max(0, fb.life / fb.maxLife);
      const bx = Math.round(fb.x);
      const by = Math.round(fb.y + Math.sin(fb.pulseTime * 6) * 1.5);
      const finalFlash = fb.life <= 0.25 && Math.floor(fb.pulseTime * 28) % 2 === 0;
      const ringRadius = Math.max(7, Math.round(23 - progress * 15));
      const armLen = 6 + progress * 6.5 + Math.sin(fb.pulseTime * 11) * 0.6;
      const fade = Math.min(1, progress * 6 + 0.25);

      ctx.save();
      ctx.globalAlpha = fade;

      // Soft icy aura on arena floor
      ctx.fillStyle = finalFlash ? 'rgba(255,255,255,0.34)' : 'rgba(56,189,248,0.18)';
      fillPixelCircle(ctx, bx, by, Math.round(armLen) + 4);

      // Tightening telegraph ring
      ctx.fillStyle = finalFlash ? '#ffffff' : progress > 0.7 ? '#bae6fd' : '#38bdf8';
      drawPixelCircle(ctx, bx, by, ringRadius, 1);

      // Subtle dashed inner lock ring
      ctx.globalAlpha = fade * 0.65;
      ctx.fillStyle = '#e0f2fe';
      drawPixelCircle(ctx, bx, by, 10, 1, 2, 3, Math.floor(fb.pulseTime * 18));
      ctx.globalAlpha = fade;

      // 6-pointed crystal snowflake arms aligned to burst rotation
      for (let i = 0; i < 6; i++) {
        const a = fb.rotation + (i * Math.PI) / 3;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const tx = bx + cos * armLen;
        const ty = by + sin * armLen;

        ctx.fillStyle = finalFlash ? '#ffffff' : i % 2 === 0 ? '#bae6fd' : '#7dd3fc';
        drawPixelLine(ctx, bx, by, tx, ty, 1);

        // Crystal chevron side-branches
        const midX = bx + cos * (armLen * 0.62);
        const midY = by + sin * (armLen * 0.62);
        const bLen = 2.6 + progress * 1.4;
        ctx.fillStyle = finalFlash ? '#ffffff' : '#38bdf8';
        drawPixelLine(ctx, midX, midY, midX + Math.cos(a + 0.62) * bLen, midY + Math.sin(a + 0.62) * bLen, 1);
        drawPixelLine(ctx, midX, midY, midX + Math.cos(a - 0.62) * bLen, midY + Math.sin(a - 0.62) * bLen, 1);

        // Glowing tip pixel matching shard release vector
        ctx.fillStyle = finalFlash || progress > 0.72 ? '#ffffff' : '#e0f2fe';
        ctx.fillRect(Math.round(tx) - 1, Math.round(ty) - 1, 2, 2);
      }

      // Bright central crystal core
      ctx.fillStyle = finalFlash ? '#ffffff' : '#7dd3fc';
      fillPixelCircle(ctx, bx, by, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx - 1, by - 1, 2, 2);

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

    // Mirror King Kaleidoscope Judgment glowing sanctuary border
    if (this.mirrorFinaleBorderActive) {
      const shimmer = 0.5 + 0.5 * Math.sin(time * 7.5);
      ctx.save();
      // Deep silver-indigo outer vignette framing the mirror sanctuary
      ctx.fillStyle = 'rgba(30, 27, 75, 0.28)';
      ctx.fillRect(0, 0, 480, 30);
      ctx.fillRect(0, 250, 480, 20);
      ctx.fillRect(0, 30, 22, 220);
      ctx.fillRect(458, 30, 22, 220);

      // Shimmering reflective cyan-white arena border walls
      ctx.fillStyle = '#38bdf8';
      ctx.globalAlpha = 0.55 + shimmer * 0.35;
      ctx.fillRect(21, 29, 438, 2);
      ctx.fillRect(21, 249, 438, 2);
      ctx.fillRect(21, 29, 2, 222);
      ctx.fillRect(457, 29, 2, 222);

      ctx.fillStyle = '#e0f2fe';
      ctx.globalAlpha = 0.45 + shimmer * 0.4;
      ctx.fillRect(22, 30, 436, 1);
      ctx.fillRect(22, 249, 436, 1);
      ctx.fillRect(22, 30, 1, 220);
      ctx.fillRect(457, 30, 1, 220);

      // Corner diamond mirror brackets
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.78;
      ctx.fillRect(20, 28, 5, 1);
      ctx.fillRect(20, 28, 1, 5);
      ctx.fillRect(455, 28, 5, 1);
      ctx.fillRect(459, 28, 1, 5);
      ctx.fillRect(20, 251, 5, 1);
      ctx.fillRect(20, 247, 1, 5);
      ctx.fillRect(455, 251, 5, 1);
      ctx.fillRect(459, 247, 1, 5);
      ctx.restore();
    }

    // Screen-wide branching pixel mirror crack overlay
    for (const mc of this.mirrorCracks) {
      const ratio = Math.max(0, mc.life / Math.max(0.01, mc.maxLife));
      const alpha = mc.persistent ? Math.max(0.22, ratio * 0.85) : ratio * 0.9;
      ctx.save();
      for (const ray of mc.rays) {
        let px = mc.x;
        let py = mc.y;
        for (const k of ray.kinks) {
          const nx = mc.x + k.dx;
          const ny = mc.y + k.dy;
          ctx.globalAlpha = alpha * 0.45;
          ctx.fillStyle = '#38bdf8';
          drawPixelLine(ctx, px, py, nx, ny, 2);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = '#f0f9ff';
          drawPixelLine(ctx, px, py, nx, ny, 1);
          px = nx;
          py = ny;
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
