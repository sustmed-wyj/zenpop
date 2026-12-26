export interface ScreenPoint {
  x: number;
  y: number;
}

export interface ProjectedTrail {
  points: ScreenPoint[];
  colorFrom: string;
  colorTo: string;
  speedKmh: number;
}

function parseHexRgb(hex: string, fallback: [number, number, number]): [number, number, number] {
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return [r, g, b];
  }
  return fallback;
}

function lerpColor(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number,
  alpha: number,
): string {
  const r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
  const g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
  const b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

/**
 * Evenly resamples a screen-space polyline at `spacingPx` intervals
 * so Zenly-style walking breadcrumb dots always look uniform and balanced.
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

/** Subdivides a polyline gently using midpoint averaging to round off GPS corners. */
function smoothPoints(points: ScreenPoint[]): ScreenPoint[] {
  if (points.length < 3) return points;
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
 * Renders authentic Zenly-inspired mode-aware motion trails onto an overlay canvas:
 * - Walking (< 7 km/h): fading candy breadcrumb dots with translucent halo on newest dots
 * - Cycling (7–25 km/h): slender tapered gradient ribbon with soft glow
 * - Driving (>= 25 km/h): glowing tapered comet ribbon with white-hot tip & subtle sparkles
 */
export function drawZenlyTrails(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  trails: ProjectedTrail[],
): void {
  ctx.clearRect(0, 0, width, height);
  if (trails.length === 0) return;

  for (const trail of trails) {
    if (trail.points.length < 2) continue;
    const cFrom = parseHexRgb(trail.colorFrom, [99, 102, 241]);
    const cTo = parseHexRgb(trail.colorTo, [236, 72, 153]);
    const white: [number, number, number] = [255, 255, 255];

    if (trail.speedKmh < 7) {
      // WALKING: soft fading candy breadcrumb dots
      const dots = resamplePolyline(trail.points, 11);
      if (dots.length < 2) continue;
      // Skip final dot directly underneath ground-dot center if very crowded
      const count = dots.length;
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 1 : i / (count - 1);
        const eased = Math.pow(t, 1.35);
        const r = 1.8 + eased * 2.8;
        const alpha = 0.06 + eased * 0.66;
        const p = dots[i];

        ctx.save();
        if (i >= count - 3) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, r + 2.2, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${(0.24 * eased).toFixed(3)})`;
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fillStyle = lerpColor(cFrom, cTo, t, alpha);
        ctx.fill();
        ctx.restore();
      }
      continue;
    }

    const pts = smoothPoints(trail.points);
    const segCount = pts.length - 1;
    const isDriving = trail.speedKmh >= 25;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (isDriving) {
      // Outer soft comet bloom pass
      for (let i = 0; i < segCount; i++) {
        const t = (i + 1) / segCount;
        const eased = Math.pow(t, 1.45);
        ctx.beginPath();
        ctx.moveTo(pts[i].x, pts[i].y);
        ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
        ctx.lineWidth = 1.5 + eased * 8.5;
        ctx.strokeStyle = lerpColor(cFrom, cTo, t, eased * 0.28);
        ctx.stroke();
      }

      // Tapered core ribbon blending colorFrom -> colorTo -> white-hot tip
      for (let i = 0; i < segCount; i++) {
        const t = (i + 1) / segCount;
        const eased = Math.pow(t, 1.3);
        ctx.beginPath();
        ctx.moveTo(pts[i].x, pts[i].y);
        ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
        ctx.lineWidth = 0.8 + eased * 5.4;
        if (t > 0.78) {
          const hotT = (t - 0.78) / 0.22;
          ctx.strokeStyle = lerpColor(cTo, white, hotT * 0.8, 0.25 + eased * 0.7);
        } else {
          ctx.strokeStyle = lerpColor(cFrom, cTo, t / 0.78, eased * 0.88);
        }
        ctx.stroke();
      }

      // Subtle trailing sparkle dots near the comet head
      const sparkleBase = pts.slice(Math.max(0, pts.length - 6));
      for (let i = 0; i < sparkleBase.length; i += 2) {
        const sp = sparkleBase[i];
        const side = i % 4 === 0 ? 1 : -1;
        const ox = side * 4.5;
        const oy = -side * 3;
        ctx.beginPath();
        ctx.arc(sp.x + ox, sp.y + oy, 1.4, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.35 + (i / sparkleBase.length) * 0.45).toFixed(3)})`;
        ctx.fill();
      }
    } else {
      // CYCLING: slender tapered gradient ribbon with soft glow
      ctx.shadowBlur = 8;
      ctx.shadowColor = lerpColor(cFrom, cTo, 0.7, 0.45);
      for (let i = 0; i < segCount; i++) {
        const t = (i + 1) / segCount;
        const eased = Math.pow(t, 1.25);
        ctx.beginPath();
        ctx.moveTo(pts[i].x, pts[i].y);
        ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
        ctx.lineWidth = 0.8 + eased * 4.4;
        ctx.strokeStyle = lerpColor(cFrom, cTo, t, eased * 0.78);
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}
