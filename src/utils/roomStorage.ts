import type { SyncConfig } from '../types';

export type RoomScopedKey =
  | 'chatMessages'
  | 'photoMoments'
  | 'wishlistPins'
  | 'bumpMemories'
  | 'hangoutHistory'
  | 'countdowns'
  | 'deletedCountdownIds'
  | 'deletedBumpIds'
  | 'coupleSettings'
  | 'visitedCities'
  | 'dailyStats';

/**
 * Computes an isolated storage namespace scoped by transport + userId + roomCode
 * so switching rooms never leaks or cross-uploads data from another room.
 */
export function computeRoomStorageScope(
  syncConfig: Pick<SyncConfig, 'enabled' | 'transport' | 'roomCode'>,
  userId: string,
): string {
  const room = syncConfig.roomCode.trim();
  if (!syncConfig.enabled || syncConfig.transport === 'off' || !room) {
    return 'demo';
  }
  const safeUser = (userId || 'anon').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeRoom = room.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${syncConfig.transport}:${safeUser}:${safeRoom}`;
}

export function roomStorageKey(scope: string, key: RoomScopedKey): string {
  return `zenpop:v2:${scope}:${key}`;
}
