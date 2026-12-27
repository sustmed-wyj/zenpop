import type { LatLng } from '../types';
import { distanceMeters } from './coordTransform';

export type LandmarkKind = 'landmark' | 'university';

export type LandmarkArtId =
  | 'oriental_pearl'
  | 'shanghai_tower'
  | 'swfc'
  | 'jinmao'
  | 'bund_clock'
  | 'canton_tower'
  | 'gz_ctf'
  | 'gz_ifc'
  | 'pingan_fc'
  | 'kk100'
  | 'shun_hing'
  | 'sz_civic'
  | 'spring_bamboo'
  | 'forbidden_city'
  | 'temple_heaven'
  | 'birds_nest'
  | 'cctv_hq'
  | 'china_zun'
  | 'leifeng_pagoda'
  | 'ifs_panda'
  | 'hongya_cave'
  | 'giant_goose_pagoda'
  | 'yellow_crane_tower'
  | 'gulangyu'
  | 'may_fourth_wind'
  | 'confucius_temple'
  | 'boc_tower'
  | 'st_pauls'
  | 'sanfang_qixiang'
  | 'uni_sxu'
  | 'uni_sustech'
  | 'uni_fjmu'
  | 'uni_jmu';

export interface MapLandmark {
  id: string;
  name: string;
  city: string;
  kind: LandmarkKind;
  artId: LandmarkArtId;
  coord: LatLng; // Canonical WGS-84
  tagline: string;
  accent: string;
}

