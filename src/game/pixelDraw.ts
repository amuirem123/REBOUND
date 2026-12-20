// Crisp integer-grid pixel rasterizers batched into single Canvas2D fill paths for high FPS

const MAX_CIRCLE_CACHE = 260;
const circleCache = new Map<number, Int16Array>();
const ellipseCache = new Map<string, Int16Array>();

function getCirclePoints(r: number): Int16Array {
  const ir = Math.max(1, Math.round(r));
  const cached = circleCache.get(ir);
  if (cached) return cached;

  const seen = new Set<number>();
  const raw: number[] = [];
  const angles: Array<{ dx: number; dy: number; a: number }> = [];
  const add = (dx: number, dy: number) => {
    const key = (dx + 1024) * 2048 + (dy + 1024);
    if (!seen.has(key)) {
      seen.add(key);
      angles.push({ dx, dy, a: Math.atan2(dy, dx) });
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
  angles.sort((p, q) => p.a - q.a);
  for (let i = 0; i < angles.length; i++) {
    raw.push(angles[i].dx, angles[i].dy);
  }
  const packed = new Int16Array(raw);
  if (circleCache.size >= MAX_CIRCLE_CACHE) {
    const oldestKey = circleCache.keys().next().value;
    if (oldestKey !== undefined) circleCache.delete(oldestKey);
  }
  circleCache.set(ir, packed);
  return packed;
}

function getEllipsePoints(rx: number, ry: number): Int16Array {
  const irx = Math.max(1, Math.round(rx));
  const iry = Math.max(1, Math.round(ry));
  const cacheKey = `${irx}x${iry}`;
  const cached = ellipseCache.get(cacheKey);
  if (cached) return cached;

  const seen = new Set<number>();
  const angles: Array<{ dx: number; dy: number; a: number }> = [];
  const steps = Math.max(32, (irx + iry) * 5);
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const dx = Math.round(Math.cos(a) * irx);
    const dy = Math.round(Math.sin(a) * iry);
    const key = (dx + 1024) * 2048 + (dy + 1024);
    if (!seen.has(key)) {
      seen.add(key);
      angles.push({ dx, dy, a });
    }
  }
  angles.sort((p, q) => p.a - q.a);
  const packed = new Int16Array(angles.length * 2);
  for (let i = 0; i < angles.length; i++) {
    packed[i * 2] = angles[i].dx;
    packed[i * 2 + 1] = angles[i].dy;
  }
  if (ellipseCache.size >= 120) {
    const oldestKey = ellipseCache.keys().next().value;
    if (oldestKey !== undefined) ellipseCache.delete(oldestKey);
  }
  ellipseCache.set(cacheKey, packed);
  return packed;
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

  // Fast GPU path for medium/large rings (avoids thousands of 1x1 rects inside one Canvas2D path)
  if (ir >= 36) {
    ctx.beginPath();
    ctx.arc(ix + 0.5, iy + 0.5, ir, 0, Math.PI * 2);
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = rings;
    if (period > 0) {
      ctx.setLineDash([dashOn, dashOff]);
      ctx.lineDashOffset = -Math.floor(phaseOffset);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.stroke();
    }
    return;
  }

  const phase = Math.floor(phaseOffset);
  ctx.beginPath();
  if (period > 0) {
    for (let t = 0; t < rings; t++) {
      const ringR = ir - t;
      if (ringR <= 0) break;
      const pts = getCirclePoints(ringR);
      const count = pts.length >> 1;
      for (let i = 0; i < count; i++) {
        const idx = (((i + phase) % period) + period) % period;
        if (idx >= dashOn) continue;
        ctx.rect(ix + pts[i * 2], iy + pts[i * 2 + 1], 1, 1);
      }
    }
  } else {
    for (let t = 0; t < rings; t++) {
      const ringR = ir - t;
      if (ringR <= 0) break;
      const pts = getCirclePoints(ringR);
      const len = pts.length;
      for (let i = 0; i < len; i += 2) {
        ctx.rect(ix + pts[i], iy + pts[i + 1], 1, 1);
      }
    }
  }
  ctx.fill();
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

  if (ir >= 24) {
    ctx.beginPath();
    ctx.arc(ix + 0.5, iy + 0.5, ir, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const rSq = ir * ir;
  ctx.beginPath();
  for (let dy = -ir; dy <= ir; dy++) {
    const halfW = Math.floor(Math.sqrt(rSq - dy * dy));
    ctx.rect(ix - halfW, iy + dy, halfW * 2 + 1, 1);
  }
  ctx.fill();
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
  const count = pts.length >> 1;
  const period = dashOn + dashOff;
  const phase = Math.floor(phaseOffset);

  ctx.beginPath();
  if (period > 0) {
    for (let i = 0; i < count; i++) {
      const idx = (((i + phase) % period) + period) % period;
      if (idx >= dashOn) continue;
      ctx.rect(ix + pts[i * 2], iy + pts[i * 2 + 1], 1, 1);
    }
  } else {
    for (let i = 0; i < pts.length; i += 2) {
      ctx.rect(ix + pts[i], iy + pts[i + 1], 1, 1);
    }
  }
  ctx.fill();
}

/**
 * Adds a crisp Bresenham integer-grid line to the caller's active Canvas2D path
 * (merging horizontal & vertical runs for far fewer rect calls).
 */
export function addPixelLineToPath(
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
  const phase = Math.floor(phaseOffset);

  // Fast path: axis-aligned solid line -> single rect
  if (period === 0 && (dx === 0 || dy === 0)) {
    const minX = Math.min(ix0, ix1) - half;
    const minY = Math.min(iy0, iy1) - half;
    ctx.rect(minX, minY, dx + size, dy + size);
    return;
  }

  let step = 0;
  let runStartX = 0;
  let runStartY = 0;
  let runEndX = 0;
  let runEndY = 0;
  let inRun = false;

  const flushRun = () => {
    if (!inRun) return;
    const minX = Math.min(runStartX, runEndX) - half;
    const minY = Math.min(runStartY, runEndY) - half;
    ctx.rect(minX, minY, Math.abs(runEndX - runStartX) + size, Math.abs(runEndY - runStartY) + size);
    inRun = false;
  };

  while (true) {
    let visible = true;
    if (period > 0) {
      const idx = (((step + phase) % period) + period) % period;
      visible = idx < dashOn;
    }

    if (visible) {
      if (!inRun) {
        runStartX = ix0;
        runStartY = iy0;
        runEndX = ix0;
        runEndY = iy0;
        inRun = true;
      } else if (ix0 === runEndX || iy0 === runEndY) {
        // Extend straight horizontal or vertical span
        if (runStartX === runEndX && ix0 === runEndX) {
          runEndY = iy0;
        } else if (runStartY === runEndY && iy0 === runEndY) {
          runEndX = ix0;
        } else {
          flushRun();
          runStartX = ix0;
          runStartY = iy0;
          runEndX = ix0;
          runEndY = iy0;
          inRun = true;
        }
      } else {
        flushRun();
        runStartX = ix0;
        runStartY = iy0;
        runEndX = ix0;
        runEndY = iy0;
        inRun = true;
      }
    } else {
      flushRun();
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
  flushRun();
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
  ctx.beginPath();
  addPixelLineToPath(ctx, x0, y0, x1, y1, thickness, dashOn, dashOff, phaseOffset);
  ctx.fill();
}

export function drawPixelPolygon(
  ctx: CanvasRenderingContext2D,
  vertices: Array<[number, number]>,
  closed = true,
  thickness = 1
): void {
  if (vertices.length < 2) return;
  const count = closed ? vertices.length : vertices.length - 1;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const [x0, y0] = vertices[i];
    const [x1, y1] = vertices[(i + 1) % vertices.length];
    addPixelLineToPath(ctx, x0, y0, x1, y1, thickness);
  }
  ctx.fill();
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
  ctx.beginPath();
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
        ctx.rect(px, py, 1, 1);
      }
    }
  }
  ctx.fill();
}
