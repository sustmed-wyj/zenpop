export type TrailSkinId =
  | 'holographic-silk'
  | 'monet-in-motion'
  | 'bubble-memory'
  | 'iridescent-impression';

export type TrailPaletteId = 'pearl-lavender' | 'glacier-mint' | 'rose-champagne';

export interface TrailStyleParams {
  speedMultiplier: number;     // 0.3 .. 2.2
  curvatureIntensity: number;  // 0.2 .. 2.0 (used by Lab paths)
  trailLengthPx: number;       // 120 .. 460
  glossiness: number;          // 0.0 .. 1.0 (specular / liquid chrome / iridescence)
  brushDensity: number;        // 0.0 .. 1.0 (impressionist broken color brushwork)
  accentDensity: number;       // 0.0 .. 1.0 (Y2K optical accents)
  saturation: number;          // 0.2 .. 1.35
  dissolveSpeed: number;       // 0.4 .. 2.2
}

export const DEFAULT_TRAIL_PARAMS: TrailStyleParams = {
  speedMultiplier: 1.0,
  curvatureIntensity: 1.0,
  trailLengthPx: 340,
  glossiness: 0.85,
  brushDensity: 0.76,
  accentDensity: 0.56,
  saturation: 0.94,
  dissolveSpeed: 1.0,
};

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface TrailSample {
  x: number;
  y: number;
  tx: number;       // unit tangent X (tail -> head direction)
  ty: number;       // unit tangent Y
  nx: number;       // unit normal X (perpendicular left)
  ny: number;       // unit normal Y
  arcLen: number;   // cumulative arc length in screen px from tail
  u: number;        // normalized 0 (oldest tail) .. 1 (newest head)
  curvature: number; // signed curvature in rad/px
  width: number;    // organic variable ribbon half-width in px
  twist: number;    // ribbon twist phase in radians
  alpha: number;    // lifecycle opacity (includes stop dissolution sweep)
}

export interface ArtTrailSubject {
  id: string;
  skin: TrailSkinId;
  paletteId: TrailPaletteId;
  points: ScreenPoint[];
  headingDeg: number;
  speedKmh: number;
  stoppedSec: number; // seconds since friend stopped moving (0 while moving)
}

export interface TrailSkinMeta {
  id: TrailSkinId;
  code: string;
  name: string;
  enName: string;
  shortDesc: string;
  badgeColor: string;
  swatchGradient: string;
}

export const TRAIL_SKIN_META: TrailSkinMeta[] = [
  {
    id: 'iridescent-impression',
    code: 'D',
    name: '虹彩印象',
    enName: 'Iridescent Impression',
    shortDesc: '珍珠母贝流体 · 破碎笔触 · Y2K 光学残影',
    badgeColor: '#c084fc',
    swatchGradient: 'linear-gradient(135deg, #f8fafc 0%, #c4b5fd 28%, #93c5fd 55%, #f9a8d4 80%, #fde68a 100%)',
  },
  {
    id: 'holographic-silk',
    code: 'A',
    name: '全息丝绸',
    enName: 'Holographic Silk',
    shortDesc: '薄膜干涉虹彩 · 扭转丝带 · 液态银高光',
    badgeColor: '#93c5fd',
    swatchGradient: 'linear-gradient(135deg, #e2e8f0 0%, #7dd3fc 35%, #d8b4fe 68%, #f8fafc 100%)',
  },
  {
    id: 'monet-in-motion',
    code: 'B',
    name: '莫奈行笔',
    enName: 'Monet in Motion',
    shortDesc: '印象派破碎笔触 · 光学混色 · 留白呼吸感',
    badgeColor: '#86efac',
    swatchGradient: 'linear-gradient(135deg, #fde68a 0%, #f9a8d4 35%, #99f6e4 70%, #c4b5fd 100%)',
  },
  {
    id: 'bubble-memory',
    code: 'C',
    name: '泡泡记忆',
    enName: 'Bubble Memory',
    shortDesc: '透明玻璃薄膜 · 虹彩浮泡 · 折射光斑消散',
    badgeColor: '#f9a8d4',
    swatchGradient: 'linear-gradient(135deg, #f0f9ff 0%, #bae6fd 35%, #fbcfe8 72%, #e9d5ff 100%)',
  },
];

export function getTrailSkinMeta(id: TrailSkinId | undefined): TrailSkinMeta {
  return TRAIL_SKIN_META.find((s) => s.id === id) ?? TRAIL_SKIN_META[0];
}
