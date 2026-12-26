export interface ScreenPoint {
  x: number;
  y: number;
}

export interface SelectedRoute {
  points: ScreenPoint[];
  color: string;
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

/** Subdivides a screen-space polyline using midpoint averaging to smooth sharp GPS turns. */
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
 * Draws a single restrained Apple/Zenly-style white-cased route line for the currently
 * selected moving friend only. When no friend is selected, the overlay canvas stays 100% clear.
 */
export function drawSelectedFriendRoute(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  route: SelectedRoute | null,
): void {
  ctx.clearRect(0, 0, width, height);
  if (!route || route.points.length < 2) return;

  const pts = smoothTrailPoints(route.points);
  const segCount = pts.length - 1;
  const [r, g, b] = parseHexRgb(route.color, [99, 102, 241]);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Crisp white outer casing with subtle ground shadow
  ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 1;
  for (let i = 0; i < segCount; i++) {
    const fade = i < 3 ? 0.25 + ((i + 1) / 3) * 0.75 : 1;
    ctx.beginPath();
    ctx.moveTo(pts[i].x, pts[i].y);
    ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
    ctx.lineWidth = 5.2;
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.92 * fade).toFixed(3)})`;
    ctx.stroke();
  }

  // 2. Clean solid inner route line in the friend's accent color (no neon bloom!)
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  for (let i = 0; i < segCount; i++) {
    const fade = i < 3 ? 0.25 + ((i + 1) / 3) * 0.75 : 1;
    ctx.beginPath();
    ctx.moveTo(pts[i].x, pts[i].y);
    ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${fade.toFixed(3)})`;
    ctx.stroke();
  }

  // 3. Delicate origin dot (white fill + accent border)
  const start = pts[0];
  ctx.beginPath();
  ctx.arc(start.x, start.y, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.85)`;
  ctx.stroke();

  ctx.restore();
}
