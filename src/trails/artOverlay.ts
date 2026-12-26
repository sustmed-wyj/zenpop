import type { TrailSample, TrailStyleParams } from './types';
import { type ArtPalette, evalThinFilmColor, rgbToCss } from './palettes';
import { curl2D, hash11, hash12, hashString } from './noise';

/** Draws a single tapered organic painterly brushstroke polygon with dry-brush bristle lines. */
function drawBrushStroke(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angleRad: number,
  length: number,
  width: number,
  colorCss: string,
  highlightCss: string,
  seed: number,
  alpha: number,
): void {
  if (length < 2 || width < 0.7 || alpha <= 0.02) return;
  const hw = width * 0.5;
  const hl = length * 0.5;
  const skew = (hash11(seed * 3.7) - 0.5) * width * 0.5;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // Tapered organic brushstroke silhouette (never a capsule or circle!)
  ctx.beginPath();
  ctx.moveTo(-hl, skew * 0.3);
  ctx.bezierCurveTo(-hl * 0.45, -hw * 1.15, hl * 0.4, -hw * 0.95 + skew, hl, -hw * 0.12);
  ctx.bezierCurveTo(hl * 0.42, hw * 1.05 + skew, -hl * 0.48, hw * 1.18, -hl, skew * 0.3);
  ctx.closePath();
  ctx.fillStyle = colorCss;
  ctx.fill();

  // Subtle internal bristle striations for tactile oil/pastel impasto texture
  ctx.lineWidth = Math.max(0.6, width * 0.16);
  ctx.strokeStyle = highlightCss;
  for (let b = -1; b <= 1; b += 2) {
    const by = b * hw * 0.38;
    const inset = 0.22 + hash11(seed + b * 7.1) * 0.16;
    ctx.beginPath();
    ctx.moveTo(-hl * (1 - inset), by);
    ctx.quadraticCurveTo(0, by + skew * 0.35, hl * (1 - inset * 0.9), by * 0.65);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Fallback Canvas2D pearlescent fluid ribbon used only when WebGL is unavailable.
 */
export function drawFallbackPearlescentRibbon(
  ctx: CanvasRenderingContext2D,
  samples: TrailSample[],
  palette: ArtPalette,
  params: TrailStyleParams,
  isDarkMap: boolean,
  timeSec: number,
  opacityScale: number = 1,
): void {
  if (samples.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    const rgb = evalThinFilmColor(
      palette.filmShiftNm + Math.sin(a.twist + timeSec) * 95,
      0.55 + 0.35 * Math.cos(a.twist),
      params.saturation,
      isDarkMap,
    );
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineWidth = a.width * 1.65;
    ctx.strokeStyle = rgbToCss(rgb, a.alpha * 0.52 * opacityScale, params.saturation, isDarkMap ? 0 : 0.16);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Layer 2 (Broken Color Technique) — primary medium for B. Monet in Motion,
 * and edge / disintegration brushwork for D. Iridescent Impression.
 */
export function drawImpressionistBrushstrokes(
  ctx: CanvasRenderingContext2D,
  subjectId: string,
  samples: TrailSample[],
  palette: ArtPalette,
  params: TrailStyleParams,
  isDarkMap: boolean,
  timeSec: number,
  mode: 'full-monet' | 'edge-impression',
): void {
  if (samples.length < 3 || params.brushDensity <= 0.02) return;
  const seedBase = hashString(subjectId);
  const darken = isDarkMap ? 0 : 0.18;

  const isMonet = mode === 'full-monet';
  const layers = isMonet ? 4 : 2;
  const spacingStride = isMonet
    ? Math.max(1, Math.round(2.8 - params.brushDensity * 1.7))
    : Math.max(2, Math.round(4.0 - params.brushDensity * 2.1));

  // For full Monet mode, lay down a whisper-light discontinuous dry-brush underpainting pass
  if (isMonet) {
    for (let i = 2; i < samples.length - 1; i += 4) {
      const s = samples[i];
      if (s.alpha < 0.05) continue;
      if (hash12(i * 0.91 + seedBase, 8.3) > 0.68) continue;
      const baseAngle = Math.atan2(s.ty, s.tx) + (hash12(i, 3.1) - 0.5) * 0.25;
      const washRgb = evalThinFilmColor(
        palette.filmShiftNm + (i % 2 === 0 ? -95 : 105),
        0.72,
        params.saturation * 0.95,
        isDarkMap,
      );
      drawBrushStroke(
        ctx,
        s.x,
        s.y,
        baseAngle,
        24 + s.u * 14,
        Math.max(8, s.width * 1.45),
        rgbToCss(washRgb, 1, params.saturation, isDarkMap ? 0 : 0.08),
        'rgba(255,255,255,0.08)',
        i * 11 + seedBase,
        s.alpha * (isDarkMap ? 0.16 : 0.20),
      );
    }
  }

  for (let i = 1; i < samples.length - 1; i += spacingStride) {
    const s = samples[i];
    if (s.alpha < 0.04) continue;

    // Deliberate negative space / breathing rhythm (cluster & pause like Monet)
    const waveGap = isMonet ? 0.55 + 0.45 * Math.sin(s.arcLen * 0.055 + seedBase) : 1;
    const keepProb = isMonet
      ? (0.50 + params.brushDensity * 0.36) * waveGap + 0.16
      : 0.32 + params.brushDensity * 0.42;
    const hKeep = hash12(i * 1.13 + seedBase, 4.7);
    if (hKeep > keepProb) continue;

    const baseAngle = Math.atan2(s.ty, s.tx);

    for (let l = 0; l < layers; l++) {
      const h = hash12(i * 2.31 + l * 17.9, seedBase * 0.37);
      const h2 = hash12(i * 5.71 + l * 9.3, seedBase * 0.19);
      const h3 = hash12(i * 3.17 + l * 23.1, seedBase * 0.61);

      // Edge-impression concentrates strokes along ribbon edges & disintegrating tail
      const edgeBias = !isMonet && s.u > 0.36 ? (l === 0 ? 1 : -1) * (0.62 + h * 0.5) : (h - 0.5) * 2.45;
      const tailScatter = (1 - s.u) * (isMonet ? 16 : 18);
      const curl = curl2D(s.arcLen * 0.02 + seedBase * 0.01, timeSec * 0.25 + l);

      const lateralOffset = edgeBias * s.width * (isMonet ? 1.25 : 1.05) + curl.x * tailScatter * 0.45;
      const alongDrift = curl.y * tailScatter * 0.5;

      const cx = s.x + s.nx * lateralOffset + s.tx * alongDrift;
      const cy = s.y + s.ny * lateralOffset + s.ty * alongDrift;

      // Curvature fans strokes slightly like a painter turning their wrist
      const fanAngle = (h2 - 0.5) * (isMonet ? 0.52 : 0.38) + s.curvature * 16 * (l === 0 ? 1 : -0.6);
      const angle = baseAngle + fanAngle;

      // Discrete unblended optical pigment selection (warm/cool juxtaposition!)
      const pigIdx = Math.floor((h3 * 10 + i + l * 2) % palette.strokes.length);
      const pigment = palette.strokes[pigIdx];
      const thinShift = evalThinFilmColor(
        palette.filmShiftNm + (h2 - 0.5) * 185 + s.u * 90,
        0.65,
        params.saturation,
        isDarkMap,
      );
      const finalPigment: [number, number, number] = isMonet
        ? [
            pigment[0] * 0.80 + thinShift[0] * 0.20,
            pigment[1] * 0.80 + thinShift[1] * 0.20,
            pigment[2] * 0.80 + thinShift[2] * 0.20,
          ]
        : [
            pigment[0] * 0.55 + thinShift[0] * 0.45,
            pigment[1] * 0.55 + thinShift[1] * 0.45,
            pigment[2] * 0.55 + thinShift[2] * 0.45,
          ];

      const strokeLen = isMonet
        ? (15 + h * 17) * (0.58 + s.u * 0.55)
        : (10 + h * 12) * (0.52 + s.u * 0.48);
      const strokeW = isMonet
        ? (4.2 + h2 * 5.2) * (0.52 + s.u * 0.54)
        : (2.4 + h2 * 3.1) * (0.48 + s.u * 0.46);

      // Tail disintegration breaks strokes smaller and more translucent
      const tailFrag = s.u < 0.3 ? 0.55 + (s.u / 0.3) * 0.45 : 1;
      const strokeAlpha = s.alpha * (isMonet ? 0.62 + h * 0.28 : 0.42 + h * 0.32) * tailFrag;

      const colorCss = rgbToCss(finalPigment, 1, params.saturation * (isMonet ? 1.18 : 0.96), isDarkMap ? 0 : isMonet ? 0.14 : darken);
      const highlightCss = isDarkMap
        ? 'rgba(255, 255, 255, 0.34)'
        : 'rgba(255, 255, 255, 0.52)';

      drawBrushStroke(
        ctx,
        cx,
        cy,
        angle,
        strokeLen,
        strokeW,
        colorCss,
        highlightCss,
        i * 7 + l * 3 + seedBase,
        strokeAlpha,
      );
    }
  }
}

/**
 * Primary overlay for C. Bubble Memory:
 * Opalescent thin-film floating bubbles drifting along Curl Noise with chromatic rims
 * and crescent Fresnel reflections, dissolving into delicate open arcs near the tail.
 */
export function drawBubbleMemoryOverlay(
  ctx: CanvasRenderingContext2D,
  subjectId: string,
  samples: TrailSample[],
  palette: ArtPalette,
  params: TrailStyleParams,
  isDarkMap: boolean,
  timeSec: number,
): void {
  if (samples.length < 3) return;
  const seedBase = hashString(subjectId);
  const density = 0.35 + Math.max(params.brushDensity, params.accentDensity) * 0.65;
  const stride = Math.max(2, Math.round(4.4 - density * 2.2));

  for (let i = 1; i < samples.length - 1; i += stride) {
    const s = samples[i];
    if (s.alpha < 0.05) continue;

    const countHere = hash12(i + seedBase, 11.3) > 0.62 ? 2 : 1;
    for (let b = 0; b < countHere; b++) {
      const h1 = hash12(i * 3.1 + b * 19.7, seedBase * 0.41);
      const h2 = hash12(i * 6.7 + b * 7.3, seedBase * 0.23);
      const h3 = hash12(i * 1.9 + b * 31.1, seedBase * 0.89);

      const curl = curl2D(s.arcLen * 0.018 + b * 3.1, timeSec * 0.38 + seedBase * 0.05);
      const driftSpread = (1 - s.u) * 20 + 6;
      const lat = (h1 - 0.5) * s.width * 2.1 + curl.x * driftSpread;
      const along = curl.y * driftSpread * 0.55;
      const cx = s.x + s.nx * lat + s.tx * along;
      const cy = s.y + s.ny * lat + s.ty * along;

      const baseR = (3.4 + h2 * 7.8) * (0.48 + s.u * 0.56);
      const breathingR = baseR * (0.93 + 0.07 * Math.sin(timeSec * 2.4 + h3 * 12));
      const bubbleAlpha = s.alpha * (0.35 + 0.5 * h2);

      const rimCool = evalThinFilmColor(palette.filmShiftNm - 80 + h3 * 120, 0.42, params.saturation * 1.15, isDarkMap);
      const rimWarm = evalThinFilmColor(palette.filmShiftNm + 125 + h2 * 90, 0.72, params.saturation * 1.15, isDarkMap);

      ctx.save();
      if (s.u < 0.26 && h3 > 0.35) {
        // Layer 4 dissolving refraction arc as bubble evaporates at tail
        ctx.beginPath();
        ctx.arc(cx, cy, breathingR * 1.18, h1 * Math.PI * 2, h1 * Math.PI * 2 + Math.PI * (0.7 + s.u * 1.8));
        ctx.lineWidth = 1.15;
        ctx.strokeStyle = rgbToCss(rimCool, bubbleAlpha * 0.65, params.saturation, isDarkMap ? 0 : 0.14);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      // Milky opalescent glassy fill
      const fillGrad = ctx.createRadialGradient(
        cx - breathingR * 0.3,
        cy - breathingR * 0.3,
        breathingR * 0.1,
        cx,
        cy,
        breathingR,
      );
      fillGrad.addColorStop(0, `rgba(255, 255, 255, ${(bubbleAlpha * (isDarkMap ? 0.34 : 0.55)).toFixed(3)})`);
      fillGrad.addColorStop(0.68, rgbToCss(rimCool, bubbleAlpha * 0.12, params.saturation, isDarkMap ? 0 : 0.08));
      fillGrad.addColorStop(1, rgbToCss(rimWarm, bubbleAlpha * 0.48, params.saturation, isDarkMap ? 0 : 0.2));
      ctx.beginPath();
      ctx.arc(cx, cy, breathingR, 0, Math.PI * 2);
      ctx.fillStyle = fillGrad;
      ctx.fill();

      // Chromatic thin-film rim
      const rimGrad = ctx.createLinearGradient(cx - breathingR, cy - breathingR, cx + breathingR, cy + breathingR);
      rimGrad.addColorStop(0, rgbToCss(rimCool, bubbleAlpha * 0.96, params.saturation * 1.25, isDarkMap ? 0 : 0.18));
      rimGrad.addColorStop(0.5, `rgba(255, 255, 255, ${(bubbleAlpha * 0.88).toFixed(3)})`);
      rimGrad.addColorStop(1, rgbToCss(rimWarm, bubbleAlpha * 0.94, params.saturation * 1.25, isDarkMap ? 0 : 0.18));
      ctx.lineWidth = (isDarkMap ? 1.15 : 1.35) + params.glossiness * 0.6;
      ctx.strokeStyle = rimGrad;
      ctx.stroke();

      // Delicate curved Fresnel crescent highlight
      ctx.beginPath();
      ctx.arc(cx, cy, breathingR * 0.72, -Math.PI * 0.85, -Math.PI * 0.42);
      ctx.lineWidth = Math.max(1.0, breathingR * 0.18);
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(255, 255, 255, ${(bubbleAlpha * (0.55 + params.glossiness * 0.38)).toFixed(3)})`;
      ctx.stroke();

      ctx.restore();
    }
  }
}

/** Concave-curved Y2K liquid-chrome 4-point star glint (sharp editorial sparkle). */
function drawY2KStarGlint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colorCss: string,
  outlineCss: string | null,
  alpha: number,
): void {
  if (radius < 1.5 || alpha <= 0.03) return;
  const waist = radius * 0.19;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.beginPath();
  ctx.moveTo(0, -radius);
  ctx.quadraticCurveTo(waist, -waist, radius, 0);
  ctx.quadraticCurveTo(waist, waist, 0, radius);
  ctx.quadraticCurveTo(-waist, waist, -radius, 0);
  ctx.quadraticCurveTo(-waist, -waist, 0, -radius);
  ctx.closePath();
  ctx.fillStyle = colorCss;
  ctx.fill();
  if (outlineCss) {
    ctx.lineWidth = 0.85;
    ctx.strokeStyle = outlineCss;
    ctx.stroke();
  }
  ctx.restore();
}

/** Tilted translucent opalescent glass shard with subtle chromatic dispersion edge. */
function drawGlassShard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  palette: ArtPalette,
  isDarkMap: boolean,
  alpha: number,
): void {
  if (size < 2 || alpha <= 0.03) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(-size * 0.9, -size * 0.25);
    ctx.lineTo(size * 0.2, -size * 0.55);
    ctx.lineTo(size * 1.0, size * 0.18);
    ctx.lineTo(-size * 0.15, size * 0.48);
    ctx.closePath();
  };

  trace();
  ctx.fillStyle = isDarkMap ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.48)';
  ctx.fill();

  ctx.lineWidth = 0.95;
  ctx.strokeStyle = rgbToCss(palette.tintA, 0.85, 1.1, isDarkMap ? 0 : 0.25);
  ctx.stroke();

  // Chromatic dispersion edge offset
  ctx.translate(0.9, -0.7);
  trace();
  ctx.lineWidth = 0.7;
  ctx.strokeStyle = rgbToCss(palette.accent, 0.6, 1.1, isDarkMap ? 0 : 0.22);
  ctx.stroke();
  ctx.restore();
}

/**
 * Layer 3 (Y2K Optical Accents) & Layer 4 (Tail Optical Remnants):
 * Strictly restrained, curvature & crest anchored, zero firework spam.
 */
export function drawY2KOpticalAccents(
  ctx: CanvasRenderingContext2D,
  subjectId: string,
  samples: TrailSample[],
  palette: ArtPalette,
  params: TrailStyleParams,
  isDarkMap: boolean,
  timeSec: number,
  maxAccents: number = 9,
): void {
  if (samples.length < 4 || params.accentDensity <= 0.03) return;
  const seed = hashString(subjectId);
  const budget = Math.max(2, Math.round(maxAccents * params.accentDensity));
  let drawn = 0;

  // Pick anchors spaced along the ribbon, biased toward curvature peaks & crests
  const step = Math.max(3, Math.floor(samples.length / (budget + 1)));
  for (let i = 2; i < samples.length - 1 && drawn < budget; i += step) {
    const s = samples[i];
    if (s.alpha < 0.06) continue;
    const h = hash12(i * 4.3 + seed, 19.7);
    const h2 = hash12(i * 2.1 + seed, 31.3);

    const side = (drawn + seed) % 2 === 0 ? 1 : -1;
    const offsetDist = s.width * (0.72 + h * 0.75) + (1 - s.u) * 6;
    const ax = s.x + s.nx * side * offsetDist;
    const ay = s.y + s.ny * side * offsetDist;

    const twinkle = 0.55 + 0.45 * Math.sin(timeSec * 3.1 + drawn * 1.9 + seed);
    const kind = drawn % 4;
    const alpha = s.alpha * (0.45 + 0.45 * twinkle);

    if (kind === 0) {
      // Crisp Y2K concave liquid-chrome 4-point star glint
      const r = (5.0 + h2 * 4.4 + Math.min(2.6, Math.abs(s.curvature) * 165)) * (0.75 + 0.25 * twinkle);
      const col = isDarkMap
        ? rgbToCss(palette.base, 1, 1)
        : '#ffffff';
      const outline = isDarkMap
        ? null
        : rgbToCss(palette.tintA, 0.92, 1.35, 0.22);
      drawY2KStarGlint(ctx, ax, ay, r, col, outline, alpha);
    } else if (kind === 1) {
      // Tilted translucent glass shard with chromatic rim
      const sz = 4.2 + h * 3.6;
      const angle = Math.atan2(s.ty, s.tx) + (h2 - 0.5) * 0.9;
      drawGlassShard(ctx, ax, ay, sz, angle, palette, isDarkMap, alpha * 0.85);
    } else if (kind === 2) {
      // Micro pearl bubble
      const r = 2.4 + h * 2.2;
      const rim = evalThinFilmColor(palette.filmShiftNm + h2 * 140, 0.6, params.saturation, isDarkMap);
      ctx.save();
      ctx.beginPath();
      ctx.arc(ax, ay, r, 0, Math.PI * 2);
      ctx.fillStyle = rgbToCss(palette.base, alpha * 0.55, 1, isDarkMap ? 0 : 0.08);
      ctx.fill();
      ctx.lineWidth = 0.95;
      ctx.strokeStyle = rgbToCss(rim, alpha * 0.85, params.saturation, isDarkMap ? 0 : 0.2);
      ctx.stroke();
      ctx.restore();
    } else {
      // Liquid-silver reflection fleck (tiny diamond sliver)
      const angle = Math.atan2(s.ty, s.tx) + 0.4;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(angle);
      ctx.globalAlpha = alpha * 0.82;
      ctx.fillStyle = isDarkMap ? '#e2e8f0' : '#475569';
      ctx.beginPath();
      ctx.moveTo(-4.5, 0);
      ctx.lineTo(0, -1.6);
      ctx.lineTo(4.5, 0);
      ctx.lineTo(0, 1.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    drawn++;
  }
}
