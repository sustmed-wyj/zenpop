import type { Friend, LatLng } from '../types';
import { computeMidpoint, distanceMeters } from './coordTransform';

export const HANGOUT_ENTER_M = 80;
export const HANGOUT_EXIT_M = 120;

export interface HangoutCandidate {
  friend: Friend;
  distanceMeters: number;
  midpoint: LatLng;
}

/**
 * Finds the closest qualifying friend within hangout range using enter/exit hysteresis
 * (80m to enter, 120m to stay) so GPS jitter never flickers the flame ring.
 * Privacy-blurred or frozen friends are skipped.
 */
export function findHangoutCandidate(
  myCoord: LatLng,
  friends: Friend[],
  activeFriendId: string | null,
): HangoutCandidate | null {
  let best: HangoutCandidate | null = null;

  for (const f of friends) {
    if (f.privacyMode === 'blurred' || f.privacyMode === 'frozen') continue;
    if (f.isRealFriend && f.isOnline === false) continue;

    const threshold = f.id === activeFriendId ? HANGOUT_EXIT_M : HANGOUT_ENTER_M;
    const dist = distanceMeters(myCoord, f.coord);
    if (dist <= threshold) {
      if (!best || dist < best.distanceMeters) {
        best = {
          friend: f,
          distanceMeters: dist,
          midpoint: computeMidpoint(myCoord, f.coord),
        };
      }
    }
  }

  return best;
}
