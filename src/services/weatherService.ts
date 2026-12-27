import type { LatLng, WeatherInfo } from '../types';

const CACHE_TTL_MS = 20 * 60_000;
const STORAGE_PREFIX = 'zenpop:weather:v2:';
const weatherCache = new Map<string, WeatherInfo>();

/** Maps Open-Meteo WMO weather interpretation codes to Chinese label + universally supported emoji. */
export function mapWeatherCode(code: number, isDay: boolean = true): { label: string; emoji: string } {
  if (code === 0) return { label: isDay ? '晴' : '晴夜', emoji: isDay ? '☀️' : '🌙' };
  if (code === 1 || code === 2) return { label: '多云', emoji: isDay ? '⛅' : '☁️' };
  if (code === 3) return { label: '阴', emoji: '☁️' };
  if (code === 45 || code === 48) return { label: '雾', emoji: '🌫️' };
  if (code >= 51 && code <= 57) return { label: '毛毛雨', emoji: '🌦️' };
  if (code === 61 || code === 80) return { label: '小雨', emoji: '🌧️' };
  if (code === 63 || code === 81) return { label: '中雨', emoji: '🌧️' };
  if (code === 65 || code === 82 || code === 66 || code === 67) return { label: '大雨', emoji: '🌧️' };
  if (code >= 71 && code <= 77) return { label: '下雪', emoji: '❄️' };
  if (code === 85 || code === 86) return { label: '阵雪', emoji: '❄️' };
  if (code >= 95) return { label: '雷阵雨', emoji: '⛈️' };
  return { label: '多云', emoji: isDay ? '⛅' : '☁️' };
}

/** Normalizes wttr.in WWO weather codes into standard Open-Meteo WMO codes. */
export function wttrCodeToWmoCode(wttrCode: number): number {
  if (wttrCode === 113) return 0;
  if (wttrCode === 116) return 2;
  if (wttrCode === 119 || wttrCode === 122) return 3;
  if (wttrCode === 143 || wttrCode === 248 || wttrCode === 260) return 45;
  if (
    wttrCode === 176 ||
    wttrCode === 263 ||
    wttrCode === 266 ||
    wttrCode === 293 ||
    wttrCode === 296 ||
    wttrCode === 353
  ) {
    return 61;
  }
  if (wttrCode === 299 || wttrCode === 302 || wttrCode === 356) return 63;
  if (wttrCode === 305 || wttrCode === 308 || wttrCode === 359) return 65;
  if (
    wttrCode === 200 ||
    wttrCode === 386 ||
    wttrCode === 389 ||
    wttrCode === 392 ||
    wttrCode === 395
  ) {
    return 95;
  }
  if (wttrCode >= 179 && wttrCode <= 377) return 71;
  return 2;
}

/** Maps wttr.in WWO weather codes to our Chinese label + universal emoji. */
export function mapWttrCode(code: number, isDay: boolean = true): { label: string; emoji: string } {
  if (code === 113) return { label: isDay ? '晴' : '晴夜', emoji: isDay ? '☀️' : '🌙' };
  if (code === 116) return { label: '多云', emoji: isDay ? '⛅' : '☁️' };
  if (code === 119 || code === 122) return { label: '阴', emoji: '☁️' };
  if (code === 143 || code === 248 || code === 260) return { label: '雾', emoji: '🌫️' };
  if (code === 176 || code === 263 || code === 266 || code === 293 || code === 296 || code === 353) {
    return { label: '小雨', emoji: '🌧️' };
  }
  if (code === 299 || code === 302 || code === 356) return { label: '中雨', emoji: '🌧️' };
  if (code === 305 || code === 308 || code === 359) return { label: '大雨', emoji: '🌧️' };
  if (code === 200 || code === 386 || code === 389 || code === 392 || code === 395) {
    return { label: '雷阵雨', emoji: '⛈️' };
  }
  if (code >= 179 && code <= 377) return { label: '雨雪', emoji: '❄️' };
  return { label: '多云', emoji: isDay ? '⛅' : '☁️' };
}

