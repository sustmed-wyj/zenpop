import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

export async function loadJson<T>(key: string, fallback: T): Promise<T> {
  try {
    let raw: string | null = null;
    if (Capacitor.isNativePlatform()) {
      const res = await Preferences.get({ key });
      raw = res.value;
    } else if (typeof localStorage !== 'undefined') {
      raw = localStorage.getItem(key);
    }
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function saveJson<T>(key: string, value: T): Promise<void> {
  try {
    const raw = JSON.stringify(value);
    if (Capacitor.isNativePlatform()) {
      await Preferences.set({ key, value: raw });
    } else if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, raw);
    }
  } catch {
    // Ignore quota or storage errors
  }
}
