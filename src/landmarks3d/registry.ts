import type { ArchitecturalAsset, ArchLandmarkCategory, ArchLodTier } from './types';
import { PING_AN_ASSET } from './pingAnTower';
import { SHANGHAI_ASSETS } from './assets/shanghai';
import { SHENZHEN_BATCH_ASSETS } from './assets/shenzhen';
import { GUANGZHOU_ASSETS } from './assets/guangzhou';
import { BEIJING_ASSETS } from './assets/beijing';
import { CHINA_REGIONAL_ASSETS } from './assets/chinaRegional';

export interface CitySkylinePreset {
  id: string;
  label: string;
  city: string;
  coord: { lat: number; lng: number };
  zoom: number;
  pitch: number;
  bearing: number;
}

const PING_AN_ENRICHED: ArchitecturalAsset = {
  ...PING_AN_ASSET,
  category: 'supertall',
  miniatureScale: 1.0,
  architectNote: 'KPF 质量基准 · 8 根渐收不锈钢巨柱、7 道避难层百叶环、退台裙楼与尖顶幕墙冠',
};

export const ARCHITECTURAL_ASSETS: ArchitecturalAsset[] = [
  ...SHANGHAI_ASSETS,          // 5 (Batch 1: Shanghai)
  PING_AN_ENRICHED,            // 1 (Benchmark: Shenzhen Ping An FC)
  ...SHENZHEN_BATCH_ASSETS,    // 5 (Batch 2: Shenzhen + SUSTech)
  ...GUANGZHOU_ASSETS,         // 3 (Batch 3: Guangzhou)
  ...BEIJING_ASSETS,           // 5 (Batch 4: Beijing)
  ...CHINA_REGIONAL_ASSETS,    // 14 (Batch 5: HK/MO + 9 cities + 3 universities)
];

export const ARCHITECTURAL_LANDMARK_IDS = new Set<string>(
  ARCHITECTURAL_ASSETS.map((a) => a.landmarkId),
);

export const CITY_SKYLINE_PRESETS: CitySkylinePreset[] = [
  {
    id: 'shanghai-lujiazui',
    label: '上海陆家嘴全景',
    city: '上海',
    coord: { lat: 31.2374, lng: 121.4972 },
    zoom: 13.95,
    pitch: 58,
    bearing: -32,
  },
  {
    id: 'shenzhen-futian',
    label: '深圳福田天际线',
    city: '深圳',
    coord: { lat: 22.5396, lng: 114.0552 },
    zoom: 14.45,
    pitch: 54,
    bearing: -24,
  },
  {
    id: 'guangzhou-zhujiang',
    label: '广州珠江三塔',
    city: '广州',
    coord: { lat: 23.1160, lng: 113.3193 },
    zoom: 14.1,
    pitch: 56,
    bearing: -18,
  },
  {
    id: 'beijing-cbd',
    label: '北京 CBD（央视+中国尊）',
    city: '北京',
    coord: { lat: 39.9125, lng: 116.4592 },
    zoom: 14.55,
    pitch: 56,
    bearing: 28,
  },
];

export function getArchitecturalAsset(landmarkId: string): ArchitecturalAsset | undefined {
  return ARCHITECTURAL_ASSETS.find((a) => a.landmarkId === landmarkId);
}

export function getCategoryLabel(cat: ArchLandmarkCategory | undefined): string {
  switch (cat) {
    case 'supertall':
      return '摩天大楼';
    case 'tower':
      return '高塔/雕塑';
    case 'cultural':
      return '历史文化';
    case 'civic':
      return '公建地标';
    case 'university':
      return '高校建筑';
    default:
      return '城市地标';
  }
}

export interface AssetMeshStats {
  far: { verts: number; tris: number };
  mid: { verts: number; tris: number };
  near: { verts: number; tris: number };
}

const statsCache = new Map<string, AssetMeshStats>();

export function measureAssetMeshStats(asset: ArchitecturalAsset): AssetMeshStats {
  const cached = statsCache.get(asset.landmarkId);
  if (cached) return cached;
  const measure = (tier: ArchLodTier) => {
    const b = asset.buildLod(tier);
    return { verts: b.solid.vertexCount, tris: b.solid.triangleCount };
  };
  const stats: AssetMeshStats = {
    far: measure('far'),
    mid: measure('mid'),
    near: measure('near'),
  };
  statsCache.set(asset.landmarkId, stats);
  return stats;
}
