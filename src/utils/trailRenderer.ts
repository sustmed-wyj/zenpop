export interface ScreenPoint {
  x: number;
  y: number;
}

export interface NyanTrailInput {
  id: string;
  points: ScreenPoint[];
  headingDeg: number;
  speedKmh: number;
}

const NYAN_STRIPES = [
  '#ff3b5c', // Red
  '#ff9500', // Orange
  '#ffd60a', // Yellow
  '#34c759', // Green
  '#32ade6', // Sky Blue
  '#af52de', // Violet
];

/** Subdivides a screen-space polyline using midpoint averaging to round sharp turns. */
export function smoothTrailPoints(points: ScreenPoint[]): ScreenPoint[] {
  if (points.length < 3) return points.slice();
  const out: ScreenPoint[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    out.push({
      x: p0.x * 0.25 + p1.x * 0.5 + p2.x * 0.25,
      y: p0.y * 0.25 + p1.y * 0.5 + p2.y * 0.25,
    });
  }
  out.push(points[points.length - 1]);
  return out;
}

/**
 * Evenly resamples a screen-space polyline at `spacingPx` intervals
 * so sine-wave rainbow stripes oscillate smoothly without jagged facets.
 */
export function resamplePolyline(points: ScreenPoint[], spacingPx: number): ScreenPoint[] {
  if (points.length < 2 || spacingPx <= 0) return points.slice();
  const out: ScreenPoint[] = [points[0]];
  let carry = 0;

  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen < 0.001) continue;

    let dist = spacingPx - carry;
    while (dist <= segLen) {
      const t = dist / segLen;
      out.push({ x: a.x + dx * t, y: a.y + dy * t });
      dist += spacingPx;
    }
    carry = segLen - (dist - spacingPx);
  }

  const last = points[points.length - 1];
  const prevOut = out[out.length - 1];
  if (Math.hypot(last.x - prevOut.x, last.y - prevOut.y) > spacingPx * 0.35) {
    out.push(last);
  }
  return out;
}

