import type { CityPreset, Friend, LatLng } from '../types';
import { bearingDegrees, offsetCoord } from '../utils/coordTransform';

export const CITY_PRESETS: CityPreset[] = [
  {
    id: 'shanghai',
    name: '上海',
    center: { lat: 31.2304, lng: 121.4737 }, // 人民广场 WGS-84
    zoom: 14.5,
    referenceAreaKm2: 180,
  },
  {
    id: 'beijing',
    name: '北京',
    center: { lat: 39.9142, lng: 116.4039 }, // 王府井/故宫周边
    zoom: 14.2,
    referenceAreaKm2: 260,
  },
  {
    id: 'shenzhen',
    name: '深圳',
    center: { lat: 22.5431, lng: 114.0579 }, // 福田中心区
    zoom: 14.5,
    referenceAreaKm2: 150,
  },
  {
    id: 'guangzhou',
    name: '广州',
    center: { lat: 23.1291, lng: 113.3245 }, // 珠江新城
    zoom: 14.5,
    referenceAreaKm2: 180,
  },
  {
    id: 'hangzhou',
    name: '杭州',
    center: { lat: 30.2592, lng: 120.1653 }, // 西湖湖滨
    zoom: 14.5,
    referenceAreaKm2: 120,
  },
  {
    id: 'chengdu',
    name: '成都',
    center: { lat: 30.6574, lng: 104.0658 }, // 春熙路/太古里
    zoom: 14.5,
    referenceAreaKm2: 140,
  },
];

function makeLoop(center: LatLng, offsets: Array<[number, number]>): LatLng[] {
  return offsets.map(([east, north]) => offsetCoord(center, east, north));
}

export function createDemoFriends(center: LatLng, nowMs: number = Date.now()): Friend[] {
  const templates: Array<{
    id: string;
    name: string;
    emoji: string;
    colorFrom: string;
    colorTo: string;
    battery: number;
    isCharging: boolean;
    placeName: string;
    placeEmoji: string;
    stayMinutesAgo: number;
    isMoving: boolean;
    statusBubble: string;
    baseSpeedKmh: number;
    activityType: 'walk' | 'bike' | 'drive' | 'stay';
    path: Array<[number, number]>;
  }> = [
    {
      id: 'aze',
      name: '阿泽',
      emoji: '🦊',
      colorFrom: '#fb923c',
      colorTo: '#f43f5e',
      battery: 78,
      isCharging: false,
      placeName: '精品手冲咖啡',
      placeEmoji: '☕',
      stayMinutesAgo: 32,
      isMoving: false,
      statusBubble: '冰美式续命中',
      baseSpeedKmh: 0,
      activityType: 'stay',
      path: [
        [240, 180],
        [255, 195],
      ],
    },
    {
      id: 'tangtang',
      name: '糖糖',
      emoji: '🐱',
      colorFrom: '#f472b6',
      colorTo: '#a855f7',
      battery: 94,
      isCharging: true,
      placeName: '滨江步道',
      placeEmoji: '🏃',
      stayMinutesAgo: 5,
      isMoving: true,
      statusBubble: '骑车去买奶茶~',
      baseSpeedKmh: 16,
      activityType: 'bike',
      path: [
        [-420, 260],
        [-210, 420],
        [180, 460],
        [480, 260],
        [360, -40],
        [-120, -10],
      ],
    },
    {
      id: 'xiaochen',
      name: '小陈',
      emoji: '🐼',
      colorFrom: '#38bdf8',
      colorTo: '#6366f1',
      battery: 18,
      isCharging: false,
      placeName: '市中心商圈',
      placeEmoji: '🛍️',
      stayMinutesAgo: 88,
      isMoving: false,
      statusBubble: '救命电量只剩18%',
      baseSpeedKmh: 0,
      activityType: 'stay',
      path: [
        [-310, -290],
        [-300, -280],
      ],
    },
    {
      id: 'linlin',
      name: '林林',
      emoji: '🐰',
      colorFrom: '#34d399',
      colorTo: '#06b6d4',
      battery: 63,
      isCharging: false,
      placeName: '沿江大道',
      placeEmoji: '🚗',
      stayMinutesAgo: 3,
      isMoving: true,
      statusBubble: '在路上了马上到！',
      baseSpeedKmh: 38,
      activityType: 'drive',
      path: [
        [680, -340],
        [240, -560],
        [-340, -520],
        [-680, -120],
        [-540, 320],
        [20, 620],
        [620, 360],
      ],
    },
    {
      id: 'dayu',
      name: '大宇',
      emoji: '🐻',
      colorFrom: '#fbbf24',
      colorTo: '#10b981',
      battery: 52,
      isCharging: false,
      placeName: '口袋公园',
      placeEmoji: '🌿',
      stayMinutesAgo: 14,
      isMoving: true,
      statusBubble: '散步放空中',
      baseSpeedKmh: 5.2,
      activityType: 'walk',
      path: [
        [150, -160],
        [340, -210],
        [430, -80],
        [290, 60],
        [120, 10],
      ],
    },
  ];

  return templates.map((t) => {
    const waypoints = makeLoop(center, t.path);
    return {
      id: t.id,
      name: t.name,
      emoji: t.emoji,
      colorFrom: t.colorFrom,
      colorTo: t.colorTo,
      coord: waypoints[0],
      speedKmh: t.baseSpeedKmh,
      heading: 0,
      battery: t.battery,
      isCharging: t.isCharging,
      placeName: t.placeName,
      placeEmoji: t.placeEmoji,
      stayStartMs: nowMs - t.stayMinutesAgo * 60_000,
      isMoving: t.isMoving,
      statusBubble: t.statusBubble,
      statusBubbleExpiresAt: nowMs + 60 * 60_000,
      lastUpdatedMs: nowMs,
      waypoints,
      waypointIndex: 0,
      waypointProgress: 0,
      baseSpeedKmh: t.baseSpeedKmh,
      activityType: t.activityType,
      unreadCount: t.id === 'tangtang' ? 1 : 0,
    };
  });
}

