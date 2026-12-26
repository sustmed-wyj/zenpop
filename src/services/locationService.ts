import { Capacitor } from '@capacitor/core';
import { Device } from '@capacitor/device';
import { Geolocation } from '@capacitor/geolocation';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import type { LatLng } from '../types';

export interface BatteryInfo {
  level: number | null; // 0-100, or null when unsupported (e.g. iOS Safari)
  isCharging: boolean;
}

export interface GpsReading {
  coord: LatLng;
  speedKmh: number;
  heading: number;
  accuracyMeters: number;
  timestampMs: number;
}

export async function triggerHaptic(kind: 'light' | 'medium' | 'heavy' | 'success'): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      if (kind === 'success') {
        await Haptics.notification({ type: NotificationType.Success });
      } else {
        const style =
          kind === 'heavy'
            ? ImpactStyle.Heavy
            : kind === 'medium'
              ? ImpactStyle.Medium
              : ImpactStyle.Light;
        await Haptics.impact({ style });
      }
      return;
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
      if (activation && !activation.hasBeenActive) return;
      navigator.vibrate(kind === 'success' ? [30, 40, 60] : kind === 'heavy' ? 40 : 16);
    }
  } catch {
    // Ignore haptic errors on unsupported devices
  }
}

export async function readBatteryInfo(): Promise<BatteryInfo> {
  try {
    if (Capacitor.isNativePlatform()) {
      const info = await Device.getBatteryInfo();
      if (typeof info.batteryLevel === 'number' && info.batteryLevel >= 0) {
        return {
          level: Math.round(info.batteryLevel * 100),
          isCharging: Boolean(info.isCharging),
        };
      }
    }
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{ level: number; charging: boolean }>;
    };
    if (nav && typeof nav.getBattery === 'function') {
      const bat = await nav.getBattery();
      if (typeof bat.level === 'number' && bat.level >= 0) {
        return {
          level: Math.round(bat.level * 100),
          isCharging: Boolean(bat.charging),
        };
      }
    }
  } catch {
    // Unsupported or blocked by browser privacy policy
  }
  return { level: null, isCharging: false };
}

export async function requestCurrentPosition(): Promise<GpsReading | null> {
  try {
    if (Capacitor.isNativePlatform()) {
      const perm = await Geolocation.checkPermissions();
      if (perm.location !== 'granted') {
        const req = await Geolocation.requestPermissions();
        if (req.location !== 'granted') return null;
      }
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 10000,
      });
      return {
        coord: { lat: pos.coords.latitude, lng: pos.coords.longitude },
        speedKmh: Math.max(0, (pos.coords.speed ?? 0) * 3.6),
        heading: pos.coords.heading ?? 0,
        accuracyMeters: pos.coords.accuracy ?? 20,
        timestampMs: pos.timestamp || Date.now(),
      };
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return null;
    }

    return await new Promise<GpsReading | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            coord: { lat: pos.coords.latitude, lng: pos.coords.longitude },
            speedKmh: Math.max(0, (pos.coords.speed ?? 0) * 3.6),
            heading: pos.coords.heading ?? 0,
            accuracyMeters: pos.coords.accuracy ?? 25,
            timestampMs: pos.timestamp || Date.now(),
          });
        },
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 10_000 },
      );
    });
  } catch {
    return null;
  }
}

export function startPositionWatch(
  onUpdate: (reading: GpsReading) => void,
  onDenied?: () => void,
): () => void {
  let cancelled = false;
  let nativeWatchId: string | null = null;
  let webWatchId: number | null = null;

  if (Capacitor.isNativePlatform()) {
    Geolocation.watchPosition(
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 2000 },
      (pos, err) => {
        if (cancelled) return;
        if (err || !pos) {
          onDenied?.();
          return;
        }
        onUpdate({
          coord: { lat: pos.coords.latitude, lng: pos.coords.longitude },
          speedKmh: Math.max(0, (pos.coords.speed ?? 0) * 3.6),
          heading: pos.coords.heading ?? 0,
          accuracyMeters: pos.coords.accuracy ?? 20,
          timestampMs: pos.timestamp || Date.now(),
        });
      },
    )
      .then((id) => {
        if (cancelled) {
          Geolocation.clearWatch({ id }).catch(() => undefined);
        } else {
          nativeWatchId = id;
        }
      })
      .catch(() => onDenied?.());
  } else if (typeof navigator !== 'undefined' && navigator.geolocation) {
    webWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (cancelled) return;
        onUpdate({
          coord: { lat: pos.coords.latitude, lng: pos.coords.longitude },
          speedKmh: Math.max(0, (pos.coords.speed ?? 0) * 3.6),
          heading: pos.coords.heading ?? 0,
          accuracyMeters: pos.coords.accuracy ?? 25,
          timestampMs: pos.timestamp || Date.now(),
        });
      },
      () => onDenied?.(),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 4000 },
    );
  } else {
    onDenied?.();
  }

  return () => {
    cancelled = true;
    if (nativeWatchId) {
      Geolocation.clearWatch({ id: nativeWatchId }).catch(() => undefined);
    }
    if (webWatchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(webWatchId);
    }
  };
}
