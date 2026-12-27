import type { MotionParticleV4 } from './types';

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeInCubic(t: number): number {
  return t * t * t;
}

function computeLifecycleTransform(uRaw: number, seed: number): { scale: number; alpha: number } {
  const u = clamp01(uRaw);
  if (u < 0.2) {
    const t = u / 0.2;
    return {
      scale: 0.18 + 0.82 * easeOutBack(t),
      alpha: Math.min(1, t * 1.25),
    };
  }
  if (u < 0.68) {
    const breathe = 1 + 0.045 * Math.sin(u * Math.PI * 3.5 + (seed % 7));
    return { scale: breathe, alpha: 1 };
  }
  const t = (u - 0.68) / 0.32;
  const inv = 1 - easeInCubic(t);
  return {
    scale: Math.max(0.08, 0.15 + 0.85 * inv),
    alpha: Math.max(0, inv),
  };
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  rOuter: number,
  rInner: number,
  tallStretch = 1,
): void {
  ctx.beginPath();
  ctx.moveTo(0, -rOuter * tallStretch);
  ctx.quadraticCurveTo(rInner, -rInner, rOuter, 0);
  ctx.quadraticCurveTo(rInner, rInner, 0, rOuter * tallStretch);
  ctx.quadraticCurveTo(-rInner, rInner, -rOuter, 0);
  ctx.quadraticCurveTo(-rInner, -rInner, 0, -rOuter * tallStretch);
  ctx.closePath();
}

function drawRoundedOutline(
  ctx: CanvasRenderingContext2D,
  isDarkMap: boolean,
  boldInk = false,
  lightStrokeColor = 'rgba(255,255,255,0.94)',
): void {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (boldInk) {
    ctx.strokeStyle = isDarkMap ? '#090d16' : '#18181b';
    ctx.lineWidth = isDarkMap ? 1.8 : 1.45;
  } else {
    ctx.strokeStyle = isDarkMap ? 'rgba(9, 13, 22, 0.86)' : lightStrokeColor;
    ctx.lineWidth = isDarkMap ? 1.9 : 1.8;
  }
  ctx.stroke();
}

