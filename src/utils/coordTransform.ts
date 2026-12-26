import type { LatLng, MapStyleId } from '../types';

const PI = Math.PI;
const A = 6378245.0;
const EE = 0.00669342162296594323;
const EARTH_RADIUS_M = 6371000.0;

/**
 * Rough China bounding box check used to decide whether GCJ-02 offset applies.
 */
export function isInChina(lat: number, lng: number): boolean {
  return lng >= 72.004 && lng <= 137.8347 && lat >= 0.8293 && lat <= 55.8271;
}

function transformLat(x: number, y: number): number {
  let ret =
    -100.0 +
    2.0 * x +
    3.0 * y +
    0.2 * y * y +
    0.1 * x * y +
    0.2 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((160.0 * Math.sin((y / 12.0) * PI) + 320 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0;
  return ret;
}

function transformLng(x: number, y: number): number {
  let ret =
    300.0 +
    x +
    2.0 * y +
    0.1 * x * x +
    0.1 * x * y +
    0.1 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0;
  return ret;
}

function gcjDelta(lat: number, lng: number): { dLat: number; dLng: number } {
  let dLat = transformLat(lng - 105.0, lat - 35.0);
  let dLng = transformLng(lng - 105.0, lat - 35.0);
  const radLat = (lat / 180.0) * PI;
  let magic = Math.sin(radLat);
  magic = 1 - EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI);
  dLng = (dLng * 180.0) / ((A / sqrtMagic) * Math.cos(radLat) * PI);
  return { dLat, dLng };
}

/** Convert standard GPS WGS-84 coordinate to China GCJ-02 (Amap / Tencent). */
export function wgs84ToGcj02(lat: number, lng: number): LatLng {
  if (!isInChina(lat, lng)) return { lat, lng };
  const { dLat, dLng } = gcjDelta(lat, lng);
  return { lat: lat + dLat, lng: lng + dLng };
}

/** Convert China GCJ-02 coordinate back to WGS-84 using fixed-point iteration (<0.1m error). */
export function gcj02ToWgs84(lat: number, lng: number): LatLng {
  if (!isInChina(lat, lng)) return { lat, lng };
  let wgsLat = lat;
  let wgsLng = lng;
  for (let i = 0; i < 4; i++) {
    const gcj = wgs84ToGcj02(wgsLat, wgsLng);
    wgsLat += lat - gcj.lat;
    wgsLng += lng - gcj.lng;
  }
  return { lat: wgsLat, lng: wgsLng };
}

/** Map a WGS-84 coordinate into the target map tile projection space. */
export function toMapCoord(coord: LatLng, mapStyle: MapStyleId): LatLng {
  if (mapStyle.startsWith('amap-')) {
    return wgs84ToGcj02(coord.lat, coord.lng);
  }
  return { lat: coord.lat, lng: coord.lng };
}

/** Convert a coordinate picked from the map back into canonical WGS-84. */
export function fromMapCoord(coord: LatLng, mapStyle: MapStyleId): LatLng {
  if (mapStyle.startsWith('amap-')) {
    return gcj02ToWgs84(coord.lat, coord.lng);
  }
  return { lat: coord.lat, lng: coord.lng };
}

/** Great-circle Haversine distance in meters between two WGS-84 coordinates. */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const lat1 = (a.lat * PI) / 180;
  const lat2 = (b.lat * PI) / 180;
  const dLat = lat2 - lat1;
  const dLng = ((b.lng - a.lng) * PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** Calculate forward azimuth bearing in degrees (0-360) from a to b. */
export function bearingDegrees(a: LatLng, b: LatLng): number {
  const lat1 = (a.lat * PI) / 180;
  const lat2 = (b.lat * PI) / 180;
  const dLng = ((b.lng - a.lng) * PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / PI + 360) % 360;
}

/** Offset a WGS-84 coordinate by meters east/north. */
export function offsetCoord(coord: LatLng, eastMeters: number, northMeters: number): LatLng {
  const dLat = northMeters / 111320;
  const dLng = eastMeters / (111320 * Math.cos((coord.lat * PI) / 180));
  return {
    lat: coord.lat + dLat,
    lng: coord.lng + dLng,
  };
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '0m';
  if (meters < 1000) return `${Math.round(meters)}m`;
  if (meters < 10000) return `${(meters / 1000).toFixed(1)}km`;
  return `${Math.round(meters / 1000)}km`;
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  if (min < 1) return '刚刚';
  if (min < 60) return `${min}分钟`;
  const hours = Math.floor(min / 60);
  const remMin = min % 60;
  if (hours < 24) {
    return remMin > 0 ? `${hours}小时${remMin}分` : `${hours}小时`;
  }
  const days = Math.floor(hours / 24);
  return `${days}天`;
}

export function formatSpeedLabel(kmh: number): { label: string; emoji: string } {
  if (kmh < 1.2) return { label: '静止', emoji: '📍' };
  if (kmh < 7) return { label: '步行', emoji: '🚶' };
  if (kmh < 25) return { label: '骑行', emoji: '🚲' };
  if (kmh < 120) return { label: '驾车', emoji: '🚗' };
  return { label: '高铁/飞行', emoji: '🚄' };
}

/** Compute the geographic midpoint (WGS-84) between two coordinates. */
export function computeMidpoint(a: LatLng, b: LatLng): LatLng {
  const lat1 = (a.lat * PI) / 180;
  const lng1 = (a.lng * PI) / 180;
  const lat2 = (b.lat * PI) / 180;
  const dLng = ((b.lng - a.lng) * PI) / 180;

  const bx = Math.cos(lat2) * Math.cos(dLng);
  const by = Math.cos(lat2) * Math.sin(dLng);
  const lat3 = Math.atan2(
    Math.sin(lat1) + Math.sin(lat2),
    Math.sqrt((Math.cos(lat1) + bx) * (Math.cos(lat1) + bx) + by * by),
  );
  const lng3 = lng1 + Math.atan2(by, Math.cos(lat1) + bx);

  return {
    lat: (lat3 * 180) / PI,
    lng: (lng3 * 180) / PI,
  };
}

export function formatEta(meters: number): string {
  const walkMin = Math.max(1, Math.round(meters / 75));
  const driveMin = Math.max(1, Math.round(meters / 500));
  if (meters < 1200) return `步行约 ${walkMin} 分钟`;
  return `驾车约 ${driveMin} 分钟 · 步行 ${walkMin} 分钟`;
}
