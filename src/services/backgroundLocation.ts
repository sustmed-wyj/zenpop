import { Capacitor, registerPlugin } from '@capacitor/core';
import type {
  BackgroundKeepAliveMode,
  BackgroundStatus,
  PrivacySettings,
  SyncConfig,
  UserState,
} from '../types';

export interface NativeBgLocationOptions {
  intervalMs: number;
  supabaseUrl: string;
  supabaseAnonKey: string;
  roomCode: string;
  userId: string;
  displayName: string;
  emoji: string;
  colorFrom: string;
  colorTo: string;
  shareStatus: string;
  privacyMode: string;
  blurRadiusMeters: number;
  frozenLat?: number;
  frozenLng?: number;
}

interface BackgroundLocationPluginInterface {
  start(options: NativeBgLocationOptions): Promise<{ running: boolean }>;
  updateConfig(options: NativeBgLocationOptions): Promise<{ running: boolean }>;
  stop(): Promise<{ running: boolean }>;
  getStatus(): Promise<{
    running: boolean;
    intervalMs: number;
    ignoringBatteryOptimizations: boolean;
  }>;
  openBatterySettings(): Promise<void>;
  updateWidget(payload: AndroidWidgetPayload): Promise<{ ok: boolean }>;
  addListener(
    eventName: 'locationUpdate',
    listenerFunc: (data: {
      lat: number;
      lng: number;
      speedKmh: number;
      accuracyMeters: number;
      timestampMs: number;
    }) => void,
  ): Promise<{ remove: () => Promise<void> }>;
}

const BackgroundLocation =
  registerPlugin<BackgroundLocationPluginInterface>('BackgroundLocation');

export const KEEP_ALIVE_INTERVALS: Record<
  BackgroundKeepAliveMode,
  { ms: number; label: string; desc: string }
> = {
  saver: { ms: 45_000, label: '省电', desc: '每 45 秒更新' },
  balanced: { ms: 15_000, label: '均衡', desc: '每 15 秒更新' },
  precise: { ms: 5_000, label: '精准', desc: '每 5 秒更新' },
};

let webWakeLock: WakeLockSentinel | null = null;

function buildOptions(
  mode: BackgroundKeepAliveMode,
  user: UserState,
  privacy: PrivacySettings,
  syncConfig: SyncConfig,
): NativeBgLocationOptions {
  const opts: NativeBgLocationOptions = {
    intervalMs: KEEP_ALIVE_INTERVALS[mode].ms,
    supabaseUrl: syncConfig.transport === 'supabase' ? syncConfig.supabaseUrl : '',
    supabaseAnonKey: syncConfig.transport === 'supabase' ? syncConfig.supabaseAnonKey : '',
    roomCode: syncConfig.enabled ? syncConfig.roomCode : '',
    userId: user.id,
    displayName: user.name,
    emoji: user.emoji,
    colorFrom: user.colorFrom,
    colorTo: user.colorTo,
    shareStatus: privacy.shareStatus,
    privacyMode: privacy.globalMode,
    blurRadiusMeters: privacy.blurRadiusMeters,
  };
  if (privacy.frozenCoord) {
    opts.frozenLat = privacy.frozenCoord.lat;
    opts.frozenLng = privacy.frozenCoord.lng;
  }
  return opts;
}

export async function startBackgroundKeepAlive(
  mode: BackgroundKeepAliveMode,
  user: UserState,
  privacy: PrivacySettings,
  syncConfig: SyncConfig,
): Promise<BackgroundStatus> {
  if (privacy.shareStatus === 'off') {
    return stopBackgroundKeepAlive(mode);
  }
  if (Capacitor.isNativePlatform()) {
    await BackgroundLocation.start(buildOptions(mode, user, privacy, syncConfig));
    return getBackgroundKeepAliveStatus(mode);
  }

  // Web/PWA fallback: Screen Wake Lock API so phone doesn't dim/sleep while map is open
  let wakeLockActive = false;
  try {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinel> };
    };
    if (nav.wakeLock) {
      webWakeLock = await nav.wakeLock.request('screen');
      wakeLockActive = true;
      webWakeLock.addEventListener('release', () => {
        webWakeLock = null;
      });
    }
  } catch {
    wakeLockActive = false;
  }

  return {
    supportedNative: false,
    running: true,
    mode,
    wakeLockActive,
  };
}

export async function updateBackgroundKeepAlive(
  mode: BackgroundKeepAliveMode,
  user: UserState,
  privacy: PrivacySettings,
  syncConfig: SyncConfig,
): Promise<void> {
  if (privacy.shareStatus === 'off') {
    await stopBackgroundKeepAlive(mode);
    return;
  }
  if (Capacitor.isNativePlatform()) {
    await BackgroundLocation.updateConfig(buildOptions(mode, user, privacy, syncConfig)).catch(
      () => undefined,
    );
  }
}

export async function stopBackgroundKeepAlive(
  mode: BackgroundKeepAliveMode,
): Promise<BackgroundStatus> {
  if (Capacitor.isNativePlatform()) {
    await BackgroundLocation.stop().catch(() => undefined);
    return {
      supportedNative: true,
      running: false,
      mode,
      wakeLockActive: false,
    };
  }
  if (webWakeLock) {
    await webWakeLock.release().catch(() => undefined);
    webWakeLock = null;
  }
  return {
    supportedNative: false,
    running: false,
    mode,
    wakeLockActive: false,
  };
}

export async function getBackgroundKeepAliveStatus(
  mode: BackgroundKeepAliveMode,
): Promise<BackgroundStatus> {
  if (Capacitor.isNativePlatform()) {
    try {
      const s = await BackgroundLocation.getStatus();
      return {
        supportedNative: true,
        running: s.running,
        mode,
        wakeLockActive: false,
        ignoringBatteryOptimizations: s.ignoringBatteryOptimizations,
      };
    } catch {
      return {
        supportedNative: true,
        running: false,
        mode,
        wakeLockActive: false,
      };
    }
  }
  return {
    supportedNative: false,
    running: webWakeLock !== null,
    mode,
    wakeLockActive: webWakeLock !== null,
  };
}

export interface AndroidWidgetPayload {
  partnerTitle: string;
  partnerPlace: string;
  batteryText: string;
  daysText: string;
  updatedText: string;
}

export async function updateAndroidWidget(payload: AndroidWidgetPayload): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await BackgroundLocation.updateWidget(payload);
  } catch {
    // Ignore if running on older native shell
  }
}

export async function openAndroidBatterySettings(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await BackgroundLocation.openBatterySettings().catch(() => undefined);
  }
}

export async function listenNativeBackgroundLocation(
  onUpdate: (data: {
    lat: number;
    lng: number;
    speedKmh: number;
    accuracyMeters: number;
    timestampMs: number;
  }) => void,
): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) return () => undefined;
  try {
    const handle = await BackgroundLocation.addListener('locationUpdate', onUpdate);
    return () => {
      handle.remove().catch(() => undefined);
    };
  } catch {
    return () => undefined;
  }
}
