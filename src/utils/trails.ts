import type { Friend } from '../types';
import { distanceMeters } from './coordTransform';

export interface TrailPoint {
  lat: number;
  lng: number;
  timestampMs: number;
}

const MAX_TRAIL_POINTS = 22;
const MIN_TRAIL_STEP_M = 6;
const MAX_TRAIL_AGE_MS = 28_000;
const STOP_CLEAR_MS = 6_000;

/**
 * Tracks short neon motion trails behind moving friends (`speedKmh >= 1.5`).
 * Prunes points older than 45s and clears a friend's trail after being stopped for > 12s.
 */
export function updateFriendTrails(
  prev: Record<string, TrailPoint[]>,
  friends: Friend[],
  nowMs: number = Date.now(),
): Record<string, TrailPoint[]> {
  const next: Record<string, TrailPoint[]> = {};
  let changed = false;

  for (const f of friends) {
    if (f.privacyMode === 'blurred' || f.privacyMode === 'frozen') {
      if (prev[f.id]) changed = true;
      continue;
    }

    const oldPts = (prev[f.id] ?? []).filter((p) => nowMs - p.timestampMs <= MAX_TRAIL_AGE_MS);
    if (oldPts.length !== (prev[f.id]?.length ?? 0)) changed = true;

    const moving = f.speedKmh >= 1.5;
    if (moving) {
      const last = oldPts[oldPts.length - 1];
      const stepDist = last ? distanceMeters(last, f.coord) : Infinity;
      if (last && stepDist > 1500) {
        // City switch or teleport jump: reset trail cleanly instead of drawing a cross-map streak
        next[f.id] = [{ lat: f.coord.lat, lng: f.coord.lng, timestampMs: nowMs }];
        changed = true;
      } else if (!last || stepDist >= MIN_TRAIL_STEP_M) {
        const appended = [
          ...oldPts,
          { lat: f.coord.lat, lng: f.coord.lng, timestampMs: nowMs },
        ];
        next[f.id] = appended.length > MAX_TRAIL_POINTS
          ? appended.slice(appended.length - MAX_TRAIL_POINTS)
          : appended;
        changed = true;
      } else {
        next[f.id] = oldPts;
      }
    } else if (oldPts.length > 0) {
      const lastTs = oldPts[oldPts.length - 1].timestampMs;
      if (nowMs - lastTs <= STOP_CLEAR_MS) {
        next[f.id] = oldPts;
      } else {
        changed = true;
      }
    }
  }

  for (const k of Object.keys(prev)) {
    if (!(k in next)) {
      changed = true;
      break;
    }
  }

  return changed ? next : prev;
}
