import type { LatLng } from '../types';

export type ArchStyleId =
  | 'miniaturism'
  | 'scandi-minimal'
  | 'architectural-impressionism';

export type ArchLightingId = 'auto' | 'dawn' | 'day' | 'dusk' | 'night';

export type ArchTimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';

export type ArchLodTier = 'far' | 'mid' | 'near';

/**
 * Architectural material codes packed into vertex attribute `a_matId`.
 * Each landmark preserves distinct material authenticity rather than sharing one flat tint.
 */
export const ARCH_MAT = {
  GLASS: 0,       // Recessed low-saturation blue-gray curtain wall glazing
  STEEL: 1,       // Satin brushed 316L silver-gray stainless steel (mega-columns, crown ribs)
  STONE: 2,       // Honed warm-gray architectural stone (lower tower base cladding)
  CONCRETE: 3,    // Ivory-white matte architectural concrete / limestone (podium terraces)
  LOUVER: 4,      // Recessed dark slate-gray mechanical / refuge belt truss bands
  SKYLIGHT: 5,    // Soft sunlit atrium skylight glazing
  PLINTH: 6,      // Ground architectural plaza plinth
  TERRACOTTA: 7,  // Muted heritage brick / vermilion architectural plaster
  GLAZED_GOLD: 8, // Muted imperial ochre / bronze roof tile
  COBALT_TILE: 9, // Muted mineral Prussian-cobalt glazed roof tile
  ROSE_PEARL: 10, // Muted dusty-rose anodized aluminum / ceramic sphere shell
} as const;

export type ArchMatId = (typeof ARCH_MAT)[keyof typeof ARCH_MAT];

export type ArchLandmarkCategory =
  | 'supertall'
  | 'tower'
  | 'cultural'
  | 'civic'
  | 'university';

/**
 * Interleaved vertex layout (11 floats per vertex):
 * [x, y, z, nx, ny, nz, u, v, matId, ao, facadePhase]
 */
export const ARCH_VERTEX_STRIDE_FLOATS = 11;

export interface ArchitecturalMeshData {
  vertices: Float32Array;
  indices: Uint16Array;
  vertexCount: number;
  triangleCount: number;
}

export interface ArchitecturalLodBundle {
  solid: ArchitecturalMeshData;
  /** Shadow quad vertices: [x, y, z, su, sv] (5 floats per vertex, triangle strip or indexed) */
  shadowVertices: Float32Array;
  shadowIndices: Uint16Array;
}

export interface ArchitecturalAsset {
  landmarkId: string;
  name: string;
  city: string;
  coord: LatLng;         // Canonical WGS-84 anchor
  bearingDeg: number;    // Real-world orientation rotation (clockwise from North)
  realHeightMeters: number;
  footprintRadiusMeters: number;
  category?: ArchLandmarkCategory;
  /** Gentle scale factor for shorter heritage/campus buildings (<150m) so they read well at city zoom */
  miniatureScale?: number;
  architectNote?: string;
  paletteTint?: Partial<
    Record<'glass' | 'steel' | 'stone' | 'terracotta' | 'rosePearl' | 'glazedGold' | 'cobaltTile', [number, number, number]>
  >;
  buildLod: (tier: ArchLodTier) => ArchitecturalLodBundle;
}

export interface ArchStyleMeta {
  id: ArchStyleId;
  code: string;
  name: string;
  enName: string;
  composition: string;
  shortDesc: string;
  swatch: string;
}

export const ARCH_STYLE_META: ArchStyleMeta[] = [
  {
    id: 'miniaturism',
    code: 'A',
    name: '纯建筑微缩',
    enName: 'Architectural Miniaturism',
    composition: '100% 建筑微缩',
    shortDesc: '博物馆级沙盘比例 · 真实材质对比 · 清晰幕墙分格',
    swatch: 'linear-gradient(135deg, #d7d2c8 0%, #98a9b8 52%, #b8bec4 100%)',
  },
  {
    id: 'scandi-minimal',
    code: 'B',
    name: '北欧极简',
    enName: 'Scandinavian Minimal',
    composition: '微缩 × 北欧极简',
    shortDesc: '象牙白与雾蓝灰 · 柔和漫射天光 · 静谧雕塑体量',
    swatch: 'linear-gradient(135deg, #ecebe6 0%, #c8d2d9 52%, #d5d8da 100%)',
  },
  {
    id: 'architectural-impressionism',
    code: 'C',
    name: '建筑印象主义',
    enName: 'Architectural Impressionism',
    composition: '50% 微缩 · 30% 北欧 · 20% 光影',
    shortDesc: '克制真实材质 · 暖阳受光与冷蓝紫阴影 · 四时天光氛围',
    swatch: 'linear-gradient(135deg, #ebe2d3 0%, #8ea4bc 50%, #6e7b98 100%)',
  },
];

export interface ArchLightingMeta {
  id: ArchLightingId;
  label: string;
  shortDesc: string;
}

export const ARCH_LIGHTING_META: ArchLightingMeta[] = [
  { id: 'auto', label: '自动', shortDesc: '随地图昼夜/真实时段切换' },
  { id: 'dawn', label: '清晨', shortDesc: '清透微暖 · 淡紫晨影' },
  { id: 'day', label: '白天', shortDesc: '明亮清晰 · 低饱和度' },
  { id: 'dusk', label: '黄昏', shortDesc: '暖金斜光 · 蓝紫阴影' },
  { id: 'night', label: '夜晚', shortDesc: '静谧夜光 · 克制暖窗' },
];

export function getArchStyleMeta(id: ArchStyleId | undefined): ArchStyleMeta {
  return (
    ARCH_STYLE_META.find((s) => s.id === id) ??
    ARCH_STYLE_META[2]
  );
}
