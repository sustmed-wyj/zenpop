import type { Friend, GeofenceAlert, LatLng } from '../types';
import { distanceMeters } from './coordTransform';

const GENERIC_PLACE_NAMES = new Set([
  '',
  '实时在线',
  '实时位置',
  '当前位置',
  '附近区域',
  '位置已冻结',
  '冻结中',
  '移动中',
  '漫步中',
]);

function isNamedPlace(name: string | undefined): boolean {
  if (!name) return false;
  return !GENERIC_PLACE_NAMES.has(name.trim());
}

/**
 * Pure transition detector comparing previous and next real-friend snapshots.
 * Detects:
 * 1) Safe arrival at a named place (e.g. 家 / 公司 / 学校)
 * 2) Departure from a named place
 * 3) Proximity crossing from > 500m to <= 500m
 */
export function detectGeofenceTransitions(
  prevPeers: Friend[],
  nextPeers: Friend[],
  myCoord: LatLng,
  nowMs: number = Date.now(),
): GeofenceAlert[] {
  if (prevPeers.length === 0 || nextPeers.length === 0) return [];
  const prevMap = new Map(prevPeers.map((p) => [p.id, p]));
  const alerts: GeofenceAlert[] = [];

  for (const next of nextPeers) {
    if (!next.isRealFriend) continue;
    const prev = prevMap.get(next.id);
    if (!prev) continue;

    // Skip blurred/frozen privacy coordinates so alerts never leak noise
    if (next.privacyMode === 'blurred' || next.privacyMode === 'frozen') continue;

    const prevPlace = (prev.placeName || '').trim();
    const nextPlace = (next.placeName || '').trim();

    if (prevPlace !== nextPlace) {
      if (isNamedPlace(nextPlace)) {
        const isHome = nextPlace.includes('家');
        alerts.push({
          id: `gf_arr_${next.id}_${nowMs}`,
          friendName: next.name,
          emoji: next.placeEmoji || (isHome ? '🏠' : '📍'),
          message: isHome
            ? `${next.name} 已安全到家`
            : `${next.name} 已到达「${nextPlace}」`,
          timestampMs: nowMs,
        });
      } else if (isNamedPlace(prevPlace) && !isNamedPlace(nextPlace)) {
        alerts.push({
          id: `gf_dep_${next.id}_${nowMs}`,
          friendName: next.name,
          emoji: '🚶',
          message: `${next.name} 已离开「${prevPlace}」`,
          timestampMs: nowMs,
        });
      }
    }

    const prevDist = distanceMeters(myCoord, prev.coord);
    const nextDist = distanceMeters(myCoord, next.coord);
    if (prevDist > 500 && nextDist <= 500) {
      alerts.push({
        id: `gf_near_${next.id}_${nowMs}`,
        friendName: next.name,
        emoji: '🔔',
        message: `${next.name} 正在靠近你（距离 ${Math.round(nextDist)}m）`,
        timestampMs: nowMs,
      });
    }
  }

  return alerts;
}
