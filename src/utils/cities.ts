import type { LatLng, VisitedCityRecord } from '../types';
import { distanceMeters } from './coordTransform';

export interface ChinaCityDef {
  id: string;
  name: string;
  province: string;
  emoji: string;
  coord: LatLng;
}

export const CHINA_CITIES: ChinaCityDef[] = [
  { id: 'beijing', name: '北京', province: '北京', emoji: '🏯', coord: { lat: 39.9042, lng: 116.4074 } },
  { id: 'shanghai', name: '上海', province: '上海', emoji: '🌆', coord: { lat: 31.2304, lng: 121.4737 } },
  { id: 'guangzhou', name: '广州', province: '广东', emoji: '🗼', coord: { lat: 23.1291, lng: 113.2644 } },
  { id: 'shenzhen', name: '深圳', province: '广东', emoji: '🏙️', coord: { lat: 22.5431, lng: 114.0579 } },
  { id: 'hangzhou', name: '杭州', province: '浙江', emoji: '🌊', coord: { lat: 30.2741, lng: 120.1551 } },
  { id: 'chengdu', name: '成都', province: '四川', emoji: '🐼', coord: { lat: 30.5728, lng: 104.0668 } },
  { id: 'chongqing', name: '重庆', province: '重庆', emoji: '🌉', coord: { lat: 29.563, lng: 106.5516 } },
  { id: 'nanjing', name: '南京', province: '江苏', emoji: '🌸', coord: { lat: 32.0603, lng: 118.7969 } },
  { id: 'suzhou', name: '苏州', province: '江苏', emoji: '🏡', coord: { lat: 31.2989, lng: 120.5853 } },
  { id: 'wuhan', name: '武汉', province: '湖北', emoji: '🌸', coord: { lat: 30.5928, lng: 114.3055 } },
  { id: 'xian', name: '西安', province: '陕西', emoji: '🏛️', coord: { lat: 34.3416, lng: 108.9398 } },
  { id: 'changsha', name: '长沙', province: '湖南', emoji: '🌶️', coord: { lat: 28.2282, lng: 112.9388 } },
  { id: 'xiamen', name: '厦门', province: '福建', emoji: '🏝️', coord: { lat: 24.4798, lng: 118.0894 } },
  { id: 'fuzhou', name: '福州', province: '福建', emoji: '🌳', coord: { lat: 26.0745, lng: 119.2965 } },
  { id: 'quanzhou', name: '泉州', province: '福建', emoji: '⛩️', coord: { lat: 24.8741, lng: 118.6757 } },
  { id: 'qingdao', name: '青岛', province: '山东', emoji: '⛵', coord: { lat: 36.0671, lng: 120.3826 } },
  { id: 'jinan', name: '济南', province: '山东', emoji: '💧', coord: { lat: 36.6512, lng: 117.1201 } },
  { id: 'tianjin', name: '天津', province: '天津', emoji: '🎡', coord: { lat: 39.3434, lng: 117.3616 } },
  { id: 'dalian', name: '大连', province: '辽宁', emoji: '🌊', coord: { lat: 38.914, lng: 121.6147 } },
  { id: 'shenyang', name: '沈阳', province: '辽宁', emoji: '🏰', coord: { lat: 41.8057, lng: 123.4315 } },
  { id: 'harbin', name: '哈尔滨', province: '黑龙江', emoji: '❄️', coord: { lat: 45.8038, lng: 126.5349 } },
  { id: 'taiyuan', name: '太原', province: '山西', emoji: '🏯', coord: { lat: 37.8706, lng: 112.5489 } },
  { id: 'zhengzhou', name: '郑州', province: '河南', emoji: '🏙️', coord: { lat: 34.7466, lng: 113.6253 } },
  { id: 'hefei', name: '合肥', province: '安徽', emoji: '🌿', coord: { lat: 31.8206, lng: 117.2272 } },
  { id: 'ningbo', name: '宁波', province: '浙江', emoji: '⚓', coord: { lat: 29.8683, lng: 121.544 } },
  { id: 'wuxi', name: '无锡', province: '江苏', emoji: '🛶', coord: { lat: 31.4912, lng: 120.3119 } },
  { id: 'kunming', name: '昆明', province: '云南', emoji: '🌺', coord: { lat: 24.8801, lng: 102.8329 } },
  { id: 'dali', name: '大理', province: '云南', emoji: '⛰️', coord: { lat: 25.6065, lng: 100.2676 } },
  { id: 'lijiang', name: '丽江', province: '云南', emoji: '🏔️', coord: { lat: 26.855, lng: 100.2277 } },
  { id: 'sanya', name: '三亚', province: '海南', emoji: '🌴', coord: { lat: 18.2528, lng: 109.5119 } },
  { id: 'haikou', name: '海口', province: '海南', emoji: '🥥', coord: { lat: 20.044, lng: 110.1999 } },
  { id: 'zhuhai', name: '珠海', province: '广东', emoji: '🐚', coord: { lat: 22.271, lng: 113.5767 } },
  { id: 'dongguan', name: '东莞', province: '广东', emoji: '🏀', coord: { lat: 23.0207, lng: 113.7518 } },
  { id: 'hongkong', name: '香港', province: '香港', emoji: '🌃', coord: { lat: 22.3193, lng: 114.1694 } },
  { id: 'macau', name: '澳门', province: '澳门', emoji: '✨', coord: { lat: 22.1987, lng: 113.5439 } },
];

export function matchChineseCity(
  coord: LatLng,
  maxRadiusKm: number = 55,
): ChinaCityDef | null {
  let closest: ChinaCityDef | null = null;
  let closestDist = Infinity;
  const maxMeters = maxRadiusKm * 1000;

  for (const city of CHINA_CITIES) {
    const d = distanceMeters(coord, city.coord);
    if (d <= maxMeters && d < closestDist) {
      closestDist = d;
      closest = city;
    }
  }
  return closest;
}

export function mergeVisitedCity(
  records: VisitedCityRecord[],
  coord: LatLng,
  who: 'me' | 'partner',
  nowMs: number = Date.now(),
): { next: VisitedCityRecord[]; changed: boolean } {
  const matched = matchChineseCity(coord);
  if (!matched) return { next: records, changed: false };

  const idx = records.findIndex((r) => r.cityId === matched.id);
  if (idx === -1) {
    const created: VisitedCityRecord = {
      cityId: matched.id,
      cityName: matched.name,
      province: matched.province,
      emoji: matched.emoji,
      visitedByMe: who === 'me',
      visitedByPartner: who === 'partner',
      firstVisitedAtMs: nowMs,
    };
    return { next: [...records, created], changed: true };
  }

  const cur = records[idx];
  const nextMe = cur.visitedByMe || who === 'me';
  const nextPartner = cur.visitedByPartner || who === 'partner';
  if (nextMe === cur.visitedByMe && nextPartner === cur.visitedByPartner) {
    return { next: records, changed: false };
  }

  const next = records.slice();
  next[idx] = {
    ...cur,
    visitedByMe: nextMe,
    visitedByPartner: nextPartner,
  };
  return { next, changed: true };
}
