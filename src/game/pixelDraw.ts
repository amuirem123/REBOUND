// Crisp integer-grid pixel rasterizers (replaces smooth Canvas2D vector arcs/lines)

const circleCache = new Map<number, Array<[number, number]>>();
const ellipseCache = new Map<string, Array<[number, number]>>();

function getCirclePoints(r: number): Array<[number, number]> {
  const ir = Math.max(1, Math.round(r));
  const cached = circleCache.get(ir);
  if (cached) return cached;

  const seen = new Set<string>();
  const pts: Array<[number, number]> = [];
  const add = (dx: number, dy: number) => {
    const key = `${dx},${dy}`;
    if (!seen.has(key)) {
      seen.add(key);
      pts.push([dx, dy]);
    }
  };

  let x = ir;
  let y = 0;
  let err = 1 - x;
  while (x >= y) {
    add(x, y);
    add(y, x);
    add(-y, x);
    add(-x, y);
    add(-x, -y);
    add(-y, -x);
    add(y, -x);
    add(x, -y);
    y++;
    if (err < 0) {
      err += 2 * y + 1;
    } else {
      x--;
      err += 2 * (y - x) + 1;
    }
  }

  // Sort clockwise so dashes flow seamlessly around the perimeter
  pts.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
  circleCache.set(ir, pts);
  return pts;
}

function getEllipsePoints(rx: number, ry: number): Array<[number, number]> {
  const irx = Math.max(1, Math.round(rx));
  const iry = Math.max(1, Math.round(ry));
  const cacheKey = `${irx}x${iry}`;
  const cached = ellipseCache.get(cacheKey);
  if (cached) return cached;

  const seen = new Set<string>();
  const pts: Array<[number, number]> = [];
  const steps = Math.max(32, (irx + iry) * 5);
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const dx = Math.round(Math.cos(a) * irx);
    const dy = Math.round(Math.sin(a) * iry);
    const key = `${dx},${dy}`;
    if (!seen.has(key)) {
      seen.add(key);
      pts.push([dx, dy]);
    }
  }
  pts.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
  ellipseCache.set(cacheKey, pts);
  return pts;
}

export function drawPixelCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  thickness = 1,
  dashOn = 0,
  dashOff = 0,
  phaseOffset = 0
): void {
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  const ir = Math.round(radius);
  if (ir <= 0) return;

  const rings = Math.max(1, Math.round(thickness));
  const period = dashOn + dashOff;

  for (let t = 0; t < rings; t++) {
    const ringR = ir - t;
    if (ringR <= 0) break;
    const pts = getCirclePoints(ringR);
    const len = pts.length;
    for (let i = 0; i < len; i++) {
      if (period > 0) {
        const idx = (((i + Math.floor(phaseOffset)) % period) + period) % period;
        if (idx >= dashOn) continue;
      }
      const [dx, dy] = pts[i];
      ctx.fillRect(ix + dx, iy + dy, 1, 1);
    }
  }
}

export function fillPixelCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
): void {
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  const ir = Math.round(radius);
  if (ir <= 0) return;

  for (let dy = -ir; dy <= ir; dy++) {
    const halfW = Math.floor(Math.sqrt(ir * ir - dy * dy));
    ctx.fillRect(ix - halfW, iy + dy, halfW * 2 + 1, 1);
  }
}

export function drawPixelEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  dashOn = 0,
  dashOff = 0,
  phaseOffset = 0
): void {
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  const pts = getEllipsePoints(rx, ry);
  const period = dashOn + dashOff;
  for (let i = 0; i < pts.length; i++) {
    if (period > 0) {
      const idx = (((i + Math.floor(phaseOffset)) % period) + period) % period;
      if (idx >= dashOn) continue;
    }
    const [dx, dy] = pts[i];
    ctx.fillRect(ix + dx, iy + dy, 1, 1);
  }
}

export function drawPixelLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  thickness = 1,
  dashOn = 0,
  dashOff = 0,
  phaseOffset = 0
): void {
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);

  const dx = Math.abs(ix1 - ix0);
  const dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;

  const size = Math.max(1, Math.round(thickness));
  const half = Math.floor(size / 2);
  const period = dashOn + dashOff;
  let step = 0;

  while (true) {
    let visible = true;
    if (period > 0) {
      const idx = (((step + Math.floor(phaseOffset)) % period) + period) % period;
      visible = idx < dashOn;
    }
    if (visible) {
      ctx.fillRect(ix0 - half, iy0 - half, size, size);
    }

    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      ix0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      iy0 += sy;
    }
    step++;
  }
}

export function drawPixelPolygon(
  ctx: CanvasRenderingContext2D,
  vertices: Array<[number, number]>,
  closed = true,
  thickness = 1
): void {
  if (vertices.length < 2) return;
  const count = closed ? vertices.length : vertices.length - 1;
  for (let i = 0; i < count; i++) {
    const [x0, y0] = vertices[i];
    const [x1, y1] = vertices[(i + 1) % vertices.length];
    drawPixelLine(ctx, x0, y0, x1, y1, thickness);
  }
}

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/**
 * Renders a crisp 4x4 Bayer ordered-dither light pool onto integer pixel coordinates.
 * Callers set ctx.fillStyle and ctx.globalAlpha before invoking.
 */
export function drawDitheredCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  density = 1
): void {
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  const ir = Math.round(radius);
  if (ir <= 0) return;

  const rSq = ir * ir;
  for (let dy = -ir; dy <= ir; dy++) {
    const py = iy + dy;
    const row = BAYER_4X4[((py % 4) + 4) % 4];
    for (let dx = -ir; dx <= ir; dx++) {
      const distSq = dx * dx + dy * dy;
      if (distSq > rSq) continue;
      const px = ix + dx;
      const falloff = Math.max(0, 1 - Math.sqrt(distSq) / ir) * density;
      const threshold = (row[((px % 4) + 4) % 4] + 0.5) / 16;
      if (falloff >= threshold) {
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }
}

