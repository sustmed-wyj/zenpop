export type RGB = [number, number, number]; // 0..1 sRGB

export interface DerivedTrailPalette {
  coreA: RGB;          // saturated primary body tone matching avatar ring start
  coreB: RGB;          // saturated secondary body tone matching avatar ring end
  luminousCore: RGB;   // clean crisp highlight spine (warm ivory / tinted white, never gray)
  edgeInk: RGB;        // deeper high-chroma pigment pooling / contrast outline for map legibility
  accentSpark: RGB;    // subtle turn/speed filament accent
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [r / 255, g / 255, b / 255];
  }
  if (clean.length !== 6) return [0.49, 0.23, 0.93];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return [0.49, 0.23, 0.93];
  return [r / 255, g / 255, b / 255];
}

function rgbToHsl(rgb: RGB): [number, number, number] {
  const [r, g, b] = rgb;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) * 0.5;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): RGB {
  const hue = ((h % 1) + 1) % 1;
  const sat = clamp01(s);
  const lig = clamp01(l);
  if (sat === 0) return [lig, lig, lig];
  const q = lig < 0.5 ? lig * (1 + sat) : lig + sat - lig * sat;
  const p = 2 * lig - q;
  const tc = (t: number) => {
    const tt = ((t % 1) + 1) % 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [tc(hue + 1 / 3), tc(hue), tc(hue - 1 / 3)];
}

export function rgbToCss(rgb: RGB, alpha: number = 1): string {
  return `rgba(${Math.round(clamp01(rgb[0]) * 255)}, ${Math.round(clamp01(rgb[1]) * 255)}, ${Math.round(clamp01(rgb[2]) * 255)}, ${clamp01(alpha).toFixed(3)})`;
}

/**
 * Derives a pure, high-clarity 5-role trail palette directly from the character's avatar ring
 * (`primaryHex -> secondaryHex`). Eliminates muddy gray troughs on both light and dark maps.
 */
export function deriveTrailPalette(
  primaryHex: string,
  secondaryHex: string,
  isDarkMap: boolean,
): DerivedTrailPalette {
  const [h1, s1, l1] = rgbToHsl(hexToRgb(primaryHex));
  const [h2, s2, l2] = rgbToHsl(hexToRgb(secondaryHex));

  // Enforce clean high chroma (Splatoon / Spirit Blossom purity rule)
  const coreA = hslToRgb(
    h1,
    Math.max(0.76, Math.min(0.95, s1 * 1.06)),
    isDarkMap ? Math.max(0.56, Math.min(0.68, l1 * 1.08)) : Math.max(0.46, Math.min(0.58, l1 * 0.94)),
  );
  const coreB = hslToRgb(
    h2,
    Math.max(0.76, Math.min(0.95, s2 * 1.06)),
    isDarkMap ? Math.max(0.58, Math.min(0.70, l2 * 1.08)) : Math.max(0.48, Math.min(0.60, l2 * 0.94)),
  );

  // Crisp luminous silk core tinted gently toward primary hue (never cold flat gray)
  const luminousCore = hslToRgb(h2, isDarkMap ? 0.42 : 0.30, isDarkMap ? 0.94 : 0.96);

  // Watercolor pigment pooling / ink anchor boundary (deeper rich hue on light map, rich neon-free halo on dark)
  const edgeInk = isDarkMap
    ? hslToRgb(h1, Math.min(0.92, s1 + 0.08), 0.34)
    : hslToRgb(h1, Math.min(0.94, s1 + 0.12), 0.28);

  // Slightly warm-shifted kinetic spark for tight corners & acceleration
  const accentSpark = hslToRgb(h2 + 0.07, 0.92, isDarkMap ? 0.78 : 0.62);

  return { coreA, coreB, luminousCore, edgeInk, accentSpark };
}
