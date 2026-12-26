import type { TrailPaletteId } from './types';

export type RGB = [number, number, number]; // 0..1

export interface ArtPalette {
  id: TrailPaletteId;
  label: string;
  base: RGB;        // pearl / opalescent anchor
  tintA: RGB;       // cool optical tint
  tintB: RGB;       // warm optical tint
  accent: RGB;      // highlight / metal / champagne glint
  filmShiftNm: number; // phase anchor for thin-film interference
  strokes: RGB[];   // unblended Impressionist broken-color pigments
}

export const ART_PALETTES: Record<TrailPaletteId, ArtPalette> = {
  'pearl-lavender': {
    id: 'pearl-lavender',
    label: '珍珠幻紫',
    base: [0.95, 0.94, 0.99],       // pearl white
    tintA: [0.76, 0.70, 0.98],      // iridescent lavender
    tintB: [0.64, 0.85, 0.97],      // glacier blue
    accent: [0.96, 0.88, 0.74],     // champagne gold
    filmShiftNm: 410,
    strokes: [
      [0.95, 0.94, 0.99], // pearl white
      [0.77, 0.69, 0.98], // lavender
      [0.58, 0.83, 0.97], // glacier blue
      [0.96, 0.71, 0.84], // translucent pink
      [0.64, 0.93, 0.85], // mint mist
      [0.96, 0.87, 0.70], // champagne
    ],
  },
  'glacier-mint': {
    id: 'glacier-mint',
    label: '冰川薄荷',
    base: [0.93, 0.98, 0.98],       // frosted pearl
    tintA: [0.56, 0.84, 0.96],      // glacier blue
    tintB: [0.62, 0.93, 0.84],      // mint green
    accent: [0.89, 0.92, 0.97],     // liquid silver
    filmShiftNm: 505,
    strokes: [
      [0.94, 0.98, 0.99],
      [0.54, 0.82, 0.96],
      [0.60, 0.92, 0.82],
      [0.79, 0.75, 0.98],
      [0.96, 0.89, 0.76],
      [0.85, 0.89, 0.95],
    ],
  },
  'rose-champagne': {
    id: 'rose-champagne',
    label: '玫瑰香槟',
    base: [0.98, 0.95, 0.95],       // warm pearl
    tintA: [0.96, 0.69, 0.82],      // opalescent rose
    tintB: [0.97, 0.86, 0.69],      // champagne gold
    accent: [0.83, 0.77, 0.98],     // soft iris
    filmShiftNm: 345,
    strokes: [
      [0.98, 0.95, 0.96],
      [0.96, 0.68, 0.82],
      [0.97, 0.86, 0.68],
      [0.79, 0.73, 0.97],
      [0.66, 0.87, 0.96],
      [0.92, 0.91, 0.95],
    ],
  },
};

export function pickPaletteForId(id: string): TrailPaletteId {
  const keys: TrailPaletteId[] = ['pearl-lavender', 'glacier-mint', 'rose-champagne'];
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return keys[sum % keys.length];
}

/**
 * Physical thin-film interference spectral approximation (Airy-inspired phase modulation)
 * converting optical path difference (in nm) directly to pearlescent RGB.
 * Calibrated differently for dark vs light map surfaces to preserve editorial elegance.
 */
export function evalThinFilmColor(
  thicknessNm: number,
  cosTheta: number,
  saturation: number,
  isDarkMap: boolean,
): RGB {
  const ior = 1.38; // opalescent mother-of-pearl / soap film
  const c = Math.max(0.15, Math.min(1.0, cosTheta));
  const sin2T = (1 - c * c) / (ior * ior);
  const cosT = Math.sqrt(Math.max(0.05, 1 - sin2T));
  const opd = 2 * ior * thicknessNm * cosT;

  // Canonical RGB wavelengths (nm)
  const r = 0.5 + 0.5 * Math.cos((2 * Math.PI * opd) / 635 + 0.25);
  const g = 0.5 + 0.5 * Math.cos((2 * Math.PI * opd) / 530 - 0.15);
  const b = 0.5 + 0.5 * Math.cos((2 * Math.PI * opd) / 460 - 0.65);

  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = Math.max(0, Math.min(1.4, saturation * 0.72));

  // Blend toward pearl base so color reads as opalescent light rather than raw RGB rainbow
  const pearlLift = isDarkMap ? 0.52 : 0.30;
  const outR = (luma + (r - luma) * sat) * (1 - pearlLift) + (isDarkMap ? 0.95 : 0.93) * pearlLift;
  const outG = (luma + (g - luma) * sat) * (1 - pearlLift) + (isDarkMap ? 0.93 : 0.90) * pearlLift;
  const outB = (luma + (b - luma) * sat) * (1 - pearlLift) + (isDarkMap ? 0.98 : 0.97) * pearlLift;

  return [
    Math.max(0, Math.min(1, outR)),
    Math.max(0, Math.min(1, outG)),
    Math.max(0, Math.min(1, outB)),
  ];
}

export function rgbToCss(rgb: RGB, alpha: number, saturation: number = 1, darkenForLight: number = 0): string {
  const luma = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
  let r = luma + (rgb[0] - luma) * saturation;
  let g = luma + (rgb[1] - luma) * saturation;
  let b = luma + (rgb[2] - luma) * saturation;
  if (darkenForLight > 0) {
    // Shift slightly deeper/richer on pale daytime maps without killing pearlescence
    r *= 1 - darkenForLight;
    g *= 1 - darkenForLight;
    b *= 1 - darkenForLight * 0.78;
  }
  const ri = Math.round(Math.max(0, Math.min(1, r)) * 255);
  const gi = Math.round(Math.max(0, Math.min(1, g)) * 255);
  const bi = Math.round(Math.max(0, Math.min(1, b)) * 255);
  return `rgba(${ri}, ${gi}, ${bi}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}
