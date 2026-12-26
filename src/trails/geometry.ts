import type { ScreenPoint, TrailSample, TrailStyleParams } from './types';
import { fbm2D, hashString } from './noise';

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function subdivideCatmullRom(points: ScreenPoint[], stepsPerSeg: number = 4): ScreenPoint[] {
  if (points.length < 3) return points.slice();
  const out: ScreenPoint[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    for (let s = 0; s < stepsPerSeg; s++) {
      const t = s / stepsPerSeg;
      out.push({
        x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
        y: catmullRom(p0.y, p1.y, p2.y, p3.y, t),
      });
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

function resampleByArcLen(points: ScreenPoint[], spacingPx: number): ScreenPoint[] {
  if (points.length < 2) return points.slice();
  const out: ScreenPoint[] = [points[0]];
  let carry = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen < 0.01) continue;
    let dist = spacingPx - carry;
    while (dist <= segLen) {
      const t = dist / segLen;
      out.push({ x: a.x + dx * t, y: a.y + dy * t });
      dist += spacingPx;
    }
    carry = segLen - (dist - spacingPx);
  }
  const last = points[points.length - 1];
  const prev = out[out.length - 1];
  if (Math.hypot(last.x - prev.x, last.y - prev.y) > spacingPx * 0.25) {
    out.push(last);
  }
  return out;
}

function trimTail(points: ScreenPoint[], maxLenPx: number): ScreenPoint[] {
  if (points.length < 2) return points;
  const out: ScreenPoint[] = [points[points.length - 1]];
  let acc = 0;
  for (let i = points.length - 2; i >= 0; i--) {
    const a = points[i];
    const b = out[out.length - 1];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (acc + d >= maxLenPx) {
      const need = maxLenPx - acc;
      const t = d > 0.001 ? need / d : 0;
      out.push({ x: b.x + (a.x - b.x) * t, y: b.y + (a.y - b.y) * t });
      break;
    }
    out.push(a);
    acc += d;
  }
  return out.reverse();
}

function ensureMinLength(pts: ScreenPoint[], minLenPx: number, headingDeg: number): ScreenPoint[] {
  if (pts.length === 0) return pts;
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  if (len >= minLenPx) return pts;
  let dx = 0;
  let dy = 0;
  if (pts.length >= 2) {
    const a = pts[0];
    const b = pts[1];
    const m = Math.hypot(a.x - b.x, a.y - b.y);
    if (m > 0.5) {
      dx = (a.x - b.x) / m;
      dy = (a.y - b.y) / m;
    }
  }
  if (dx === 0 && dy === 0) {
    const rad = (headingDeg * Math.PI) / 180;
    dx = -Math.sin(rad);
    dy = Math.cos(rad);
  }
  const need = minLenPx - len;
  return [{ x: pts[0].x + dx * need, y: pts[0].y + dy * need }, ...pts];
}

/**
 * Transforms raw screen-space positions into smooth, arc-length-uniform `TrailSample[]`
 * with signed curvature, organic variable fluid width, ribbon twist phase, and stop-decay sweep.
 */
export function buildTrailSamples(
  subjectId: string,
  rawPoints: ScreenPoint[],
  headingDeg: number,
  speedKmh: number,
  stoppedSec: number,
  timeSec: number,
  params: TrailStyleParams,
  options?: { minLengthPx?: number; baseHalfWidth?: number; sampleStepPx?: number },
): TrailSample[] {
  const stopFadeProgress = Math.max(0, Math.min(1, (stoppedSec * params.dissolveSpeed) / 4.2));
  if (stopFadeProgress >= 1 || rawPoints.length === 0) return [];

  const speedFactor = Math.max(0.55, Math.min(1.65, speedKmh / 18));
  const minLen = options?.minLengthPx ?? Math.min(params.trailLengthPx * 0.55, 110);
  const targetMaxLen = params.trailLengthPx * (0.72 + 0.28 * Math.min(1.2, speedFactor));
  const sampleStep = options?.sampleStepPx ?? 6.5;

  let path = ensureMinLength(rawPoints, minLen, headingDeg);
  path = trimTail(path, targetMaxLen);
  if (path.length < 2) return [];

  const curved = subdivideCatmullRom(path, 4);
  const uniform = resampleByArcLen(curved, sampleStep);
  const n = uniform.length;
  if (n < 3) return [];

  const seed = hashString(subjectId) * 0.017;
  const baseHalfW = options?.baseHalfWidth ?? (12 + Math.min(8, speedFactor * 5.2));
  const samples: TrailSample[] = [];
  let arcLen = 0;

  for (let i = 0; i < n; i++) {
    const prev = uniform[Math.max(0, i - 1)];
    const cur = uniform[i];
    const next = uniform[Math.min(n - 1, i + 1)];
    if (i > 0) arcLen += Math.hypot(cur.x - prev.x, cur.y - prev.y);

    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const dMag = Math.hypot(dx, dy) || 1;
    const tx = dx / dMag;
    const ty = dy / dMag;
    const nx = -ty;
    const ny = tx;

    // Signed curvature from angle change across a small neighborhood
    const pA = uniform[Math.max(0, i - 2)];
    const pB = uniform[Math.min(n - 1, i + 2)];
    const v1x = cur.x - pA.x;
    const v1y = cur.y - pA.y;
    const v2x = pB.x - cur.x;
    const v2y = pB.y - cur.y;
    const cross = v1x * v2y - v1y * v2x;
    const dot = v1x * v2x + v1y * v2y;
    const span = Math.max(8, Math.hypot(v1x, v1y) + Math.hypot(v2x, v2y));
    const curvature = Math.atan2(cross, dot) / span;

    const u = i / (n - 1); // 0 = tail, 1 = head

    // Non-uniform fluid ribbon width: organic swell, breathing pinch, gentle tail taper
    const swell = fbm2D(arcLen * 0.015 + seed, timeSec * 0.45, 3);
    const pinch = 0.64 + 0.42 * Math.sin(arcLen * 0.042 - timeSec * 2.0 + seed * 3);
    const curveFlare = 1 + Math.min(0.48, Math.abs(curvature) * 26);
    const tailEnvelope = Math.pow(Math.min(1, u / 0.32), 0.72);
    const headEnvelope = u > 0.93 ? 0.7 + 0.3 * (1 - (u - 0.93) / 0.07) : 1;
    const width = Math.max(
      1.3,
      baseHalfW * (0.58 + swell * 0.54) * pinch * curveFlare * tailEnvelope * headEnvelope,
    );

    // Continuous subtle fluid sideways undulation constrained close to real path (< 6.5px)
    const drift = fbm2D(arcLen * 0.018 + seed * 2, timeSec * 0.55 + 7.1, 2) * (1 - u * 0.55) * 5.2;

    // Smooth ribbon twist phase driven by arc length, curvature, and time
    const twist = arcLen * 0.028 - timeSec * 1.15 + curvature * 9 + seed;

    // 4-stage stop dissolution sweep: tail dissolves into broken brushwork before head fades
    const sweepPos = stopFadeProgress * 1.18;
    const localFade = Math.max(0, Math.min(1, (u - (sweepPos - 0.28)) / 0.32));
    const ageAlpha = Math.pow(Math.min(1, u / 0.52), 0.95);
    const alpha = ageAlpha * localFade;

    samples.push({
      x: cur.x + nx * drift,
      y: cur.y + ny * drift,
      tx,
      ty,
      nx,
      ny,
      arcLen,
      u,
      curvature,
      width,
      twist,
      alpha,
    });
  }

  return samples;
}
