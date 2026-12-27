import type { LatLng, PrivacyMode, PrivacySettings, ShareStatus } from '../types';
import { offsetCoord } from './coordTransform';

export interface ResolvedLocation {
  mode: PrivacyMode;
  coord: LatLng;
  blurRadiusMeters: number;
  isFrozen: boolean;
}

export interface PublishablePrivacyResult {
  canPublishCoord: boolean;
  shareStatus: ShareStatus;
  mode: PrivacyMode;
  coord: LatLng | null;
  blurRadiusMeters: number;
  isFrozen: boolean;
}

/** Per-session random salt so blurred offsets are not publicly predictable from timestamp + fixed string */
let sessionBlurSalt: string | null = null;
function getSessionBlurSalt(): string {
  if (sessionBlurSalt) return sessionBlurSalt;
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(2);
      crypto.getRandomValues(buf);
      sessionBlurSalt = `${buf[0].toString(36)}_${buf[1].toString(36)}`;
      return sessionBlurSalt;
    }
  } catch {
    // Fallback below
  }
  sessionBlurSalt = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return sessionBlurSalt;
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

/**
 * Room-level uniform privacy mode (per-friend overrides are intentionally ignored
 * so the UI never promises per-recipient isolation that a shared room broadcast cannot enforce).
 */
export function getEffectivePrivacyMode(
  settings: PrivacySettings,
  _friendId?: string,
  nowMs: number = Date.now(),
): PrivacyMode {
  const baseMode: PrivacyMode =
    settings.shareStatus && settings.shareStatus !== 'off'
      ? settings.shareStatus
      : settings.globalMode;

  if (baseMode === 'frozen' && settings.frozenUntilMs && nowMs >= settings.frozenUntilMs) {
    return 'precise';
  }
  return baseMode;
}

export function getEffectiveShareStatus(
  settings: PrivacySettings,
  nowMs: number = Date.now(),
): ShareStatus {
  if (settings.shareStatus === 'off') return 'off';
  return getEffectivePrivacyMode(settings, undefined, nowMs);
}

/**
 * Compute blurred offset using a per-session secret salt + 5-min bucket
 * so the coarse marker stays stable locally without leaking a reversible offset.
 */
function computeBlurredCoord(
  realCoord: LatLng,
  blurRadiusMeters: number,
  nowMs: number,
  scope: string,
): LatLng {
  const bucket = Math.floor(nowMs / (5 * 60 * 1000));
  const salt = getSessionBlurSalt();
  const seedBase = `${salt}:${scope}:${bucket}`;
  const angle = seededUnit(`${seedBase}:a`) * Math.PI * 2;
  const distance = (0.22 + seededUnit(`${seedBase}:d`) * 0.30) * blurRadiusMeters;
  return offsetCoord(realCoord, Math.cos(angle) * distance, Math.sin(angle) * distance);
}

/**
 * Local preview helper for map rendering (shows user where their privacy bubble sits).
 * NEVER use this for outbound network publishing; use `resolvePublishableLocation`.
 */