function polylineLength(pts: ScreenPoint[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return len;
}

/** Keeps the newest `maxLen` pixels leading into the friend's live position. */
function trimTailToLength(pts: ScreenPoint[], maxLen: number): ScreenPoint[] {
  if (pts.length < 2) return pts;
  const out: ScreenPoint[] = [pts[pts.length - 1]];
  let acc = 0;
  for (let i = pts.length - 2; i >= 0; i--) {
    const a = pts[i];
    const b = out[out.length - 1];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (acc + d >= maxLen) {
      const need = maxLen - acc;
      const t = d > 0.001 ? need / d : 0;
      out.push({ x: b.x + (a.x - b.x) * t, y: b.y + (a.y - b.y) * t });
      break;
    }
    out.push(a);
    acc += d;
  }
  return out.reverse();
}

/** Ensures the rainbow ribbon has an iconic minimum visible length opposite heading/movement. */
function ensureMinTrailLength(
  pts: ScreenPoint[],
  minLen: number,
  headingDeg: number,
): ScreenPoint[] {
  const curLen = polylineLength(pts);
  if (curLen >= minLen || pts.length === 0) return pts;

  let dirX = 0;
  let dirY = 0;
  if (pts.length >= 2) {
    const first = pts[0];
    const next = pts[1];
    const dx = first.x - next.x;
    const dy = first.y - next.y;
    const mag = Math.hypot(dx, dy);
    if (mag > 0.5) {
      dirX = dx / mag;
      dirY = dy / mag;
    }
  }
  if (dirX === 0 && dirY === 0) {
    // Opposite geographic bearing (0=north->-Y, 90=east->+X)
    const rad = (headingDeg * Math.PI) / 180;
    dirX = -Math.sin(rad);
    dirY = Math.cos(rad);
  }

  const tail = pts[0];
  const need = minLen - curLen;
  const syntheticTail: ScreenPoint = {
    x: tail.x + dirX * need,
    y: tail.y + dirY * need,
  };
  return [syntheticTail, ...pts];
}

function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number,
): void {
  if (radius <= 0.4 || alpha <= 0.02) return;
  const inner = radius * 0.3;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? radius : inner;
    const a = (i * Math.PI) / 4;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Draws animated 60fps Nyan Cat waving 6-stripe rainbow ribbons + twinkling 4-point stars
 * trailing behind moving friends (`speedKmh >= 1.5`).
 */
export function drawNyanCatTrails(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  trails: NyanTrailInput[],
  timeSec: number,
): void {
  ctx.clearRect(0, 0, width, height);
  if (trails.length === 0) return;

  for (const trail of trails) {
    if (trail.speedKmh < 1.5 || trail.points.length === 0) continue;

    const isDriving = trail.speedKmh >= 25;
    const isCycling = trail.speedKmh >= 7 && !isDriving;

    const minLen = isDriving ? 96 : isCycling ? 68 : 44;
    const maxLen = isDriving ? 168 : isCycling ? 132 : 102;
    const stripeW = isDriving ? 2.6 : isCycling ? 2.1 : 1.55;
    const waveAmp = isDriving ? 4.8 : isCycling ? 3.8 : 2.8;
    const waveSpeed = isDriving ? 9.2 : isCycling ? 7.6 : 6.0;

    let path = ensureMinTrailLength(trail.points, minLen, trail.headingDeg);
    path = trimTailToLength(path, maxLen);
    path = smoothTrailPoints(path);
    const samples = resamplePolyline(path, 4);
    const n = samples.length;
    if (n < 3) continue;

    // Precompute displaced spine points & smooth perpendicular normals
    const spine: ScreenPoint[] = [];
    const normals: ScreenPoint[] = [];
    let arcLen = 0;

    for (let i = 0; i < n; i++) {
      const prev = samples[Math.max(0, i - 1)];
      const next = samples[Math.min(n - 1, i + 1)];
      if (i > 0) arcLen += Math.hypot(samples[i].x - prev.x, samples[i].y - prev.y);

      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const mag = Math.hypot(dx, dy) || 1;
      const nx = -dy / mag;
      const ny = dx / mag;

      const t = i / (n - 1); // 0 = tail, 1 = friend head
      const wave = Math.sin(arcLen * 0.12 - timeSec * waveSpeed) * waveAmp * (1 - t * 0.3);
      spine.push({
        x: samples[i].x + nx * wave,
        y: samples[i].y + ny * wave,
      });
      normals.push({ x: nx, y: ny });
    }

    const totalHalfHeight = (NYAN_STRIPES.length * stripeW) / 2;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Crisp soft outer rim so the rainbow pops cleanly on both bright & dark maps
    for (let i = 0; i < n - 1; i++) {
      const t = (i + 1) / (n - 1);
      const fade = t < 0.35 ? t / 0.35 : 1;
      const alpha = fade * 0.36;
      ctx.beginPath();
      ctx.moveTo(spine[i].x, spine[i].y);
      ctx.lineTo(spine[i + 1].x, spine[i + 1].y);
      ctx.lineWidth = (totalHalfHeight * 2 + 4.5) * (0.35 + 0.65 * fade);
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
      ctx.stroke();
    }

    // Draw all 6 vibrant Nyan Cat rainbow stripes stacked along normal
    for (let sIdx = 0; sIdx < NYAN_STRIPES.length; sIdx++) {
      const stripeOffset = -totalHalfHeight + (sIdx + 0.5) * stripeW;
      const color = NYAN_STRIPES[sIdx];

      for (let i = 0; i < n - 1; i++) {
        const t = (i + 1) / (n - 1);
        const fade = t < 0.35 ? t / 0.35 : 1;
        const scale = 0.38 + 0.62 * fade;
        const off0 = stripeOffset * scale;
        const off1 = stripeOffset * (i + 2 < n ? ((i + 2) / (n - 1) < 0.35 ? 0.38 + 0.62 * ((i + 2) / (n - 1)) / 0.35 : 1) : 1);

        ctx.globalAlpha = 0.12 + fade * 0.86;
        ctx.strokeStyle = color;
        ctx.lineWidth = (stripeW + 0.55) * scale;
        ctx.beginPath();
        ctx.moveTo(spine[i].x + normals[i].x * off0, spine[i].y + normals[i].y * off0);
        ctx.lineTo(
          spine[i + 1].x + normals[i + 1].x * off1,
          spine[i + 1].y + normals[i + 1].y * off1,
        );
        ctx.stroke();
      }
    }

    ctx.restore();

    // Twinkling 4-point Nyan Cat stars & tiny pixel sparkles
    const seed = hashId(trail.id);
    const starCount = isDriving ? 9 : isCycling ? 7 : 6;
    for (let k = 0; k < starCount; k++) {
      const frac = 0.1 + ((k + 0.3) / starCount) * 0.84;
      const idx = Math.min(n - 1, Math.max(0, Math.floor(frac * (n - 1))));
      const side = (k + seed) % 2 === 0 ? 1 : -1;
      const drift = totalHalfHeight + 5 + ((seed * (k + 3)) % 11);
      const sx = spine[idx].x + normals[idx].x * side * drift;
      const sy = spine[idx].y + normals[idx].y * side * drift;

      const phase = timeSec * 5.2 + k * 1.37 + (seed % 7);
      const twinkle = 0.5 + 0.5 * Math.sin(phase);
      const starColor = k % 3 === 0 ? '#fef08a' : '#ffffff';

      if (k % 3 === 2) {
        // Tiny retro pixel square sparkle
        const sz = 2.4 + twinkle * 2.2;
        ctx.save();
        ctx.globalAlpha = 0.35 + twinkle * 0.65;
        ctx.fillStyle = starColor;
        ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz);
        ctx.restore();
      } else {
        drawFourPointStar(ctx, sx, sy, 3.2 + twinkle * 3.8, starColor, 0.32 + twinkle * 0.68);
      }
    }
  }
}
