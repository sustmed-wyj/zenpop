import { distanceMeters } from '../utils/coordTransform';
import { fbm2D, hashString } from '../trails/noise';
import type {
  GeoTrailPoint,
  KinematicMode,
  ScreenPt,
  TrailV3Params,
  TrailV3Sample,
} from './types';

export const GPS_JUMP_BREAK_METERS = 1200;

export function classifyKinematicMode(speedKmh: number): KinematicMode {
  if (speedKmh < 1.2) return 'stopped';
  if (speedKmh < 8.5) return 'walk';
  if (speedKmh < 26) return 'cycle';
  return 'drive';
}

/**
 * Splits raw GPS trail points on abnormal jumps (> 1200m or explicit `jumpBreak`)
 * and returns ONLY the latest continuous geographic segment so teleportation NEVER
 * draws fake cross-city streaks (Strava Flyover geographic accuracy discipline).
 */
export function extractContinuousGeoSegment(
  points: GeoTrailPoint[],
  jumpThresholdMeters: number = GPS_JUMP_BREAK_METERS,
): GeoTrailPoint[] {
  if (points.length <= 1) return points.slice();
  let cutIndex = 0;
  for (let i = points.length - 1; i >= 1; i--) {
    const cur = points[i];
    const prev = points[i - 1];
    if (cur.jumpBreak) {
      cutIndex = i;
      break;
    }
    const d = distanceMeters({ lat: prev.lat, lng: prev.lng }, { lat: cur.lat, lng: cur.lng });
    if (d > jumpThresholdMeters) {
      cutIndex = i;
      break;
    }
  }
  return points.slice(cutIndex);
}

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