/** Advance simulated friends smoothly by `dtSeconds`. */
export function tickDemoFriends(
  friends: Friend[],
  dtSeconds: number,
  nowMs: number = Date.now(),
): Friend[] {
  return friends.map((f) => {
    if (!f.isMoving || f.waypoints.length < 2) {
      return {
        ...f,
        lastUpdatedMs: nowMs,
      };
    }

    const from = f.waypoints[f.waypointIndex];
    const nextIndex = (f.waypointIndex + 1) % f.waypoints.length;
    const to = f.waypoints[nextIndex];

    const metersPerSec = Math.max(0.8, (f.baseSpeedKmh * 1000) / 3600);
    // Approximate segment length in meters
    const dLatM = (to.lat - from.lat) * 111320;
    const dLngM = (to.lng - from.lng) * 111320 * Math.cos((from.lat * Math.PI) / 180);
    const segLenM = Math.max(10, Math.hypot(dLatM, dLngM));

    // Slight multiplier so demo feels lively on desktop maps
    let progress = f.waypointProgress + (metersPerSec * dtSeconds * 1.45) / segLenM;
    let wpIndex = f.waypointIndex;

    if (progress >= 1) {
      progress -= 1;
      wpIndex = nextIndex;
    }

    const curFrom = f.waypoints[wpIndex];
    const curTo = f.waypoints[(wpIndex + 1) % f.waypoints.length];
    const coord: LatLng = {
      lat: curFrom.lat + (curTo.lat - curFrom.lat) * progress,
      lng: curFrom.lng + (curTo.lng - curFrom.lng) * progress,
    };
    const heading = bearingDegrees(curFrom, curTo);
    const jitter = (Math.sin(nowMs / 2500 + wpIndex) * 0.12 + 1) * f.baseSpeedKmh;

    return {
      ...f,
      coord,
      heading,
      speedKmh: Number(jitter.toFixed(1)),
      waypointIndex: wpIndex,
      waypointProgress: progress,
      lastUpdatedMs: nowMs,
    };
  });
}

const REPLY_LINES = [
  '收到！别再轰炸啦哈哈',
  '哇！马上回你一波',
  '你在干嘛呢？',
  '出来喝杯东西吧',
  '哈哈哈笑死我了',
  '我看到你啦！',
];

export function pickFriendReply(): string {
  return REPLY_LINES[Math.floor(Math.random() * REPLY_LINES.length)];
}

/** Generate a scenic square/circle loop around `center` for Fog-of-War auto-exploration. */
export function buildExploreLoop(center: LatLng): LatLng[] {
  const pts: LatLng[] = [];
  const radius = 360;
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const r = radius + (i % 2 === 0 ? 70 : -45);
    pts.push(offsetCoord(center, Math.cos(angle) * r, Math.sin(angle) * r));
  }
  return pts;
}
