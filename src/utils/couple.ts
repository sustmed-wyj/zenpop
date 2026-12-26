import type { DailyInteractionStats, LatLng, TrackPoint } from '../types';
import { distanceMeters } from './coordTransform';

export const MAX_TRACK_POINTS = 400;
export const TRACK_MIN_DISTANCE_M = 25;
export const TRACK_MIN_INTERVAL_MS = 5 * 60_000;

export function getTodayDateKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Computes inclusive days together from `YYYY-MM-DD` anniversary date.
 * Returns null if date is unset, invalid, or in the future.
 */
export function computeDaysTogether(
  anniversaryDate: string | null,
  nowMs: number = Date.now(),
): number | null {
  if (!anniversaryDate || !/^\d{4}-\d{2}-\d{2}$/.test(anniversaryDate)) {
    return null;
  }
  const [y, m, d] = anniversaryDate.split('-').map(Number);
  const startUtc = Date.UTC(y, m - 1, d);
  const nowDate = new Date(nowMs);
  const todayUtc = Date.UTC(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  const diffDays = Math.floor((todayUtc - startUtc) / 86_400_000);
  if (diffDays < 0) return null;
  return diffDays + 1;
}

/** Appends a GPS point if moved >= 25m or >= 5 minutes since previous point (capped at 400). */
export function appendTrackPoint(
  points: TrackPoint[],
  coord: LatLng,
  speedKmh: number,
  nowMs: number = Date.now(),
): TrackPoint[] {
  if (points.length === 0) {
    return [{ lat: coord.lat, lng: coord.lng, timestampMs: nowMs, speedKmh }];
  }
  const last = points[points.length - 1];
  const dist = distanceMeters(last, coord);
  const elapsed = nowMs - last.timestampMs;
  if (dist < TRACK_MIN_DISTANCE_M && elapsed < TRACK_MIN_INTERVAL_MS) {
    return points;
  }
  const next = [...points, { lat: coord.lat, lng: coord.lng, timestampMs: nowMs, speedKmh }];
  return next.length > MAX_TRACK_POINTS ? next.slice(next.length - MAX_TRACK_POINTS) : next;
}

export function totalTrackDistanceMeters(points: TrackPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += distanceMeters(points[i - 1], points[i]);
  }
  return total;
}

export function createEmptyDailyStats(dateKey: string = getTodayDateKey()): DailyInteractionStats {
  return {
    date: dateKey,
    sentEmojis: 0,
    receivedEmojis: 0,
    sentMessages: 0,
    receivedMessages: 0,
    bumps: 0,
    emojiCounts: {},
  };
}

export function recordDailyInteraction(
  stats: DailyInteractionStats,
  kind: 'sentEmoji' | 'receivedEmoji' | 'sentMsg' | 'receivedMsg' | 'bump',
  emoji?: string,
  nowMs: number = Date.now(),
): DailyInteractionStats {
  const today = getTodayDateKey(nowMs);
  const base = stats.date === today ? stats : createEmptyDailyStats(today);

  if (kind === 'sentEmoji') {
    const emojiCounts = { ...base.emojiCounts };
    if (emoji) emojiCounts[emoji] = (emojiCounts[emoji] ?? 0) + 1;
    return { ...base, sentEmojis: base.sentEmojis + 1, emojiCounts };
  }
  if (kind === 'receivedEmoji') {
    const emojiCounts = { ...base.emojiCounts };
    if (emoji) emojiCounts[emoji] = (emojiCounts[emoji] ?? 0) + 1;
    return { ...base, receivedEmojis: base.receivedEmojis + 1, emojiCounts };
  }
  if (kind === 'sentMsg') {
    return { ...base, sentMessages: base.sentMessages + 1 };
  }
  if (kind === 'receivedMsg') {
    return { ...base, receivedMessages: base.receivedMessages + 1 };
  }
  return { ...base, bumps: base.bumps + 1 };
}

export function getTopEmoji(stats: DailyInteractionStats): { emoji: string; count: number } | null {
  let bestEmoji = '';
  let bestCount = 0;
  for (const [em, count] of Object.entries(stats.emojiCounts)) {
    if (count > bestCount) {
      bestEmoji = em;
      bestCount = count;
    }
  }
  return bestCount > 0 ? { emoji: bestEmoji, count: bestCount } : null;
}

export function formatTimeHm(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function formatMonthDayTime(ms: number): string {
  const d = new Date(ms);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${formatTimeHm(ms)}`;
}
