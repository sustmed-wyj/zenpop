import type { LatLng } from '../types';
import { distanceMeters } from './coordTransform';

export const MAX_GPS_ACCURACY_M = 80;

export function isTrackWorthyAccuracy(accuracyMeters: number): boolean {
  return Number.isFinite(accuracyMeters) && accuracyMeters >= 0 && accuracyMeters <= MAX_GPS_ACCURACY_M;
}

/**
 * Filters out coarse indoor GPS drift and sudden impossible teleport spikes.
 * Always accepts the very first fix (`prev === null`) so cold-start works immediately.
 */
export function shouldAcceptGpsReading(
  prev: { coord: LatLng; timestampMs: number } | null,
  next: { coord: LatLng; accuracyMeters: number; timestampMs: number },
): boolean {
  if (!prev) return true;
  if (!isTrackWorthyAccuracy(next.accuracyMeters)) return false;

  const dtSec = (next.timestampMs - prev.timestampMs) / 1000;
  if (dtSec > 0 && dtSec < 20) {
    const dist = distanceMeters(prev.coord, next.coord);
    const impliedSpeedMs = dist / dtSec;
    if (impliedSpeedMs > 55 && next.accuracyMeters > 30) {
      return false;
    }
  }

  return true;
}
