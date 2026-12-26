import type { GeoTrailPoint } from './types';

export type TrailScenarioId =
  | 'walk'
  | 'cycle'
  | 'drive'
  | 'turns'
  | 'accel-decel'
  | 'sudden-stop'
  | 'gps-jump'
  | 'camera-orbit'
  | 'multi-user'
  | 'dense-city'
  | 'dark-map'
  | 'light-map';

export interface TrailScenarioMeta {
  id: TrailScenarioId;
  label: string;
  speedKmh: number;
  zoom: number;
  pitch: number;
  bearing: number;
  isDark?: boolean;
  multiUser?: boolean;
  autoOrbit?: boolean;
  description: string;
}

/** Real Shenzhen Futian CBD anchor matching ZenPop's demo map environment. */
export const FUTIAN_CENTER = { lat: 22.5418, lng: 114.0578 };

export const TRAIL_SCENARIOS: TrailScenarioMeta[] = [
  { id: 'turns', label: '连续转弯', speedKmh: 24, zoom: 14.55, pitch: 44, bearing: -14, description: '福田 CBD 连续 S 弯与曲率反馈' },
  { id: 'walk', label: '低速步行', speedKmh: 4.5, zoom: 15.6, pitch: 40, bearing: 0, description: '克制柔和的步行短尾' },
  { id: 'cycle', label: '正常骑行', speedKmh: 18, zoom: 14.55, pitch: 46, bearing: -18, description: '平稳舒展的骑行流迹' },
  { id: 'drive', label: '高速乘车', speedKmh: 46, zoom: 14.0, pitch: 52, bearing: -24, description: '拉伸与速度气流表现' },
  { id: 'accel-decel', label: '加速/减速', speedKmh: 28, zoom: 14.55, pitch: 45, bearing: -10, description: '4 ↔ 48 km/h 弹性伸缩' },
  { id: 'sudden-stop', label: '突然停止', speedKmh: 0, zoom: 14.75, pitch: 44, bearing: 0, description: '五阶段渐进消散过程' },
  { id: 'gps-jump', label: 'GPS 异常跳跃', speedKmh: 22, zoom: 14.6, pitch: 42, bearing: 0, description: '注入 2.4km 跳变，验证零虚假连线' },
  { id: 'camera-orbit', label: '镜头旋转/倾斜', speedKmh: 22, zoom: 14.55, pitch: 52, bearing: 0, autoOrbit: true, description: '实时旋转验证地理锚定稳定性' },
  { id: 'multi-user', label: '多人物移动', speedKmh: 20, zoom: 14.4, pitch: 46, bearing: -12, multiUser: true, description: '三角色同屏主题色分离度' },
  { id: 'dense-city', label: '高密度城图', speedKmh: 22, zoom: 15.3, pitch: 42, bearing: 0, description: '检验道路/POI 标签可读性' },
  { id: 'dark-map', label: '深色地图', speedKmh: 22, zoom: 14.55, pitch: 46, bearing: -14, isDark: true, description: '暗夜霓虹底图对比度审计' },
  { id: 'light-map', label: '浅色地图', speedKmh: 22, zoom: 14.55, pitch: 46, bearing: -14, isDark: false, description: '高德活力浅底图色彩纯净度' },
];

export interface SampledGeoState {
  geoPoints: GeoTrailPoint[];
  currentCoord: { lat: number; lng: number };
  headingDeg: number;
  speedKmh: number;
  accelKmhPerSec: number;
  stoppedSec: number;
}

