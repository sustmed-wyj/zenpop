import type { LatLng, WeatherInfo } from '../types';

const CACHE_TTL_MS = 15 * 60_000;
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

/**
 * Fetches live local weather from Open-Meteo (zero API key, global HTTPS, 15-min cache).
 * Silently returns `null` when offline or timed out.
 */
export async function fetchLiveWeather(coord: LatLng): Promise<WeatherInfo | null> {
  const key = `${coord.lat.toFixed(2)},${coord.lng.toFixed(2)}`;
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.fetchedAtMs < CACHE_TTL_MS) {
    return cached;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 6000);
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coord.lat.toFixed(4)}&longitude=${coord.lng.toFixed(4)}&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m&timezone=auto`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        apparent_temperature?: number;
        weather_code?: number;
        is_day?: number;
        wind_speed_10m?: number;
      };
    };
    const cur = data.current;
    if (!cur || typeof cur.temperature_2m !== 'number') return null;
    const isDay = cur.is_day !== 0;
    const code = Number(cur.weather_code ?? 0);
    const meta = mapWeatherCode(code, isDay);
    const info: WeatherInfo = {
      tempC: Math.round(cur.temperature_2m),
      apparentTempC: Math.round(cur.apparent_temperature ?? cur.temperature_2m),
      weatherCode: code,
      label: meta.label,
      emoji: meta.emoji,
      windKmh: Math.round(cur.wind_speed_10m ?? 0),
      isDay,
      fetchedAtMs: Date.now(),
    };
    weatherCache.set(key, info);
    return info;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}