export const MAP_LANDMARKS: MapLandmark[] = [
  // === 4 Requested Universities (OSM verified WGS-84) ===
  {
    id: 'uni-sxu',
    name: '山西大学',
    city: '太原',
    kind: 'university',
    artId: 'uni_sxu',
    coord: { lat: 37.80013, lng: 112.58167 },
    tagline: '百年学府 · 坞城路中西合璧钟楼红墙',
    accent: '#dc2626',
  },
  {
    id: 'uni-sustech',
    name: '南方科技大学',
    city: '深圳',
    kind: 'university',
    artId: 'uni_sustech',
    coord: { lat: 22.6036, lng: 113.99685 },
    tagline: '敢闯敢试 · 塘朗山下的现代白塔与书院群',
    accent: '#ea580c',
  },
  {
    id: 'uni-fjmu',
    name: '福建医科大学',
    city: '福州',
    kind: 'university',
    artId: 'uni_fjmu',
    coord: { lat: 26.07357, lng: 119.18228 },
    tagline: '医者仁心 · 旗山脚下的医学殿堂与白鸽绿荫',
    accent: '#0284c7',
  },
  {
    id: 'uni-jmu',
    name: '集美大学',
    city: '厦门',
    kind: 'university',
    artId: 'uni_jmu',
    coord: { lat: 24.58221, lng: 118.08955 },
    tagline: '嘉庚建筑 · 海边红砖燕尾脊与蓝天椰影',
    accent: '#e11d48',
  },

  // === 20 Iconic Chinese Landmarks (WGS-84) ===
  {
    id: 'lm-oriental-pearl',
    name: '东方明珠塔',
    city: '上海',
    kind: 'landmark',
    artId: 'oriental_pearl',
    coord: { lat: 31.24195, lng: 121.49526 },
    tagline: '魔都地标 · 粉紫双球夜空下最耀眼',
    accent: '#ec4899',
  },
  {
    id: 'lm-shanghai-tower',
    name: '上海中心大厦',
    city: '上海',
    kind: 'landmark',
    artId: 'shanghai_tower',
    coord: { lat: 31.23565, lng: 121.50125 },
    tagline: '中国第一高楼 · 螺旋流线直入云霄',
    accent: '#38bdf8',
  },
  {
    id: 'lm-bund-clock',
    name: '外滩海关钟楼',
    city: '上海',
    kind: 'landmark',
    artId: 'bund_clock',
    coord: { lat: 31.23864, lng: 121.48564 },
    tagline: '万国建筑博览 · 浪漫黄浦江晚风',
    accent: '#f59e0b',
  },
  {
    id: 'lm-canton-tower',
    name: '广州塔',
    city: '广州',
    kind: 'landmark',
    artId: 'canton_tower',
    coord: { lat: 23.10901, lng: 113.31915 },
    tagline: '小蛮腰 · 珠江畔的七彩霓虹塔身',
    accent: '#a855f7',
  },
  {
    id: 'lm-pingan-fc',
    name: '平安金融中心',
    city: '深圳',
    kind: 'landmark',
    artId: 'pingan_fc',
    coord: { lat: 22.53641, lng: 114.05047 },
    tagline: '福田天际线 · 深圳云端观景台',
    accent: '#0ea5e9',
  },
  {
    id: 'lm-spring-bamboo',
    name: '华润大厦春笋',
    city: '深圳',
    kind: 'landmark',
    artId: 'spring_bamboo',
    coord: { lat: 22.51779, lng: 113.94161 },
    tagline: '深圳湾畔 · 破土而出的流线型钢构',
    accent: '#14b8a6',
  },
  {
    id: 'lm-forbidden-city',
    name: '故宫太和殿',
    city: '北京',
    kind: 'landmark',
    artId: 'forbidden_city',
    coord: { lat: 39.91594, lng: 116.39081 },
    tagline: '紫禁之巅 · 红墙黄瓦六百年风华',
    accent: '#dc2626',
  },
  {
    id: 'lm-temple-heaven',
    name: '天坛祈年殿',
    city: '北京',
    kind: 'landmark',
    artId: 'temple_heaven',
    coord: { lat: 39.88225, lng: 116.40662 },
    tagline: '蓝瓦金顶 · 三重檐圆形皇家祭殿',
    accent: '#2563eb',
  },
  {
    id: 'lm-birds-nest',
    name: '国家体育场鸟巢',
    city: '北京',
    kind: 'landmark',
    artId: 'birds_nest',
    coord: { lat: 39.9914, lng: 116.39029 },
    tagline: '奥林匹克公园 · 交织钢架的璀璨灯火',
    accent: '#f43f5e',
  },
  {
    id: 'lm-leifeng-pagoda',
    name: '西湖雷峰塔',
    city: '杭州',
    kind: 'landmark',
    artId: 'leifeng_pagoda',
    coord: { lat: 30.23388, lng: 120.14501 },
    tagline: '雷峰夕照 · 守望西湖湖光山色',
    accent: '#d97706',
  },
  {
    id: 'lm-ifs-panda',
    name: 'IFS 爬墙熊猫',
    city: '成都',
    kind: 'landmark',
    artId: 'ifs_panda',
    coord: { lat: 30.65644, lng: 104.07916 },
    tagline: '春熙路顶流 · 最萌熊猫屁股打卡点',
    accent: '#10b981',
  },
  {
    id: 'lm-hongya-cave',
    name: '洪崖洞',
    city: '重庆',
    kind: 'landmark',
    artId: 'hongya_cave',
    coord: { lat: 29.56476, lng: 106.57488 },
    tagline: '千与千寻现实版 · 嘉陵江畔层叠灯火',
    accent: '#f97316',
  },
  {
    id: 'lm-giant-goose',
    name: '大雁塔',
    city: '西安',
    kind: 'landmark',
    artId: 'giant_goose_pagoda',
    coord: { lat: 34.2198, lng: 108.95943 },
    tagline: '大唐不夜城 · 千年佛塔古韵悠长',
    accent: '#b45309',
  },
  {
    id: 'lm-yellow-crane',
    name: '黄鹤楼',
    city: '武汉',
    kind: 'landmark',
    artId: 'yellow_crane_tower',
    coord: { lat: 30.54708, lng: 114.29705 },
    tagline: '天下江山第一楼 · 飞檐金瓦俯瞰长江',
    accent: '#eab308',
  },
  {
    id: 'lm-gulangyu',
    name: '鼓浪屿日光岩',
    city: '厦门',
    kind: 'landmark',
    artId: 'gulangyu',
    coord: { lat: 24.44461, lng: 118.06225 },
    tagline: '琴岛制高点 · 海风橙瓦与落日余晖',
    accent: '#f43f5e',
  },
  {
    id: 'lm-may-fourth',
    name: '五月的风',
    city: '青岛',
    kind: 'landmark',
    artId: 'may_fourth_wind',
    coord: { lat: 36.06442, lng: 120.37544 },
    tagline: '五四广场 · 海天之间的炙热赤红旋风',
    accent: '#ef4444',
  },
  {
    id: 'lm-confucius',
    name: '夫子庙秦淮河',
    city: '南京',
    kind: 'landmark',
    artId: 'confucius_temple',
    coord: { lat: 32.02251, lng: 118.78378 },
    tagline: '夜泊秦淮 · 画舫灯影里的金陵烟火',
    accent: '#f59e0b',
  },
  {
    id: 'lm-boc-tower',
    name: '中银大厦',
    city: '香港',
    kind: 'landmark',
    artId: 'boc_tower',
    coord: { lat: 22.27924, lng: 114.16158 },
    tagline: '维港璀璨 · 几何棱镜切面经典摩天楼',
    accent: '#38bdf8',
  },
  {
    id: 'lm-st-pauls',
    name: '大三巴牌坊',
    city: '澳门',
    kind: 'landmark',
    artId: 'st_pauls',
    coord: { lat: 22.19746, lng: 113.54086 },
    tagline: '世遗石壁 · 葡式风情与葡挞香气',
    accent: '#fbbf24',
  },
  {
    id: 'lm-sanfang',
    name: '三坊七巷',
    city: '福州',
    kind: 'landmark',
    artId: 'sanfang_qixiang',
    coord: { lat: 26.08122, lng: 119.29281 },
    tagline: '明清古厝 · 白墙黛瓦爱心树下的慢时光',
    accent: '#06b6d4',
  },

  // === 9 Additional Iconic Skyline Landmarks (Batches 1–4, canonical WGS-84 verified) ===
  {
    id: 'lm-swfc',
    name: '上海环球金融中心',
    city: '上海',
    kind: 'landmark',
    artId: 'swfc',
    // Source: Wikidata Q80852 (WGS-84; fixes ~525m GCJ-as-WGS error)
    coord: { lat: 31.23667, lng: 121.50278 },
    tagline: '陆家嘴三件套 · 492m 标志性梯形天门',
    accent: '#3b82f6',
  },
  {
    id: 'lm-jinmao',
    name: '金茂大厦',
    city: '上海',
    kind: 'landmark',
    artId: 'jinmao',
    // Source: OSM way/376075961 (WGS-84; fixes ~467m GCJ-as-WGS error)
    coord: { lat: 31.23725, lng: 121.50142 },
    tagline: '420.5m 现代宝塔 · 八层收分钢铝韵律',
    accent: '#64748b',
  },
  {
    id: 'lm-kk100',
    name: '京基100',
    city: '深圳',
    kind: 'landmark',
    artId: 'kk100',
    // Source: Wikidata Q1470046 (WGS-84; fixes ~208m offset)
    coord: { lat: 22.54583, lng: 114.10156 },
    tagline: '罗湖天际线 · 441.8m 流线喷泉穹顶',
    accent: '#0ea5e9',
  },
  {
    id: 'lm-shun-hing',
    name: '地王大厦',
    city: '深圳',
    kind: 'landmark',
    artId: 'shun_hing',
    // Source: Wikipedia / Wikidata Shun Hing Square (WGS-84; fixes ~302m offset)
    coord: { lat: 22.54528, lng: 114.10583 },
    tagline: '384m 经典双塔尖 · 深圳速度历史符号',
    accent: '#38bdf8',
  },
  {
    id: 'lm-sz-civic',
    name: '深圳市民中心',
    city: '深圳',
    kind: 'landmark',
    artId: 'sz_civic',
    // Source: Wikidata Q11059491 (WGS-84; fixes ~630m GCJ-as-WGS error)
    coord: { lat: 22.54613, lng: 114.05449 },
    tagline: '大鹏展翅 · 486m 跨度金色曲面巨顶',
    accent: '#d97706',
  },
  {
    id: 'lm-gz-ctf',
    name: '广州周大福金融中心',
    city: '广州',
    kind: 'landmark',
    artId: 'gz_ctf',
    // Source: Wikidata Q168575 (WGS-84; fixes ~784m offset)
    coord: { lat: 23.12028, lng: 113.32056 },
    tagline: '广州东塔 · 530m 四段退台陶土立面',
    accent: '#b45309',
  },
  {
    id: 'lm-gz-ifc',
    name: '广州国际金融中心',
    city: '广州',
    kind: 'landmark',
    artId: 'gz_ifc',
    // Source: Wikidata Q1043438 (WGS-84; fixes ~621m GCJ-as-WGS error)
    coord: { lat: 23.12035, lng: 113.31808 },
    tagline: '广州西塔 · 438.6m 水晶三角斜交网格',
    accent: '#60a5fa',
  },
  {
    id: 'lm-cctv-hq',
    name: '中央电视台总部',
    city: '北京',
    kind: 'landmark',
    artId: 'cctv_hq',
    // Source: Wikidata Q241530 (WGS-84; fixes ~538m GCJ-as-WGS error)
    coord: { lat: 39.91347, lng: 116.45805 },
    tagline: '北京 CBD · 234m 三维倾斜悬挑闭环',
    accent: '#64748b',
  },
  {
    id: 'lm-china-zun',
    name: '中国尊',
    city: '北京',
    kind: 'landmark',
    artId: 'china_zun',
    // Source: Wikidata Q15110935 (WGS-84; fixes ~523m GCJ-as-WGS error)
    coord: { lat: 39.91139, lng: 116.46028 },
    tagline: '528m 北京之巅 · 礼器「尊」收腰外敞',
    accent: '#0284c7',
  },
];