function sampleGeoPoint(
  scenario: TrailScenarioId,
  phase: number,
  charIndex: number,
): { lat: number; lng: number; speedKmh: number; jumpBreak?: boolean } {
  const cx = FUTIAN_CENTER.lng + (charIndex === 1 ? 0.0022 : charIndex === 2 ? -0.0022 : 0);
  const cy = FUTIAN_CENTER.lat + (charIndex === 1 ? -0.0014 : charIndex === 2 ? 0.0016 : 0);
  const phaseOff = charIndex * 2.1;
  const a = phase * 0.52 + phaseOff;

  if (scenario === 'walk') {
    return {
      lng: cx + Math.sin(a * 0.65) * 0.0022,
      lat: cy + Math.sin(a * 1.3) * 0.0011,
      speedKmh: 4.5 + 1.0 * Math.sin(a * 2),
    };
  }
  if (scenario === 'drive') {
    return {
      lng: cx + Math.sin(a * 1.15) * 0.0062,
      lat: cy + Math.cos(a * 0.58) * 0.0026 + Math.sin(a * 1.7) * 0.0008,
      speedKmh: 44 + 6 * Math.abs(Math.cos(a)),
    };
  }
  if (scenario === 'accel-decel') {
    const wave = Math.sin(phase * 0.9 + phaseOff);
    const speedKmh = 26 + 22 * wave;
    return {
      lng: cx + Math.sin(a * 0.9) * 0.0048,
      lat: cy + Math.sin(a * 1.8) * 0.0022,
      speedKmh: Math.max(4, speedKmh),
    };
  }
  if (scenario === 'sudden-stop') {
    const cycle = (phase * 0.19 + charIndex * 0.2) % 1;
    const moveT = Math.min(1, cycle / 0.54);
    const eased = moveT * moveT * (3 - 2 * moveT);
    return {
      lng: cx - 0.0042 + eased * 0.0084,
      lat: cy + Math.sin(eased * Math.PI * 2) * 0.0018,
      speedKmh: cycle < 0.54 ? 26 : 0,
    };
  }
  if (scenario === 'gps-jump') {
    // Inject a rogue +2.4km teleport point early in the history to verify jump-break safety
    const rawLng = cx + Math.sin(a * 0.95) * 0.0042;
    const rawLat = cy + Math.sin(a * 1.9) * 0.002;
    const cycleMod = ((phase * 0.24) % 1);
    if (cycleMod > 0.48 && cycleMod < 0.52) {
      return {
        lng: rawLng + 0.022, // ~2.2km abnormal GPS jump
        lat: rawLat + 0.012,
        speedKmh: 22,
        jumpBreak: true,
      };
    }
    return { lng: rawLng, lat: rawLat, speedKmh: 22 };
  }
  if (scenario === 'cycle') {
    return {
      lng: cx + Math.sin(a * 0.85) * 0.0044,
      lat: cy + Math.cos(a * 0.85) * 0.0024 + Math.sin(a * 1.7) * 0.0005,
      speedKmh: 18,
    };
  }
  // Default / turns / multi-user / dense-city / dark / light / camera-orbit: sculptural S-curves centered cleanly in 2x2
  return {
    lng: cx + Math.sin(a * 0.95) * 0.0036,
    lat: cy + Math.sin(a * 1.9) * 0.00175,
    speedKmh: 23 + 5 * Math.abs(Math.cos(a)),
  };
}

export function sampleScenarioGeoState(
  scenario: TrailScenarioId,
  phase: number,
  charIndex: number,
  manualStoppedSec: number,
  nowMs: number,
): SampledGeoState {
  const count = 42;
  const span = scenario === 'walk' ? 2.4 : scenario === 'drive' ? 3.2 : 2.9;
  const pts: GeoTrailPoint[] = [];

  for (let i = 0; i <= count; i++) {
    const p = phase - ((count - i) / count) * span;
    const sp = sampleGeoPoint(scenario, p, charIndex);
    pts.push({
      lat: sp.lat,
      lng: sp.lng,
      speedKmh: sp.speedKmh,
      jumpBreak: sp.jumpBreak,
      timestampMs: nowMs - (count - i) * 180,
    });
  }

  const head = pts[pts.length - 1];
  const prev = pts[pts.length - 2] ?? head;
  const prev2 = pts[pts.length - 4] ?? prev;
  const dLng = head.lng - prev.lng;
  const dLat = head.lat - prev.lat;
  const headingDeg = (Math.atan2(dLng, dLat) * 180) / Math.PI;
  const accelKmhPerSec = (head.speedKmh - prev2.speedKmh) / 0.55;

  let stoppedSec = manualStoppedSec;
  if (scenario === 'sudden-stop' && manualStoppedSec === 0) {
    const cycle = (phase * 0.19 + charIndex * 0.2) % 1;
    if (cycle >= 0.54) {
      stoppedSec = (cycle - 0.54) * 8.5;
    }
  }

  return {
    geoPoints: pts,
    currentCoord: { lat: head.lat, lng: head.lng },
    headingDeg,
    speedKmh: manualStoppedSec > 0 ? 0 : head.speedKmh,
    accelKmhPerSec: manualStoppedSec > 0 ? -8 : accelKmhPerSec,
    stoppedSec,
  };
}