export function resolveVisibleLocation(
  realCoord: LatLng,
  settings: PrivacySettings,
  _friendId?: string,
  nowMs: number = Date.now(),
): ResolvedLocation {
  const mode = getEffectivePrivacyMode(settings, undefined, nowMs);

  if (mode === 'frozen') {
    return {
      mode: 'frozen',
      coord: settings.frozenCoord ?? realCoord,
      blurRadiusMeters: 0,
      isFrozen: true,
    };
  }

  if (mode === 'blurred') {
    return {
      mode: 'blurred',
      coord: computeBlurredCoord(realCoord, settings.blurRadiusMeters, nowMs, 'room'),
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

/**
 * Mandatory outbound privacy gate before coordinates leave the device.
 * - `shareStatus === 'off'`: refuses to publish coordinates (`canPublishCoord: false`).
 * - `frozen` without `frozenCoord`: refuses to leak real coordinates (`canPublishCoord: false`).
 * - `blurred`: applies per-session random coarse offset.
 * - `precise`: publishes exact coordinate.
 */
export function resolvePublishableLocation(
  realCoord: LatLng,
  settings: PrivacySettings,
  nowMs: number = Date.now(),
): PublishablePrivacyResult {
  if (settings.shareStatus === 'off') {
    return {
      canPublishCoord: false,
      shareStatus: 'off',
      mode: settings.globalMode,
      coord: null,
      blurRadiusMeters: 0,
      isFrozen: false,
    };
  }

  const mode = getEffectivePrivacyMode(settings, undefined, nowMs);

  if (mode === 'frozen') {
    if (!settings.frozenCoord) {
      return {
        canPublishCoord: false,
        shareStatus: 'frozen',
        mode: 'frozen',
        coord: null,
        blurRadiusMeters: 0,
        isFrozen: true,
      };
    }
    return {
      canPublishCoord: true,
      shareStatus: 'frozen',
      mode: 'frozen',
      coord: settings.frozenCoord,
      blurRadiusMeters: 0,
      isFrozen: true,
    };
  }

  if (mode === 'blurred') {
    return {
      canPublishCoord: true,
      shareStatus: 'blurred',
      mode: 'blurred',
      coord: computeBlurredCoord(realCoord, settings.blurRadiusMeters, nowMs, 'room'),
      blurRadiusMeters: settings.blurRadiusMeters,
      isFrozen: false,
    };
  }

  return {
    canPublishCoord: true,
    shareStatus: 'precise',
    mode: 'precise',
    coord: realCoord,
    blurRadiusMeters: 0,
    isFrozen: false,
  };
}

/**
 * Privacy gate for photo moments: defaults to city-level when `includeLocation` is false,
 * and always enforces active room sharing/ghost mode.
 */
export function sanitizePhotoLocation(
  realCoord: LatLng,
  placeName: string,
  cityCenter: LatLng,
  cityName: string,
  privacy: PrivacySettings,
  includeLocation: boolean,
  nowMs: number = Date.now(),
): { coord: LatLng; placeName: string; isCoarse: boolean } {
  const coarseName = cityName ? `${cityName}（城市级）` : '未附带精确位置';
  if (!includeLocation || privacy.shareStatus === 'off') {
    return { coord: cityCenter, placeName: coarseName, isCoarse: true };
  }

  const resolved = resolvePublishableLocation(realCoord, privacy, nowMs);
  if (!resolved.canPublishCoord || !resolved.coord) {
    return { coord: cityCenter, placeName: coarseName, isCoarse: true };
  }
  if (resolved.mode === 'blurred') {
    return {
      coord: resolved.coord,
      placeName: cityName ? `${cityName}附近` : '附近区域',
      isCoarse: true,
    };
  }
  if (resolved.mode === 'frozen') {
    return {
      coord: resolved.coord,
      placeName: '已冻结区域',
      isCoarse: true,
    };
  }
  return {
    coord: resolved.coord,
    placeName: placeName || cityName || '当前位置',
    isCoarse: false,
  };
}

export const PRIVACY_MODE_META: Record<
  PrivacyMode,
  { label: string; shortLabel: string; desc: string; color: string; emoji: string }
> = {
  precise: {
    label: '精确位置',
    shortLabel: '精确',
    desc: '房间成员可以实时看到你的精确位置与移动状态',
    color: '#22c55e',
    emoji: '🟢',
  },
  blurred: {
    label: '模糊范围',
    shortLabel: '模糊',
    desc: '只展示大致圆形区域（本次会话随机偏移），隐藏真实坐标与速度',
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

export const SHARE_STATUS_META: Record<
  ShareStatus,
  { label: string; shortLabel: string; desc: string; color: string; emoji: string }
> = {
  off: {
    label: '暂停共享',
    shortLabel: '已暂停',
    desc: '停止向房间发送位置（同步暂停后台守护与精确随拍位置）',
    color: '#94a3b8',
    emoji: '🙈',
  },
  ...PRIVACY_MODE_META,
};

export const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
  shareStatus: 'off',
  globalMode: 'precise',
  blurRadiusMeters: 1000,
  frozenCoord: null,
  frozenAtMs: null,
  frozenUntilMs: null,
  perFriendOverrides: {},
};