export const FEATURED_LANDMARK_IDS = [
  'uni-sxu',
  'uni-sustech',
  'uni-fjmu',
  'uni-jmu',
  'lm-oriental-pearl',
  'lm-canton-tower',
];

export function getFeaturedLandmarks(): MapLandmark[] {
  return FEATURED_LANDMARK_IDS.map((id) => MAP_LANDMARKS.find((l) => l.id === id)).filter(
    (l): l is MapLandmark => Boolean(l),
  );
}

/** Finds all landmarks within `radiusMeters` of `coord` (used for 300m auto check-in). */
export function findNearbyLandmarks(
  coord: LatLng,
  radiusMeters: number = 300,
): MapLandmark[] {
  return MAP_LANDMARKS.filter((lm) => distanceMeters(coord, lm.coord) <= radiusMeters);
}

/**
 * Pure inline architectural SVG illustrations (viewBox 0 0 64 64) with crisp white outlines
 * so every landmark pops cleanly on both bright daytime maps and neon dark night maps.
 */
export function renderLandmarkSvg(artId: LandmarkArtId): string {
  const wrap = (inner: string) =>
    `<svg viewBox="0 0 64 64" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" fill="none">${inner}</svg>`;

  switch (artId) {
    case 'oriental_pearl':
      return wrap(`
        <path d="M22 58 L28 40 M42 58 L36 40 M32 58 L32 8" stroke="#f8fafc" stroke-width="5" stroke-linecap="round"/>
        <path d="M22 58 L28 40 M42 58 L36 40 M32 58 L32 10" stroke="#e2e8f0" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="32" cy="40" r="9.5" fill="#ec4899" stroke="#ffffff" stroke-width="2.2"/>
        <circle cx="29" cy="37" r="2.2" fill="#fbcfe8"/>
        <circle cx="32" cy="24" r="6.8" fill="#a855f7" stroke="#ffffff" stroke-width="2.2"/>
        <circle cx="30" cy="22" r="1.6" fill="#f3e8ff"/>
        <circle cx="32" cy="14" r="3" fill="#f472b6" stroke="#ffffff" stroke-width="1.6"/>
        <rect x="20" y="55" width="24" height="5" rx="2.5" fill="#0f172a" stroke="#ffffff" stroke-width="1.4"/>
      `);
    case 'canton_tower':
      return wrap(`
        <path d="M22 58 Q32 34 26 12 L38 12 Q32 34 42 58 Z" fill="#a855f7" fill-opacity="0.9" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M24 52 Q32 45 40 52 M26 42 Q32 36 38 42 M28 30 Q32 25 36 30 M27 19 Q32 16 37 19" stroke="#fde68a" stroke-width="1.7"/>
        <line x1="32" y1="12" x2="32" y2="4" stroke="#f472b6" stroke-width="3" stroke-linecap="round"/>
        <circle cx="32" cy="5" r="2.2" fill="#ffffff"/>
        <rect x="19" y="55" width="26" height="5" rx="2.5" fill="#312e81" stroke="#ffffff" stroke-width="1.4"/>
      `);
    case 'shanghai_tower':
      return wrap(`
        <path d="M24 58 C22 40 28 24 31 8 L39 10 C42 26 41 42 40 58 Z" fill="#0ea5e9" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M26 56 C27 38 32 24 35 10" stroke="#bae6fd" stroke-width="2" stroke-linecap="round"/>
        <path d="M24 44 H40 M26 32 H39 M29 20 H38" stroke="#e0f2fe" stroke-width="1.4" stroke-opacity="0.8"/>
        <rect x="20" y="55" width="24" height="5" rx="2.5" fill="#0f172a" stroke="#ffffff" stroke-width="1.4"/>
      `);
    case 'bund_clock':
      return wrap(`
        <rect x="14" y="34" width="36" height="24" rx="2" fill="#d97706" stroke="#ffffff" stroke-width="2"/>
        <rect x="23" y="16" width="18" height="20" fill="#f59e0b" stroke="#ffffff" stroke-width="2"/>
        <polygon points="21,16 32,6 43,16" fill="#0f172a" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="32" cy="25" r="5" fill="#fef3c7" stroke="#78350f" stroke-width="1.5"/>
        <path d="M32 25 V22 M32 25 L34.5 26" stroke="#78350f" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M20 42 H26 M38 42 H44 M20 49 H26 M38 49 H44" stroke="#fef3c7" stroke-width="2"/>
      `);
    case 'pingan_fc':
      return wrap(`
        <polygon points="24,58 26,18 32,5 38,18 40,58" fill="#0284c7" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
        <line x1="32" y1="7" x2="32" y2="57" stroke="#e0f2fe" stroke-width="2"/>
        <path d="M26 26 H38 M25 36 H39 M25 46 H39" stroke="#bae6fd" stroke-width="1.5"/>
        <rect x="20" y="55" width="24" height="5" rx="2.5" fill="#0f172a" stroke="#ffffff" stroke-width="1.4"/>
      `);
    case 'spring_bamboo':
      return wrap(`
        <path d="M22 58 Q22 22 32 8 Q42 22 42 58 Z" fill="#14b8a6" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M25 48 Q32 42 39 48 M25 36 Q32 30 39 36 M27 24 Q32 19 37 24" stroke="#ccfbf1" stroke-width="1.6"/>
        <rect x="19" y="55" width="26" height="5" rx="2.5" fill="#0f172a" stroke="#ffffff" stroke-width="1.4"/>
      `);
    case 'forbidden_city':
      return wrap(`
        <rect x="12" y="39" width="40" height="19" rx="1.5" fill="#dc2626" stroke="#ffffff" stroke-width="2"/>
        <polygon points="8,39 18,28 46,28 56,39" fill="#f59e0b" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
        <rect x="20" y="21" width="24" height="8" fill="#b91c1c" stroke="#ffffff" stroke-width="1.8"/>
        <polygon points="15,21 26,11 38,11 49,21" fill="#fbbf24" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
        <rect x="27" y="45" width="10" height="13" rx="3" fill="#450a0a"/>
      `);
    case 'temple_heaven':
      return wrap(`
        <rect x="14" y="48" width="36" height="10" rx="2" fill="#e2e8f0" stroke="#ffffff" stroke-width="1.8"/>
        <path d="M18 48 V40 H46 V48" fill="#dc2626" stroke="#ffffff" stroke-width="1.8"/>
        <polygon points="12,40 32,29 52,40" fill="#2563eb" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
        <polygon points="16,30 32,20 48,30" fill="#1d4ed8" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
        <polygon points="21,21 32,10 43,21" fill="#3b82f6" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="32" cy="9" r="3" fill="#fbbf24" stroke="#ffffff" stroke-width="1.2"/>
      `);
    case 'birds_nest':
      return wrap(`
        <path d="M8 46 Q32 14 56 46 Q54 55 32 56 Q10 55 8 46 Z" fill="#f43f5e" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
        <ellipse cx="32" cy="36" rx="14" ry="6" fill="#0f172a" stroke="#fde68a" stroke-width="1.6"/>
        <path d="M14 48 L24 31 M22 52 L32 30 M32 54 L42 32 M42 52 L50 38 M16 38 L44 50" stroke="#fef2f2" stroke-width="1.7" stroke-linecap="round"/>
      `);
    case 'leifeng_pagoda':
      return wrap(`
        <rect x="20" y="47" width="24" height="11" rx="1.5" fill="#92400e" stroke="#ffffff" stroke-width="1.8"/>
        <polygon points="14,47 32,40 50,47" fill="#d97706" stroke="#ffffff" stroke-width="1.8"/>
        <rect x="23" y="34" width="18" height="8" fill="#b45309" stroke="#ffffff" stroke-width="1.5"/>
        <polygon points="17,34 32,27 47,34" fill="#f59e0b" stroke="#ffffff" stroke-width="1.8"/>
        <rect x="25" y="21" width="14" height="7" fill="#b45309" stroke="#ffffff" stroke-width="1.5"/>
        <polygon points="20,21 32,10 44,21" fill="#fbbf24" stroke="#ffffff" stroke-width="1.8"/>
        <line x1="32" y1="10" x2="32" y2="5" stroke="#fde68a" stroke-width="2.2" stroke-linecap="round"/>
      `);
    case 'ifs_panda':
      return wrap(`
        <rect x="14" y="16" width="36" height="42" rx="4" fill="#e2e8f0" stroke="#ffffff" stroke-width="2"/>
        <rect x="18" y="24" width="28" height="30" rx="2" fill="#0f172a"/>
        <circle cx="24" cy="18" r="5" fill="#0f172a" stroke="#ffffff" stroke-width="1.8"/>
        <circle cx="40" cy="18" r="5" fill="#0f172a" stroke="#ffffff" stroke-width="1.8"/>
        <circle cx="32" cy="28" r="10" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>
        <ellipse cx="28" cy="27" rx="2.6" ry="3.2" fill="#0f172a"/>
        <ellipse cx="36" cy="27" rx="2.6" ry="3.2" fill="#0f172a"/>
        <circle cx="32" cy="31.5" r="2" fill="#0f172a"/>
        <path d="M22 44 Q32 38 42 44 V50 H22 Z" fill="#10b981"/>
      `);
    case 'hongya_cave':
      return wrap(`
        <rect x="12" y="42" width="40" height="16" fill="#c2410c" stroke="#ffffff" stroke-width="1.8"/>
        <polygon points="9,42 32,33 55,42" fill="#f97316" stroke="#ffffff" stroke-width="1.8"/>
        <rect x="16" y="27" width="32" height="10" fill="#ea580c" stroke="#ffffff" stroke-width="1.8"/>
        <polygon points="12,27 32,18 52,27" fill="#fb923c" stroke="#ffffff" stroke-width="1.8"/>
        <rect x="21" y="13" width="22" height="8" fill="#9a3412" stroke="#ffffff" stroke-width="1.6"/>
        <polygon points="18,13 32,5 46,13" fill="#fbbf24" stroke="#ffffff" stroke-width="1.8"/>
        <path d="M18 48 H23 M29 48 H35 M41 48 H46 M22 32 H27 M37 32 H42" stroke="#fef08a" stroke-width="2.5"/>
      `);
    case 'giant_goose_pagoda':
      return wrap(`
        <rect x="18" y="44" width="28" height="14" fill="#b45309" stroke="#ffffff" stroke-width="1.8"/>
        <rect x="21" y="32" width="22" height="13" fill="#d97706" stroke="#ffffff" stroke-width="1.8"/>
        <rect x="24" y="21" width="16" height="12" fill="#b45309" stroke="#ffffff" stroke-width="1.8"/>
        <rect x="26" y="12" width="12" height="10" fill="#d97706" stroke="#ffffff" stroke-width="1.8"/>
        <polygon points="22,12 32,5 42,12" fill="#fbbf24" stroke="#ffffff" stroke-width="1.8"/>
        <rect x="29" y="48" width="6" height="10" rx="2" fill="#451a03"/>
      `);
    case 'yellow_crane_tower':
      return wrap(`
        <rect x="16" y="45" width="32" height="13" fill="#dc2626" stroke="#ffffff" stroke-width="1.8"/>
        <path d="M8 45 Q32 34 56 45 Z" fill="#eab308" stroke="#ffffff" stroke-width="1.8"/>
        <rect x="21" y="31" width="22" height="9" fill="#b91c1c" stroke="#ffffff" stroke-width="1.6"/>
        <path d="M12 31 Q32 21 52 31 Z" fill="#facc15" stroke="#ffffff" stroke-width="1.8"/>
        <path d="M18 20 Q32 9 46 20 Z" fill="#fde047" stroke="#ffffff" stroke-width="1.8"/>
        <line x1="32" y1="10" x2="32" y2="4" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
      `);
    case 'gulangyu':
      return wrap(`
        <path d="M10 56 Q16 32 32 26 Q48 30 54 56 Z" fill="#64748b" stroke="#ffffff" stroke-width="2"/>
        <path d="M12 56 Q32 46 52 56 Z" fill="#0ea5e9"/>
        <rect x="24" y="16" width="16" height="12" rx="1.5" fill="#fb7185" stroke="#ffffff" stroke-width="1.8"/>
        <polygon points="22,16 32,9 42,16" fill="#e11d48" stroke="#ffffff" stroke-width="1.8"/>
        <circle cx="48" cy="14" r="6" fill="#fde047" stroke="#ffffff" stroke-width="1.6"/>
      `);
    case 'may_fourth_wind':
      return wrap(`
        <rect x="16" y="52" width="32" height="6" rx="2" fill="#0f172a" stroke="#ffffff" stroke-width="1.6"/>
        <path d="M20 52 C14 40 24 30 34 26 C44 22 48 12 32 8 C22 10 18 18 28 20 C40 22 46 34 42 52 Z" fill="#ef4444" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M26 42 C24 35 30 31 36 29" stroke="#fecaca" stroke-width="2" stroke-linecap="round"/>
      `);
    case 'confucius_temple':
      return wrap(`
        <rect x="14" y="34" width="36" height="18" fill="#dc2626" stroke="#ffffff" stroke-width="1.8"/>
        <polygon points="8,34 20,20 44,20 56,34" fill="#f59e0b" stroke="#ffffff" stroke-width="2"/>
        <path d="M10 54 Q32 48 54 54 V58 H10 Z" fill="#0284c7" stroke="#ffffff" stroke-width="1.4"/>
        <circle cx="22" cy="40" r="3" fill="#fde047"/>
        <circle cx="42" cy="40" r="3" fill="#fde047"/>
        <rect x="27" y="40" width="10" height="12" rx="2" fill="#7f1d1d"/>
      `);
    case 'boc_tower':
      return wrap(`
        <polygon points="20,58 20,20 32,8 44,20 44,58" fill="#0284c7" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
        <line x1="20" y1="20" x2="44" y2="44" stroke="#e0f2fe" stroke-width="2.2"/>
        <line x1="44" y1="20" x2="20" y2="44" stroke="#e0f2fe" stroke-width="2.2"/>
        <line x1="32" y1="8" x2="32" y2="58" stroke="#bae6fd" stroke-width="2"/>
      `);
    case 'st_pauls':
      return wrap(`
        <path d="M14 58 V24 L32 8 L50 24 V58 Z" fill="#fef3c7" stroke="#78350f" stroke-width="2.2" stroke-linejoin="round"/>
        <rect x="27" y="42" width="10" height="16" rx="4" fill="#78350f"/>
        <rect x="19" y="44" width="5" height="10" rx="2" fill="#92400e"/>
        <rect x="40" y="44" width="5" height="10" rx="2" fill="#92400e"/>
        <path d="M18 32 H46 M22 21 H42" stroke="#b45309" stroke-width="2.2"/>
        <circle cx="32" cy="16" r="2.6" fill="#f59e0b"/>
      `);
    case 'sanfang_qixiang':
      return wrap(`
        <path d="M10 56 V28 L20 20 L32 28 L44 20 L54 28 V56 Z" fill="#f8fafc" stroke="#0f172a" stroke-width="2" stroke-linejoin="round"/>
        <path d="M8 29 L20 18 L32 27 L44 18 L56 29" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
        <rect x="26" y="40" width="12" height="16" rx="3" fill="#06b6d4" stroke="#0f172a" stroke-width="1.6"/>
        <circle cx="32" cy="34" r="3" fill="#f43f5e"/>
      `);

    // === 4 Universities: bespoke campus architectural emblems ===
    case 'uni_sxu':
      // 山西大学：红墙中西合璧钟楼 + 绿色校徽拱顶
      return wrap(`
        <rect x="10" y="34" width="44" height="24" rx="2" fill="#b91c1c" stroke="#ffffff" stroke-width="2"/>
        <rect x="22" y="16" width="20" height="22" fill="#dc2626" stroke="#ffffff" stroke-width="2"/>
        <polygon points="18,16 32,6 46,16" fill="#0f766e" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="32" cy="25" r="4.8" fill="#fef3c7" stroke="#7f1d1d" stroke-width="1.5"/>
        <path d="M32 25 V22 M32 25 L34.5 26" stroke="#7f1d1d" stroke-width="1.4" stroke-linecap="round"/>
        <rect x="27" y="44" width="10" height="14" rx="4" fill="#fef3c7"/>
        <rect x="14" y="42" width="5" height="8" rx="1" fill="#fde68a"/>
        <rect x="45" y="42" width="5" height="8" rx="1" fill="#fde68a"/>
      `);
    case 'uni_sustech':
      // 南方科技大学：橙白现代书院楼 + 生态绿山背景
      return wrap(`
        <path d="M6 56 Q20 34 32 42 Q44 30 58 56 Z" fill="#10b981" stroke="#ffffff" stroke-width="1.8"/>
        <rect x="16" y="24" width="18" height="32" rx="3" fill="#f8fafc" stroke="#ffffff" stroke-width="2"/>
        <rect x="30" y="14" width="18" height="42" rx="3" fill="#ea580c" stroke="#ffffff" stroke-width="2"/>
        <path d="M20 32 H30 M20 40 H30 M34 24 H44 M34 34 H44 M34 44 H44" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/>
        <polygon points="30,14 48,14 39,6" fill="#fb923c" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/>
      `);
    case 'uni_fjmu':
      // 福建医科大学：科技蓝白主楼 + 仁心十字徽章
      return wrap(`
        <rect x="12" y="30" width="40" height="28" rx="3" fill="#f8fafc" stroke="#0284c7" stroke-width="2.2"/>
        <rect x="20" y="14" width="24" height="18" rx="3" fill="#0284c7" stroke="#ffffff" stroke-width="2"/>
        <path d="M32 18 V28 M27 23 H37" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round"/>
        <rect x="18" y="36" width="6" height="6" rx="1" fill="#38bdf8"/>
        <rect x="40" y="36" width="6" height="6" rx="1" fill="#38bdf8"/>
        <rect x="27" y="42" width="10" height="16" rx="3" fill="#0369a1"/>
      `);
    case 'swfc':
      return wrap(`
        <path d="M22 58 L25 10 H39 L42 58 Z" fill="#2563eb" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
        <polygon points="28,16 36,16 35,26 29,26" fill="#0f172a" stroke="#e0f2fe" stroke-width="1.5"/>
        <rect x="20" y="55" width="24" height="5" rx="2.5" fill="#0f172a" stroke="#ffffff" stroke-width="1.4"/>
      `);
    case 'jinmao':
      return wrap(`
        <rect x="20" y="42" width="24" height="16" fill="#64748b" stroke="#ffffff" stroke-width="1.6"/>
        <rect x="22" y="30" width="20" height="12" fill="#94a3b8" stroke="#ffffff" stroke-width="1.6"/>
        <rect x="25" y="19" width="14" height="11" fill="#64748b" stroke="#ffffff" stroke-width="1.6"/>
        <rect x="28" y="11" width="8" height="8" fill="#cbd5e1" stroke="#ffffff" stroke-width="1.5"/>
        <line x1="32" y1="11" x2="32" y2="4" stroke="#f8fafc" stroke-width="2.4" stroke-linecap="round"/>
      `);
    case 'kk100':
      return wrap(`
        <path d="M22 58 Q22 14 32 8 Q42 14 42 58 Z" fill="#0284c7" stroke="#ffffff" stroke-width="2"/>
        <path d="M26 56 V16 M32 56 V10 M38 56 V16" stroke="#bae6fd" stroke-width="1.4"/>
      `);
    case 'shun_hing':
      return wrap(`
        <rect x="20" y="24" width="24" height="34" fill="#38bdf8" stroke="#ffffff" stroke-width="1.8"/>
        <line x1="27" y1="24" x2="27" y2="8" stroke="#f8fafc" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="37" y1="24" x2="37" y2="8" stroke="#f8fafc" stroke-width="2.4" stroke-linecap="round"/>
      `);
    case 'sz_civic':
      return wrap(`
        <path d="M6 34 Q32 20 58 34 L54 41 Q32 30 10 41 Z" fill="#d97706" stroke="#ffffff" stroke-width="2"/>
        <rect x="16" y="40" width="12" height="14" fill="#dc2626" stroke="#ffffff" stroke-width="1.4"/>
        <rect x="36" y="40" width="12" height="14" fill="#2563eb" stroke="#ffffff" stroke-width="1.4"/>
        <circle cx="32" cy="46" r="6" fill="#e2e8f0" stroke="#ffffff" stroke-width="1.4"/>
      `);
    case 'gz_ctf':
      return wrap(`
        <path d="M22 58 V10 H31 V18 H36 V26 H41 V34 H44 V58 Z" fill="#b45309" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M27 14 V56 M33 22 V56 M39 30 V56" stroke="#fef3c7" stroke-width="1.2"/>
      `);
    case 'gz_ifc':
      return wrap(`
        <path d="M22 58 Q21 26 28 10 H36 Q43 26 42 58 Z" fill="#60a5fa" stroke="#ffffff" stroke-width="2"/>
        <path d="M24 44 L40 28 M24 28 L40 44" stroke="#e0f2fe" stroke-width="1.4"/>
      `);
    case 'cctv_hq':
      return wrap(`
        <polygon points="14,56 22,12 46,12 52,56 42,56 38,24 28,24 24,56" fill="#475569" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
      `);
    case 'china_zun':
      return wrap(`
        <path d="M19 58 Q25 34 22 10 H42 Q39 34 45 58 Z" fill="#0284c7" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
        <path d="M25 18 H39 M26 36 H38 M23 50 H41" stroke="#bae6fd" stroke-width="1.4"/>
      `);
    case 'uni_jmu':
      // 集美大学：闽南红砖嘉庚式燕尾脊 + 蔚蓝海浪
      return wrap(`
        <rect x="12" y="30" width="40" height="24" rx="2" fill="#e11d48" stroke="#ffffff" stroke-width="2"/>
        <path d="M6 30 Q18 22 32 12 Q46 22 58 30 Z" fill="#f97316" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
        <path d="M6 30 L2 23 M58 30 L62 23" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round"/>
        <rect x="26" y="38" width="12" height="16" rx="3" fill="#fef3c7"/>
        <rect x="16" y="36" width="6" height="7" rx="1" fill="#ffe4e6"/>
        <rect x="42" y="36" width="6" height="7" rx="1" fill="#ffe4e6"/>
        <path d="M8 56 Q20 52 32 56 Q44 60 56 56" stroke="#38bdf8" stroke-width="3.4" stroke-linecap="round"/>
      `);
  }
}
