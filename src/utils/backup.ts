import type {
  BumpMemory,
  CountdownEvent,
  CoupleSettings,
  FogCell,
  HangoutSession,
  PhotoMoment,
  SavedPlace,
  UnlockedAchievement,
  VisitedCityRecord,
  WishlistPin,
} from '../types';

export interface ZenPopBackupData {
  app: 'ZenPop';
  version: 1;
  exportedAtMs: number;
  coupleSettings: CoupleSettings;
  countdowns?: CountdownEvent[];
  fogCells: Record<string, FogCell>;
  savedPlaces: SavedPlace[];
  bumpMemories: BumpMemory[];
  hangoutHistory: HangoutSession[];
  visitedCities: VisitedCityRecord[];
  wishlistPins: WishlistPin[];
  unlockedAchievements: UnlockedAchievement[];
  photoMoments: PhotoMoment[];
}

export function serializeBackup(
  payload: Omit<ZenPopBackupData, 'app' | 'version' | 'exportedAtMs'>,
  nowMs: number = Date.now(),
): string {
  const data: ZenPopBackupData = {
    app: 'ZenPop',
    version: 1,
    exportedAtMs: nowMs,
    ...payload,
  };
  return JSON.stringify(data, null, 2);
}

export function parseBackup(rawText: string): ZenPopBackupData | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<ZenPopBackupData> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.app !== 'ZenPop' || parsed.version !== 1) return null;
    return {
      app: 'ZenPop',
      version: 1,
      exportedAtMs: typeof parsed.exportedAtMs === 'number' ? parsed.exportedAtMs : Date.now(),
      coupleSettings:
        parsed.coupleSettings && typeof parsed.coupleSettings === 'object'
          ? { anniversaryDate: parsed.coupleSettings.anniversaryDate ?? null }
          : { anniversaryDate: null },
      countdowns: Array.isArray(parsed.countdowns) ? parsed.countdowns : [],
      fogCells:
        parsed.fogCells && typeof parsed.fogCells === 'object' && !Array.isArray(parsed.fogCells)
          ? parsed.fogCells
          : {},
      savedPlaces: Array.isArray(parsed.savedPlaces) ? parsed.savedPlaces : [],
      bumpMemories: Array.isArray(parsed.bumpMemories) ? parsed.bumpMemories : [],
      hangoutHistory: Array.isArray(parsed.hangoutHistory) ? parsed.hangoutHistory : [],
      visitedCities: Array.isArray(parsed.visitedCities) ? parsed.visitedCities : [],
      wishlistPins: Array.isArray(parsed.wishlistPins) ? parsed.wishlistPins : [],
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
      photoMoments: Array.isArray(parsed.photoMoments) ? parsed.photoMoments : [],
    };
  } catch {
    return null;
  }
}