export function drawMotionGlyph(
  ctx: CanvasRenderingContext2D,
  p: MotionParticleV4,
  avatarDiameterPx: number,
  nowMs: number,
  isDarkMap: boolean,
): void {
  const { scale, alpha } = computeLifecycleTransform(p.effectiveProgress, p.seed);
  if (alpha <= 0.02 || scale <= 0.05) return;

  const baseSize = p.sizeD * avatarDiameterPx;
  const r = Math.max(3.2, baseSize * 0.68);
  const ageSec = Math.max(0, (nowMs - p.spawnTimeMs) / 1000);

  let x = p.screenX;
  let y = p.screenY;
  let angle = p.rotationRad + p.rotSpeedRad * ageSec;

  if (p.skin === 'petal') {
    x += Math.sin(ageSec * 4.4 + p.flutterPhase) * 3.8;
    angle += Math.sin(ageSec * 3.2 + p.flutterPhase) * 0.25;
  }

  ctx.save();
  ctx.globalAlpha = alpha;

  if (p.skin === 'pixel') {
    // Crisp integer-snapped arcade pixel charms (zero rotation blur!)
    const px = Math.max(2.5, Math.round((baseSize * scale) / 1.85));
    const gx = Math.round(x);
    const gy = Math.round(y);
    ctx.translate(gx, gy);

    const drawCell = (cx: number, cy: number, color: string, hi?: string) => {
      const rx = Math.round(cx * px);
      const ry = Math.round(cy * px);
      // 1px crisp dark backing shadow for instant sticker legibility
      ctx.fillStyle = isDarkMap ? 'rgba(0,0,0,0.62)' : 'rgba(15,23,42,0.28)';
      ctx.fillRect(rx + 1, ry + 1, px, px);
      ctx.fillStyle = isDarkMap ? '#090d16' : '#ffffff';
      ctx.fillRect(rx - 0.5, ry - 0.5, px + 1, px + 1);
      ctx.fillStyle = color;
      ctx.fillRect(rx, ry, px, px);
      if (hi) {
        ctx.fillStyle = hi;
        ctx.fillRect(rx, ry, Math.max(1, Math.floor(px * 0.4)), Math.max(1, Math.floor(px * 0.4)));
      }
    };

    if (p.shapeVariant === 0) {
      drawCell(-0.5, -0.5, p.colorHex, p.accentHex);
    } else if (p.shapeVariant === 1) {
      // L-tetromino corner
      drawCell(-1, -1, p.colorHex, p.accentHex);
      drawCell(-1, 0, p.colorHex);
      drawCell(0, 0, p.colorHex);
    } else if (p.shapeVariant === 2) {
      // Classic 5-pixel retro sparkle cross
      drawCell(0, -1, p.accentHex);
      drawCell(-1, 0, p.colorHex);
      drawCell(0, 0, p.colorHex, '#ffffff');
      drawCell(1, 0, p.colorHex);
      drawCell(0, 1, p.accentHex);
    } else {
      // Tiny hollow 2x2 diagonal pixel pair
      drawCell(-0.9, -0.9, p.colorHex, p.accentHex);
      drawCell(0.2, 0.2, p.accentHex);
    }
    ctx.restore();
    return;
  }

  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Subtle hard offset contact shadow (zero muddy blur)
  const addHardShadow = () => {
    ctx.shadowColor = isDarkMap ? 'rgba(0,0,0,0.45)' : 'rgba(15,23,42,0.16)';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1;
  };

  if (p.skin === 'stardust') {
    addHardShadow();
    const starLightStroke = 'rgba(30, 41, 59, 0.34)';
    if (p.shapeVariant === 0) {
      drawFourPointStar(ctx, r * 1.25, r * 0.28, 1.0);
      drawRoundedOutline(ctx, isDarkMap, false, starLightStroke);
      ctx.fillStyle = p.colorHex;
      ctx.fill();
      ctx.fillStyle = p.accentHex;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shapeVariant === 1) {
      drawFourPointStar(ctx, r * 1.02, r * 0.22, 1.44);
      drawRoundedOutline(ctx, isDarkMap, false, starLightStroke);
      ctx.fillStyle = p.colorHex;
      ctx.fill();
    } else if (p.shapeVariant === 2) {
      // Crisp tilted diamond glint
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.02);
      ctx.lineTo(r * 0.62, 0);
      ctx.lineTo(0, r * 1.02);
      ctx.lineTo(-r * 0.62, 0);
      ctx.closePath();
      drawRoundedOutline(ctx, isDarkMap, false, starLightStroke);
      ctx.fillStyle = p.colorHex;
      ctx.fill();
    } else {
      // Mini star + tiny detached glint speck
      drawFourPointStar(ctx, r * 0.82, r * 0.19, 1.0);
      drawRoundedOutline(ctx, isDarkMap, false, starLightStroke);
      ctx.fillStyle = p.colorHex;
      ctx.fill();
      ctx.shadowOffsetY = 0;
      ctx.beginPath();
      ctx.arc(r * 0.96, -r * 0.72, Math.max(1.5, r * 0.23), 0, Math.PI * 2);
      ctx.fillStyle = isDarkMap ? '#fef9c3' : '#f59e0b';
      ctx.fill();
    }
  } else if (p.skin === 'impression') {
    // Directional short impasto brushstrokes & broken-color chips (GRIS / Monet feel)
    const w = r * 1.65;
    const h = r * 0.62;
    if (p.shapeVariant === 0) {
      ctx.beginPath();
      ctx.moveTo(-w, -h * 0.45);
      ctx.quadraticCurveTo(0, -h * 1.15, w, -h * 0.35);
      ctx.quadraticCurveTo(w * 1.1, h * 0.5, w * 0.8, h * 0.85);
      ctx.quadraticCurveTo(0, h * 0.6, -w * 0.9, h * 0.75);
      ctx.closePath();
      drawRoundedOutline(ctx, isDarkMap, false, 'rgba(255,255,255,0.82)');
      ctx.fillStyle = p.colorHex;
      ctx.fill();
      // Subtle unblended dry-brush ridge
      ctx.fillStyle = p.accentHex;
      ctx.beginPath();
      ctx.ellipse(-w * 0.18, -h * 0.18, w * 0.48, h * 0.24, -0.06, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shapeVariant === 1) {
      // Irregular gouache pigment chip
      ctx.beginPath();
      ctx.moveTo(-w * 0.68, -h * 0.82);
      ctx.lineTo(w * 0.52, -h * 0.98);
      ctx.lineTo(w * 0.78, h * 0.38);
      ctx.lineTo(-w * 0.28, h * 0.92);
      ctx.lineTo(-w * 0.76, h * 0.12);
      ctx.closePath();
      drawRoundedOutline(ctx, isDarkMap, false, 'rgba(255,255,255,0.85)');
      ctx.fillStyle = p.colorHex;
      ctx.fill();
    } else if (p.shapeVariant === 2) {
      // Curved palette-knife flick
      ctx.beginPath();
      ctx.moveTo(-w * 0.9, h * 0.45);
      ctx.quadraticCurveTo(-w * 0.1, -h * 1.05, w * 0.95, -h * 0.28);
      ctx.quadraticCurveTo(w * 0.12, -h * 0.08, -w * 0.55, h * 0.88);
      ctx.closePath();
      drawRoundedOutline(ctx, isDarkMap, false, 'rgba(255,255,255,0.8)');
      ctx.fillStyle = p.colorHex;
      ctx.fill();
    } else {
      // Optical broken-color twin dabs (unblended!)
      ctx.fillStyle = p.colorHex;
      ctx.beginPath();
      ctx.roundRect(-w * 0.82, -h * 0.65, w * 0.95, h * 0.75, h * 0.36);
      ctx.fill();
      ctx.fillStyle = p.accentHex;
      ctx.beginPath();
      ctx.roundRect(-w * 0.05, h * 0.08, w * 0.78, h * 0.62, h * 0.3);
      ctx.fill();
    }
  } else if (p.skin === 'petal') {
    addHardShadow();
    if (p.shapeVariant === 0 || p.shapeVariant === 2) {
      // Notched sakura petal
      const w = r * 0.82;
      const h = r * 1.15;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.85);
      ctx.bezierCurveTo(-w * 1.15, h * 0.25, -w * 0.95, -h * 0.85, -w * 0.22, -h * 0.88);
      ctx.lineTo(0, -h * 0.58);
      ctx.lineTo(w * 0.22, -h * 0.88);
      ctx.bezierCurveTo(w * 0.95, -h * 0.85, w * 1.15, h * 0.25, 0, h * 0.85);
      ctx.closePath();
      drawRoundedOutline(ctx, isDarkMap, false, 'rgba(255,255,255,0.92)');
      ctx.fillStyle = p.colorHex;
      ctx.fill();
      ctx.strokeStyle = p.accentHex;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.48);
      ctx.lineTo(0, -h * 0.2);
      ctx.stroke();
    } else if (p.shapeVariant === 1) {
      // Slender spring leaf with midrib vein
      const w = r * 0.62;
      const h = r * 1.25;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.85);
      ctx.quadraticCurveTo(-w * 1.1, 0, 0, -h * 0.92);
      ctx.quadraticCurveTo(w * 1.1, 0, 0, h * 0.85);
      ctx.closePath();
      drawRoundedOutline(ctx, isDarkMap, false, 'rgba(255,255,255,0.9)');
      ctx.fillStyle = '#22c55e';
      ctx.fill();
      ctx.strokeStyle = '#dcfce7';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.62);
      ctx.lineTo(0, -h * 0.55);
      ctx.stroke();
    } else {
      // Delicate round blossom dot
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      drawRoundedOutline(ctx, isDarkMap, false, 'rgba(255,255,255,0.94)');
      ctx.fillStyle = p.colorHex;
      ctx.fill();
    }
  } else if (p.skin === 'pop') {
    // Bold Mario Wonder / Splatoon graphic sticker symbols with crisp dark ink stroke
    addHardShadow();
    if (p.shapeVariant === 0) {
      // Hand-drawn mini zigzag lightning bolt
      ctx.beginPath();
      ctx.moveTo(r * 0.16, -r * 1.18);
      ctx.lineTo(-r * 0.72, r * 0.08);
      ctx.lineTo(-r * 0.05, r * 0.08);
      ctx.lineTo(-r * 0.28, r * 1.18);
      ctx.lineTo(r * 0.74, -r * 0.14);
      ctx.lineTo(r * 0.06, -r * 0.14);
      ctx.closePath();
      drawRoundedOutline(ctx, isDarkMap, true);
      ctx.fillStyle = p.colorHex;
      ctx.fill();
    } else if (p.shapeVariant === 1) {
      // Chunky graphic ring / donut
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(2.4, r * 0.46);
      ctx.strokeStyle = isDarkMap ? '#090d16' : '#18181b';
      ctx.stroke();
      ctx.lineWidth = Math.max(1.4, r * 0.24);
      ctx.strokeStyle = p.colorHex;
      ctx.stroke();
    } else if (p.shapeVariant === 2) {
      // Playful rounded triangle
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.92);
      ctx.lineTo(r * 0.88, r * 0.68);
      ctx.lineTo(-r * 0.88, r * 0.68);
      ctx.closePath();
      drawRoundedOutline(ctx, isDarkMap, true);
      ctx.fillStyle = p.colorHex;
      ctx.fill();
    } else {
      // Snappy comic '+' cross mark
      const arm = r * 0.82;
      ctx.beginPath();
      ctx.moveTo(-arm, 0);
      ctx.lineTo(arm, 0);
      ctx.moveTo(0, -arm);
      ctx.lineTo(0, arm);
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(3.6, r * 0.66);
      ctx.strokeStyle = isDarkMap ? '#090d16' : '#18181b';
      ctx.stroke();
      ctx.lineWidth = Math.max(2.0, r * 0.34);
      ctx.strokeStyle = p.colorHex;
      ctx.stroke();
    }
  } else if (p.skin === 'pawprints') {
    addHardShadow();
    if (p.shapeVariant === 3) {
      // Alternating tiny 4-point star charm with cat paw
      drawFourPointStar(ctx, r * 0.82, r * 0.2, 1.0);
      drawRoundedOutline(ctx, isDarkMap, false, 'rgba(255,255,255,0.9)');
      ctx.fillStyle = '#f5c84c';
      ctx.fill();
    } else {
      // Crisp miniature cat paw print (main pad + 3 tiny toe beans)
      const strokeCol = isDarkMap ? 'rgba(9,13,22,0.86)' : 'rgba(255,255,255,0.96)';
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = strokeCol;
      ctx.fillStyle = p.colorHex;

      // Main bean pad
      ctx.beginPath();
      ctx.ellipse(0, r * 0.24, r * 0.56, r * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fill();

      // 3 toe beans
      const toes: Array<[number, number, number]> = [
        [-r * 0.46, -r * 0.36, r * 0.22],
        [0, -r * 0.56, r * 0.24],
        [r * 0.46, -r * 0.36, r * 0.22],
      ];
      for (const [tx, ty, tr] of toes) {
        ctx.beginPath();
        ctx.arc(tx, ty, tr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fill();
      }
    }
  } else if (p.skin === 'fox-ember') {
    addHardShadow();
    if (p.shapeVariant === 0 || p.shapeVariant === 2) {
      // Warm autumn fox-leaf silhouette
      ctx.beginPath();
      ctx.moveTo(0, r * 0.96);
      ctx.quadraticCurveTo(-r * 0.88, r * 0.05, 0, -r * 1.02);
      ctx.quadraticCurveTo(r * 0.88, r * 0.05, 0, r * 0.96);
      ctx.closePath();
      drawRoundedOutline(ctx, isDarkMap, false, 'rgba(255,255,255,0.9)');
      ctx.fillStyle = p.colorHex;
      ctx.fill();
    } else {
      // Crisp tiny diamond ember spark
      drawFourPointStar(ctx, r * 0.88, r * 0.24, 1.25);
      drawRoundedOutline(ctx, isDarkMap, false, 'rgba(255,255,255,0.9)');
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
    }
  } else if (p.skin === 'bamboo-ink') {
    if (p.shapeVariant === 0 || p.shapeVariant === 1) {
      // Slender crisp jade bamboo leaf
      ctx.beginPath();
      ctx.moveTo(-r * 1.2, r * 0.14);
      ctx.quadraticCurveTo(0, -r * 0.62, r * 1.2, -r * 0.08);
      ctx.quadraticCurveTo(0, r * 0.42, -r * 1.2, r * 0.14);
      ctx.closePath();
      drawRoundedOutline(ctx, isDarkMap, false, 'rgba(255,255,255,0.92)');
      ctx.fillStyle = p.colorHex === '#334155' ? '#10b981' : p.colorHex;
      ctx.fill();
    } else {
      // Minimalist calligraphic ink fleck
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.56, r * 0.34, 0.2, 0, Math.PI * 2);
      drawRoundedOutline(ctx, isDarkMap, false, 'rgba(255,255,255,0.9)');
      ctx.fillStyle = isDarkMap ? '#cbd5e1' : '#334155';
      ctx.fill();
    }
  }

  ctx.restore();
}
