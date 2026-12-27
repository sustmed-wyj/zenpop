import type { CountdownEvent, CoupleRoomState, VisitedCityRecord } from '../types';

/**
 * Computes how many days remain until a countdown event (0 = today).
 * If `annual` is true and the date has already passed this year, rolls over to next year.
 */
export function computeCountdownDays(
  ev: CountdownEvent,
  nowMs: number = Date.now(),
): number | null {
  if (!ev.date || !/^\d{4}-\d{2}-\d{2}$/.test(ev.date)) return null;
  const [y, m, d] = ev.date.split('-').map(Number);
  const nowDate = new Date(nowMs);
  const todayUtc = Date.UTC(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());

  let targetUtc = Date.UTC(y, m - 1, d);
  if (ev.annual) {
    targetUtc = Date.UTC(nowDate.getFullYear(), m - 1, d);
    if (targetUtc < todayUtc) {
      targetUtc = Date.UTC(nowDate.getFullYear() + 1, m - 1, d);
    }
  }
  const diffDays = Math.floor((targetUtc - todayUtc) / 86_400_000);
  if (diffDays < 0) return null;
  return diffDays;
}

export function pickNearestCountdown(
  countdowns: CountdownEvent[],
  nowMs: number = Date.now(),
): { event: CountdownEvent; daysLeft: number } | null {
  let best: { event: CountdownEvent; daysLeft: number } | null = null;
  for (const ev of countdowns) {
    const daysLeft = computeCountdownDays(ev, nowMs);
    if (daysLeft === null) continue;
    if (!best || daysLeft < best.daysLeft) {
      best = { event: ev, daysLeft };
    }
  }
  return best;
}

function mergeTombstones(
  a?: Record<string, number>,
  b?: Record<string, number>,
): Record<string, number> {
  const out: Record<string, number> = {};
  if (a) {
    for (const [k, v] of Object.entries(a)) {
      if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    }
  }
  if (b) {
    for (const [k, v] of Object.entries(b)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        out[k] = Math.max(out[k] ?? 0, v);
      }
    }
  }
  return out;
}

/**
 * Merges local and remote CoupleRoomState idempotently with tombstone deletion
 * so deleted countdowns or bump memories never resurrect after offline/out-of-order sync.
 */
export function mergeCoupleRoomState(
  local: CoupleRoomState,
  remote: CoupleRoomState,
): CoupleRoomState {
  const newerAnniversary =
    remote.updatedAtMs >= local.updatedAtMs
      ? remote.anniversaryDate ?? local.anniversaryDate
      : local.anniversaryDate ?? remote.anniversaryDate;

  const deletedCountdownIds = mergeTombstones(
    local.deletedCountdownIds,
    remote.deletedCountdownIds,
  );
  const deletedBumpIds = mergeTombstones(
    local.deletedBumpIds,
    remote.deletedBumpIds,
  );

  const countdownMap = new Map(local.countdowns.map((c) => [c.id, c]));
  for (const rc of remote.countdowns) {
    countdownMap.set(rc.id, rc);
  }
  const countdowns = Array.from(countdownMap.values()).filter(
    (c) => !(c.id in deletedCountdownIds),
  );

  const bumpMap = new Map(local.bumpMemories.map((b) => [b.id, b]));
  for (const rb of remote.bumpMemories) {
    bumpMap.set(rb.id, rb);
  }
  const bumpMemories = Array.from(bumpMap.values())
    .filter((b) => !(b.id in deletedBumpIds))
    .sort((a, b) => b.timestampMs - a.timestampMs)
    .slice(0, 40);

  const hangoutMap = new Map(local.hangoutHistory.map((h) => [h.id, h]));
  for (const rh of remote.hangoutHistory) {
    hangoutMap.set(rh.id, rh);
  }
  const hangoutHistory = Array.from(hangoutMap.values())
    .sort((a, b) => b.startedAtMs - a.startedAtMs)
    .slice(0, 40);

  const cityMap = new Map<string, VisitedCityRecord>();
  for (const c of [...local.visitedCities, ...remote.visitedCities]) {
    const existing = cityMap.get(c.cityId);
    if (!existing) {
      cityMap.set(c.cityId, { ...c });
    } else {
      cityMap.set(c.cityId, {
        ...existing,
        visitedByMe: existing.visitedByMe || c.visitedByMe,
        visitedByPartner: existing.visitedByPartner || c.visitedByPartner,
        firstVisitedAtMs: Math.min(existing.firstVisitedAtMs, c.firstVisitedAtMs),
      });
    }
  }

  return {
    anniversaryDate: newerAnniversary,
    countdowns,
    bumpMemories,
    hangoutHistory,
    visitedCities: Array.from(cityMap.values()),
    deletedCountdownIds,
    deletedBumpIds,
    version: Math.max(local.version ?? 0, remote.version ?? 0),
    updatedAtMs: Math.max(local.updatedAtMs, remote.updatedAtMs),
  };
}