function readCached(key: string): WeatherInfo | null {
  const mem = weatherCache.get(key);
  if (mem && Date.now() - mem.fetchedAtMs < CACHE_TTL_MS) return mem;
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherInfo;
    if (parsed && Date.now() - parsed.fetchedAtMs < CACHE_TTL_MS) {
      weatherCache.set(key, parsed);
      return parsed;
    }
  } catch {
    // Ignore storage error
  }
  return null;
}

function saveCached(key: string, info: WeatherInfo): void {
  weatherCache.set(key, info);
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(info));
  } catch {
    // Ignore storage error
  }
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 5500): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/** Coarsen coordinates to 1 decimal place (~11 km city grid) so weather queries never leak exact location. */
export function coarsenWeatherCoord(coord: LatLng): LatLng {
  return {
    lat: Number(coord.lat.toFixed(1)),
    lng: Number(coord.lng.toFixed(1)),
  };
}

/**
 * Fetches live local weather with dual free zero-key providers:
 * 1. Open-Meteo (primary, fast & accurate)
 * 2. wttr.in (automatic fallback if rate-limited or blocked)
 * Always rounds coordinates to city-level (1 decimal, ~11 km) before sending externally.
 * Caches results in memory + localStorage for 20 minutes.
 */
export async function fetchLiveWeather(coord: LatLng): Promise<WeatherInfo | null> {
  const coarse = coarsenWeatherCoord(coord);
  const key = `${coarse.lat.toFixed(1)},${coarse.lng.toFixed(1)}`;
  const cached = readCached(key);
  if (cached) return cached;

  const h = new Date().getHours();
  const isLocalDay = h >= 6 && h < 19;

  // Provider 1: Open-Meteo (city-grid rounded coordinate only)
  const omData = (await fetchJsonWithTimeout(
    `https://api.open-meteo.com/v1/forecast?latitude=${coarse.lat.toFixed(1)}&longitude=${coarse.lng.toFixed(1)}&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m&timezone=auto`,
  )) as {
    current?: {
      temperature_2m?: number;
      apparent_temperature?: number;
      weather_code?: number;
      is_day?: number;
      wind_speed_10m?: number;
    };
  } | null;

  if (omData?.current && typeof omData.current.temperature_2m === 'number') {
    const cur = omData.current;
    const temp = cur.temperature_2m!;
    const isDay = cur.is_day !== 0;
    const code = Number(cur.weather_code ?? 0);
    const meta = mapWeatherCode(code, isDay);
    const info: WeatherInfo = {
      tempC: Math.round(temp),
      apparentTempC: Math.round(cur.apparent_temperature ?? temp),
      weatherCode: code,
      label: meta.label,
      emoji: meta.emoji,
      windKmh: Math.round(cur.wind_speed_10m ?? 0),
      isDay,
      fetchedAtMs: Date.now(),
    };
    saveCached(key, info);
    return info;
  }

  // Provider 2: wttr.in fallback (city-grid rounded coordinate only)
  const wttr = (await fetchJsonWithTimeout(
    `https://wttr.in/${coarse.lat.toFixed(1)},${coarse.lng.toFixed(1)}?format=j1`,
  )) as {
    current_condition?: Array<{
      temp_C?: string;
      FeelsLikeC?: string;
      weatherCode?: string;
      windspeedKmph?: string;
    }>;
  } | null;

  const cc = wttr?.current_condition?.[0];
  if (cc && cc.temp_C !== undefined) {
    const rawCode = Number(cc.weatherCode ?? 116);
    const meta = mapWttrCode(rawCode, isLocalDay);
    const info: WeatherInfo = {
      tempC: Math.round(Number(cc.temp_C)),
      apparentTempC: Math.round(Number(cc.FeelsLikeC ?? cc.temp_C)),
      weatherCode: wttrCodeToWmoCode(rawCode),
      label: meta.label,
      emoji: meta.emoji,
      windKmh: Math.round(Number(cc.windspeedKmph ?? 0)),
      isDay: isLocalDay,
      fetchedAtMs: Date.now(),
    };
    saveCached(key, info);
    return info;
  }

  return null;
}