function subdivideCatmullRom(pts: ScreenPt[], stepsPerSeg: number = 4): ScreenPt[] {
  if (pts.length < 3) return pts.slice();
  const out: ScreenPt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < stepsPerSeg; s++) {
      const t = s / stepsPerSeg;
      out.push({
        x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
        y: catmullRom(p0.y, p1.y, p2.y, p3.y, t),
      });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function trimScreenTail(pts: ScreenPt[], maxLenPx: number): ScreenPt[] {
  if (pts.length < 2) return pts;
  const out: ScreenPt[] = [pts[pts.length - 1]];
  let acc = 0;
  for (let i = pts.length - 2; i >= 0; i--) {
    const a = pts[i];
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

function resampleArcLen(pts: ScreenPt[], stepPx: number): ScreenPt[] {
  if (pts.length < 2) return pts;
  const out: ScreenPt[] = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.1) continue;
    let dist = stepPx - carry;
    while (dist <= len) {
      const t = dist / len;
      out.push({ x: a.x + dx * t, y: a.y + dy * t });
      dist += stepPx;
    }
    carry = len - (dist - stepPx);
  }
  const last = pts[pts.length - 1];
  const prev = out[out.length - 1];
  if (Math.hypot(last.x - prev.x, last.y - prev.y) > stepPx * 0.2) {
    out.push(last);
  }
  return out;
}

/**
 * Projects real geographic points through the active map camera and builds sculpted
 * non-uniform `TrailV3Sample[]` with kinematic width/stretch response and 5-stage stop dissolution.
 */
export function buildTrailV3Samples(
  subjectId: string,
  geoPoints: GeoTrailPoint[],
  currentCoord: { lat: number; lng: number },
  speedKmh: number,
  accelKmhPerSec: number,
  stoppedSec: number,
  timeSec: number,
  params: TrailV3Params,
  widthScale: number,
  project: (lng: number, lat: number) => ScreenPt,
): TrailV3Sample[] {
  const dissolveProgress = Math.max(
    0,
    Math.min(1, stoppedSec / Math.max(0.8, params.dissolveSec)),
  );
  if (dissolveProgress >= 1) return [];

  const continuous = extractContinuousGeoSegment(geoPoints);
  if (continuous.length < 2) return [];

  // Real-time projection ensures panning, zooming, rotating, and tilting NEVER fake trails
  const projected: ScreenPt[] = continuous.map((pt) => project(pt.lng, pt.lat));
  const headPt = project(currentCoord.lng, currentCoord.lat);
  const last = projected[projected.length - 1];
  if (!last || Math.hypot(headPt.x - last.x, headPt.y - last.y) > 0.5) {
    projected.push(headPt);
  }

  // Filter near-duplicate stacked points before Catmull-Rom so tangents stay clean
  const cleaned: ScreenPt[] = [projected[0]];
  for (let i = 1; i < projected.length; i++) {
    const prev = cleaned[cleaned.length - 1];
    if (Math.hypot(projected[i].x - prev.x, projected[i].y - prev.y) >= 2.2) {
      cleaned.push(projected[i]);
    }
  }
  if (cleaned.length < 2) return [];

  // Kinematic stretch: walking stays compact & calm; cycling/driving stretch gracefully
  const speedNorm = Math.max(0, Math.min(1, speedKmh / 48));
  const accelNorm = Math.max(-1, Math.min(1, accelKmhPerSec / 14));
  const stretchFactor = 0.62 + speedNorm * 0.68 + Math.max(0, accelNorm) * 0.22;
  const maxLenPx = Math.max(54, params.trailLengthPx * stretchFactor);

  // Stop stage 1-2: tail draws in slightly toward the head as momentum fades
  const stopLenScale = 1 - dissolveProgress * 0.42;
  const trimmed = trimScreenTail(cleaned, maxLenPx * stopLenScale);
  if (trimmed.length < 2) return [];

  const curved = subdivideCatmullRom(trimmed, 4);
  const uniform = resampleArcLen(curved, 5.5);
  const n = uniform.length;
  if (n < 3) return [];

  const seed = hashString(subjectId) * 0.013;
  const baseHalfW = params.bodyWidthPx * 0.5 * widthScale;
  const samples: TrailV3Sample[] = [];
  let arcLen = 0;

  for (let i = 0; i < n; i++) {
    const prev = uniform[Math.max(0, i - 1)];
    const cur = uniform[i];
    const next = uniform[Math.min(n - 1, i + 1)];
    if (i > 0) arcLen += Math.hypot(cur.x - prev.x, cur.y - prev.y);

    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const mag = Math.hypot(dx, dy) || 1;
    const tx = dx / mag;
    const ty = dy / mag;
    const nx = -ty;
    const ny = tx;

    // Signed curvature across a small neighborhood for corner banking & edge wisps
    const pA = uniform[Math.max(0, i - 2)];
    const pB = uniform[Math.min(n - 1, i + 2)];
    const v1x = cur.x - pA.x;
    const v1y = cur.y - pA.y;
    const v2x = pB.x - cur.x;
    const v2y = pB.y - cur.y;
    const span = Math.max(8, Math.hypot(v1x, v1y) + Math.hypot(v2x, v2y));
    const curvature = Math.atan2(v1x * v2y - v1y * v2x, v1x * v2x + v1y * v2y) / span;

    const u = i / (n - 1); // 0 = tail tip, 1 = anchored beneath avatar

    // Sculpted Primary Body width:
    // Full rounded shoulder behind avatar (u ~ 0.80..0.96), smooth pinch/swell breathing, sharp tapered tail
    const tailTaper = Math.pow(Math.min(1, u / 0.86), 0.72);
    const headRound = u > 0.94 ? 0.82 + 0.18 * (1 - (u - 0.94) / 0.06) : 1.0;
    const organicSwell =
      1.0 +
      fbm2D(arcLen * 0.014 + seed, timeSec * 0.55, 2) * 0.20 * params.artIntensity +
      Math.sin(arcLen * 0.032 - timeSec * 2.2 + seed) * 0.08 * (0.4 + 0.6 * speedNorm);
    const speedWidth = 0.78 + speedNorm * 0.34 - Math.max(0, accelNorm) * 0.14 + Math.max(0, -accelNorm) * 0.20;
    const cornerFlare = 1 + Math.min(0.28, Math.abs(curvature) * 18);
    // Stop pinch: body narrows gracefully while dissolving instead of just turning ghostly
    const stopPinch = 1 - dissolveProgress * (0.55 - u * 0.32);

    const width = Math.max(
      1.1,
      baseHalfW * tailTaper * headRound * organicSwell * speedWidth * cornerFlare * stopPinch,
    );

    // 5-stage Temporal Dissolution mask swept cleanly from tail (0) toward head (1)
    const sweepFront = dissolveProgress * 1.18;
    const dissolveMask = Math.max(0, Math.min(1, (u - (sweepFront - 0.34)) / 0.34));
    const headFade = Math.pow(Math.min(1, u / 0.36), 0.55);
    const alpha = headFade * Math.pow(dissolveMask, 0.85);

    samples.push({
      x: cur.x,
      y: cur.y,
      tx,
      ty,
      nx,
      ny,
      arcLen,
      u,
      curvature,
      width,
      alpha,
      speedNorm,
      dissolveMask,
    });
  }

  return samples;
}
