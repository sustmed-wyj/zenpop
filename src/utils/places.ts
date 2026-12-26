import type { LatLng, SavedPlace } from '../types';
import { distanceMeters } from './coordTransform';

export const PLACE_PRESETS: Array<{ name: string; emoji: string }> = [
  { name: '家', emoji: '🏠' },
  { name: '公司', emoji: '💼' },
  { name: '学校', emoji: '🏫' },
  { name: '咖啡馆', emoji: '☕' },
  { name: '健身房', emoji: '🏋️' },
  { name: '约会地', emoji: '❤️' },
];

export const DEFAULT_PLACE_RADIUS_M = 120;
export const STAY_RESET_DISTANCE_M = 80;

/** Returns the closest saved place containing `coord` within its radius, or null. */
export function matchSavedPlace(coord: LatLng, places: SavedPlace[]): SavedPlace | null {
  let best: SavedPlace | null = null;
  let bestDist = Infinity;
  for (const p of places) {
    const d = distanceMeters(coord, p.coord);
    const radius = p.radiusMeters || DEFAULT_PLACE_RADIUS_M;
    if (d <= radius && d < bestDist) {
      best = p;
      bestDist = d;
    }
  }
  return best;
}

/**
 * Tracks how long the user has stayed around `anchor`.
 * If current position moves > 80m from anchor, resets anchor & stay start timestamp.
 */
export function updateStayTracker(
  anchor: LatLng | null,
  stayStartMs: number,
  current: LatLng,
  nowMs: number = Date.now(),
): { anchor: LatLng; stayStartMs: number; changed: boolean } {
  if (!anchor) {
    return { anchor: current, stayStartMs: nowMs, changed: true };
  }
  if (distanceMeters(anchor, current) <= STAY_RESET_DISTANCE_M) {
    return { anchor, stayStartMs, changed: false };
  }
  return { anchor: current, stayStartMs: nowMs, changed: true };
}
