import type { LatLng, PrivacyMode, PrivacySettings } from '../types';
import { offsetCoord } from './coordTransform';

export interface ResolvedLocation {
  mode: PrivacyMode;
  coord: LatLng;
  blurRadiusMeters: number;
  isFrozen: boolean;
}

/** Deterministic fast string hash -> unsigned 32-bit integer */
function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededUnit(seed: string): number {
  return (hashString(seed) % 100000) / 100000;
}

export function getEffectivePrivacyMode(
  settings: PrivacySettings,
  friendId?: string,
  nowMs: number = Date.now(),
): PrivacyMode {
  if (friendId && settings.perFriendOverrides[friendId]) {
    const override = settings.perFriendOverrides[friendId];
    if (override === 'frozen' && settings.frozenUntilMs && nowMs >= settings.frozenUntilMs) {
      return 'precise';
    }
    return override;
  }

  if (settings.globalMode === 'frozen' && settings.frozenUntilMs && nowMs >= settings.frozenUntilMs) {
    return 'precise';
  }
  return settings.globalMode;
}

/**
 * Resolve what location is shown to friends (or a specific friend) under Zenly-style Ghost Mode.
 * - `precise`: exact coordinate
 * - `blurred`: deterministic pseudo-random offset within 50% of blur radius (stable per 5-min bucket)
 * - `frozen`: locked to `frozenCoord` (or realCoord fallback if not yet set)
 */
export function resolveVisibleLocation(
  realCoord: LatLng,
  settings: PrivacySettings,
  friendId?: string,
  nowMs: number = Date.now(),
): ResolvedLocation {
  const mode = getEffectivePrivacyMode(settings, friendId, nowMs);

  if (mode === 'frozen') {
    return {
      mode: 'frozen',
      coord: settings.frozenCoord ?? realCoord,
      blurRadiusMeters: 0,
      isFrozen: true,
    };
  }

  if (mode === 'blurred') {
    const bucket = Math.floor(nowMs / (5 * 60 * 1000));
    const seedBase = `${friendId ?? 'global'}:${bucket}`;
    const angle = seededUnit(`${seedBase}:a`) * Math.PI * 2;
    const distance =
      (0.18 + seededUnit(`${seedBase}:d`) * 0.34) * settings.blurRadiusMeters;
    const east = Math.cos(angle) * distance;
    const north = Math.sin(angle) * distance;
    return {
      mode: 'blurred',
      coord: offsetCoord(realCoord, east, north),
      blurRadiusMeters: settings.blurRadiusMeters,
      isFrozen: false,
    };
  }

  return {
    mode: 'precise',
    coord: realCoord,
    blurRadiusMeters: 0,
    isFrozen: false,
  };
}

export const PRIVACY_MODE_META: Record<
  PrivacyMode,
  { label: string; shortLabel: string; desc: string; color: string; emoji: string }
> = {
  precise: {
    label: '精确位置',
    shortLabel: '精确',
    desc: '好友可以实时看到你的精确位置与移动状态',
    color: '#22c55e',
    emoji: '🟢',
  },
  blurred: {
    label: '模糊范围',
    shortLabel: '模糊',
    desc: '只展示你所在的大致圆形区域，隐藏真实坐标',
    color: '#f59e0b',
    emoji: '🟡',
  },
  frozen: {
    label: '冻结位置',
    shortLabel: '冻结',
    desc: '位置停留在冻结时刻，对方不会看到你后续移动',
    color: '#38bdf8',
    emoji: '🧊',
  },
};

export const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
  globalMode: 'precise',
  blurRadiusMeters: 1000,
  frozenCoord: null,
  frozenAtMs: null,
  frozenUntilMs: null,
  perFriendOverrides: {},
};
