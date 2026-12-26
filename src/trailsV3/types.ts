export type TrailV3SchemeId =
  | 'celestial-silk'
  | 'spirit-ink'
  | 'velocity-bloom'
  | 'living-motion';

export type TrailV3ThemeId =
  | 'coral-amber'
  | 'violet-rose'
  | 'azure-mint'
  | 'emerald-gold';

export type KinematicMode = 'stopped' | 'walk' | 'cycle' | 'drive';

export interface TrailV3ThemePreset {
  id: TrailV3ThemeId;
  label: string;
  primaryHex: string;
  secondaryHex: string;
}

export const TRAIL_V3_THEMES: TrailV3ThemePreset[] = [
  { id: 'coral-amber', label: '珊瑚琥珀', primaryHex: '#ff5f6d', secondaryHex: '#f59e0b' },
  { id: 'violet-rose', label: '曜紫蔷薇', primaryHex: '#7c3aed', secondaryHex: '#ec4899' },
  { id: 'azure-mint', label: '蔚蓝薄荷', primaryHex: '#0284c7', secondaryHex: '#14b8a6' },
  { id: 'emerald-gold', label: '翠绿暖金', primaryHex: '#059669', secondaryHex: '#eab308' },
];

export interface TrailV3Params {
  themeId: TrailV3ThemeId;
  primaryHex: string;
  secondaryHex: string;
  speedMultiplier: number;     // 0.3 .. 2.2
  trailLengthPx: number;       // 120 .. 440
  bodyWidthPx: number;         // 8 .. 32 (half-width scaling reference)
  textureDensity: number;      // 0 .. 1
  highlightIntensity: number;  // 0 .. 1
  edgeBreakup: number;         // 0 .. 1
  opacity: number;             // 0.45 .. 1.0
  dissolveSec: number;         // 1.5 .. 6.0
  artIntensity: number;        // 0 .. 1
}

export const DEFAULT_TRAIL_V3_PARAMS: TrailV3Params = {
  themeId: 'violet-rose',
  primaryHex: '#7c3aed',
  secondaryHex: '#ec4899',
  speedMultiplier: 1.0,
  trailLengthPx: 290,
  bodyWidthPx: 18,
  textureDensity: 0.72,
  highlightIntensity: 0.62,
  edgeBreakup: 0.56,
  opacity: 0.94,
  dissolveSec: 3.6,
  artIntensity: 0.78,
};

export interface GeoTrailPoint {
  lat: number;
  lng: number;
  timestampMs: number;
  speedKmh: number;
  jumpBreak?: boolean;
}

export interface ScreenPt {
  x: number;
  y: number;
}

export interface TrailV3Sample {
  x: number;
  y: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
  arcLen: number;
  u: number;          // 0 = tail, 1 = head
  curvature: number;  // signed rad/px
  width: number;      // sculpted half-width in px
  alpha: number;      // lifecycle opacity (0..1)
  speedNorm: number;  // 0..1 normalized speed along trail
  dissolveMask: number; // 0 = vanished, 1 = solid body
}

export interface TrailV3Subject {
  id: string;
  name: string;
  emoji: string;
  schemeId: TrailV3SchemeId;
  primaryHex: string;
  secondaryHex: string;
  geoPoints: GeoTrailPoint[];
  currentCoord: { lat: number; lng: number };
  headingDeg: number;
  speedKmh: number;
  accelKmhPerSec: number;
  stoppedSec: number;
}

export interface TrailV3PerfMetrics {
  fps: number;
  frameMs: number;
  p95FrameMs: number;
  vertexCount: number;
  drawCalls: number;
  rendererMode: 'WebGL' | 'Canvas2D';
}

/** Modular asset definition modeled after Rocket League's decoupled Trail socket system. */
export interface TrailAssetDefinition {
  id: TrailV3SchemeId;
  code: string;
  name: string;
  enName: string;
  referenceNote: string;
  shaderMode: 0 | 1 | 2 | 3;
  bodyWidthScale: number;
  defaultOpacity: number;
  hasSilkFilaments: boolean;
  hasInkBrushLayer: boolean;
  hasVelocityArcs: boolean;
  shortDesc: string;
}

export const TRAIL_V3_ASSETS: TrailAssetDefinition[] = [
  {
    id: 'celestial-silk',
    code: 'A',
    name: '天际丝绸',
    enName: 'Celestial Silk',
    referenceNote: 'Sky × Journey',
    shaderMode: 0,
    bodyWidthScale: 1.0,
    defaultOpacity: 0.90,
    hasSilkFilaments: true,
    hasInkBrushLayer: false,
    hasVelocityArcs: false,
    shortDesc: '象牙亮脊与织物光丝 · 轻盈惯性流动 · 自然拉伸消散',
  },
  {
    id: 'spirit-ink',
    code: 'B',
    name: '灵动笔触',
    enName: 'Spirit Ink',
    referenceNote: 'Spirit Blossom × Splatoon 3',
    shaderMode: 1,
    bodyWidthScale: 1.08,
    defaultOpacity: 0.96,
    hasSilkFilaments: false,
    hasInkBrushLayer: true,
    hasVelocityArcs: false,
    shortDesc: '高纯度清晰流体边界 · 水彩边缘积色 · 弯道干刷飞白',
  },
  {
    id: 'velocity-bloom',
    code: 'C',
    name: '速度绽放',
    enName: 'Velocity Bloom',
    referenceNote: 'Mario Kart 8 × Strava',
    shaderMode: 2,
    bodyWidthScale: 0.92,
    defaultOpacity: 0.94,
    hasSilkFilaments: false,
    hasInkBrushLayer: false,
    hasVelocityArcs: true,
    shortDesc: '速度驱动拉伸收束 · 双轨滑流纹理 · 弯道外侧反馈弧',
  },
  {
    id: 'living-motion',
    code: 'D',
    name: '生命流迹',
    enName: 'Living Motion',
    referenceNote: 'ZenPop Original',
    shaderMode: 3,
    bodyWidthScale: 1.04,
    defaultOpacity: 0.95,
    hasSilkFilaments: true,
    hasInkBrushLayer: true,
    hasVelocityArcs: false,
    shortDesc: '高纯度主体丝带 · 克制积色与方向性飞白 · 五阶消散',
  },
];

export function getTrailV3Asset(id: TrailV3SchemeId | undefined): TrailAssetDefinition {
  return TRAIL_V3_ASSETS.find((a) => a.id === id) ?? TRAIL_V3_ASSETS[3];
}
