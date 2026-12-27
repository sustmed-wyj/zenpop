import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  computeMidpoint,
  distanceMeters,
  formatDistance,
  formatSpeedLabel,
  gcj02ToWgs84,
  isInChina,
  wgs84ToGcj02,
} from '../coordTransform';
import { detectGeofenceTransitions } from '../geofence';
import { SECRET_ACHIEVEMENTS, unlockAchievementIfNew } from '../achievements';
import { findHangoutCandidate } from '../hangout';
import { toggleWishlistStatus } from '../wishlist';
import { matchChineseCity, mergeVisitedCity } from '../cities';
import { shouldAcceptGpsReading } from '../gpsFilter';
import { buildAmapNavUrls, buildAmapSearchUrls } from '../amapLinks';
import { parseBackup, serializeBackup } from '../backup';
import { checkForAppUpdate, compareVersions } from '../../services/updateService';
import { saveJson } from '../../services/storage';
import { computeCountdownDays, mergeCoupleRoomState, pickNearestCountdown } from '../roomState';
import {
  DEFAULT_PRIVACY_SETTINGS,
  resolvePublishableLocation,
  resolveVisibleLocation,
  sanitizePhotoLocation,
} from '../privacy';
import {
  computeRoomStorageScope,
  roomStorageKey,
} from '../roomStorage';
import {
  BATTERY_BADGE_COLORS,
  contrastRatio,
  getBatteryBadgeColor,
} from '../contrast';
import { buildInviteUrl, decodeInviteCode, encodeInviteCode } from '../invite';
import { buildIosShortcutGuide } from '../iosShortcut';
import { matchSavedPlace, updateStayTracker } from '../places';
import {
  appendTrackPoint,
  computeDaysTogether,
  createEmptyDailyStats,
  recordDailyInteraction,
  totalTrackDistanceMeters,
} from '../couple';
import {
  coarsenWeatherCoord,
  mapWeatherCode,
  wttrCodeToWmoCode,
} from '../../services/weatherService';
import { classifyWeatherFx } from '../../components/WeatherFxOverlay';
import { updateFriendTrails } from '../trails';
import { resamplePolyline, smoothTrailPoints } from '../trailRenderer';
import { findNearbyLandmarks, MAP_LANDMARKS, renderLandmarkSvg } from '../landmarks';
import { curl2D, fbm2D, simplex2D } from '../../trails/noise';
import { evalThinFilmColor } from '../../trails/palettes';
import { buildTrailSamples } from '../../trails/geometry';
import { DEFAULT_TRAIL_PARAMS } from '../../trails/types';
import { PING_AN_ASSET } from '../../landmarks3d/pingAnTower';
import {
  ARCHITECTURAL_ASSETS,
  ARCHITECTURAL_LANDMARK_IDS,
} from '../../landmarks3d/registry';
import { DiscreteMotionEmitter } from '../../motionV4/emitter';
import { DEFAULT_MOTION_V4_PARAMS, resolveAvatarMotionSkin } from '../../motionV4/types';
import { getArchLightingConfig, resolveAutoTimeOfDay } from '../../landmarks3d/lighting';
import { areLodBundlesEqual, selectArchLod } from '../../landmarks3d/customLayer';
import {
  ARCH_VERTEX_STRIDE_FLOATS,
  type ArchStyleId,
  type ArchTimeOfDay,
} from '../../landmarks3d/types';
import { deriveTrailPalette } from '../../trailsV3/colorSystem';
import {
  buildTrailV3Samples,
  classifyKinematicMode,
  extractContinuousGeoSegment,
} from '../../trailsV3/kinematics';
import { DEFAULT_TRAIL_V3_PARAMS, type GeoTrailPoint } from '../../trailsV3/types';
import { addVisitedPoint, computeFogStats, coordToCellKey } from '../../services/fogOfWar';
import { CITY_PRESETS } from '../../services/simulation';
import {
  buildPresenceHeartbeat,
  buildPublishableLocation,
  DEFAULT_SYNC_CONFIG,
  getSyncStatus,
} from '../../services/syncService';
import type { UserState } from '../../types';

describe('coordTransform', () => {
  it('detects China vs outside China correctly', () => {
    expect(isInChina(31.2304, 121.4737)).toBe(true); // Shanghai
    expect(isInChina(35.6762, 139.6503)).toBe(false); // Tokyo
    expect(isInChina(40.7128, -74.006)).toBe(false); // New York
  });

  it('round-trips WGS-84 <-> GCJ-02 within 5 meters in China', () => {
    const shanghai = { lat: 31.2304, lng: 121.4737 };
    const gcj = wgs84ToGcj02(shanghai.lat, shanghai.lng);
    expect(distanceMeters(shanghai, gcj)).toBeGreaterThan(200);
    const back = gcj02ToWgs84(gcj.lat, gcj.lng);
    expect(distanceMeters(shanghai, back)).toBeLessThan(5);
  });

  it('computes accurate great-circle distance and formats nicely', () => {
    const a = { lat: 31.2304, lng: 121.4737 };
    const b = { lat: 31.2394, lng: 121.4737 }; // ~1km north
    const d = distanceMeters(a, b);
    expect(d).toBeGreaterThan(990);
    expect(d).toBeLessThan(1010);
    expect(formatDistance(420)).toBe('420m');
    expect(formatDistance(2450)).toBe('2.5km');
    expect(formatSpeedLabel(0.4).label).toBe('静止');
    expect(formatSpeedLabel(4.5).label).toBe('步行');
    expect(formatSpeedLabel(18).label).toBe('骑行');
    expect(formatSpeedLabel(45).label).toBe('驾车');
  });
});

describe('privacy Ghost Mode', () => {
  const real = { lat: 31.2304, lng: 121.4737 };

  it('returns exact coordinate in precise mode', () => {
    const res = resolveVisibleLocation(real, DEFAULT_PRIVACY_SETTINGS);
    expect(res.mode).toBe('precise');
    expect(res.coord).toEqual(real);
    expect(res.blurRadiusMeters).toBe(0);
    expect(res.isFrozen).toBe(false);
  });

  it('keeps blurred offset strictly inside blur radius and deterministic per window', () => {
    const settings = {
      ...DEFAULT_PRIVACY_SETTINGS,
      globalMode: 'blurred' as const,
      blurRadiusMeters: 1000 as const,
    };
    const r1 = resolveVisibleLocation(real, settings, 'aze', 1_700_000_000_000);
    const r2 = resolveVisibleLocation(real, settings, 'aze', 1_700_000_010_000);
    expect(r1.mode).toBe('blurred');
    expect(r1.coord).toEqual(r2.coord);
    const d = distanceMeters(real, r1.coord);
    expect(d).toBeGreaterThan(100);
    expect(d).toBeLessThan(600);
  });

  it('enforces uniform room-level privacy (ignores legacy perFriendOverrides)', () => {
    const frozenAt = { lat: 31.24, lng: 121.49 };
    const settings = {
      ...DEFAULT_PRIVACY_SETTINGS,
      shareStatus: 'frozen' as const,
      globalMode: 'frozen' as const,
      frozenCoord: frozenAt,
      perFriendOverrides: {
        tangtang: 'precise' as const,
      },
    };
    const globalView = resolveVisibleLocation(real, settings, 'aze');
    expect(globalView.isFrozen).toBe(true);
    expect(globalView.coord).toEqual(frozenAt);

    const friendView = resolveVisibleLocation(real, settings, 'tangtang');
    expect(friendView.mode).toBe('frozen');
    expect(friendView.coord).toEqual(frozenAt);
  });

  it('refuses outbound coordinates when shareStatus is off or frozen lacks anchor', () => {
    const offRes = resolvePublishableLocation(real, {
      ...DEFAULT_PRIVACY_SETTINGS,
      shareStatus: 'off',
    });
    expect(offRes.canPublishCoord).toBe(false);
    expect(offRes.coord).toBeNull();

    const unanchoredFrozen = resolvePublishableLocation(real, {
      ...DEFAULT_PRIVACY_SETTINGS,
      shareStatus: 'frozen',
      globalMode: 'frozen',
      frozenCoord: null,
    });
    expect(unanchoredFrozen.canPublishCoord).toBe(false);
    expect(unanchoredFrozen.coord).toBeNull();
  });
});

describe('fogOfWar', () => {
  it('deduplicates nearby points inside the same cell and computes stats', () => {
    let cells = {};
    const p1 = { lat: 31.2304, lng: 121.4737 };
    const p2 = { lat: 31.23042, lng: 121.47371 };
    const p3 = { lat: 31.232, lng: 121.476 };

    const r1 = addVisitedPoint(cells, p1, 100);
    expect(r1.added).toBe(true);
    cells = r1.cells;

    const r2 = addVisitedPoint(cells, p2, 200);
    expect(coordToCellKey(p1)).toBe(coordToCellKey(p2));
    expect(r2.added).toBe(false);

    const r3 = addVisitedPoint(cells, p3, 300);
    expect(r3.added).toBe(true);

    const stats = computeFogStats(r3.cells, CITY_PRESETS[0]);
    expect(stats.unlockedCells).toBe(2);
    expect(stats.areaKm2).toBeGreaterThanOrEqual(0);
    expect(stats.cityName).toBe('上海');
  });
});

describe('invite codes', () => {
  it('round-trips local-room and supabase invite codes and full URLs', () => {
    const local = encodeInviteCode({ transport: 'local-room', roomCode: 'love520' });
    expect(decodeInviteCode(local)).toEqual({
      transport: 'local-room',
      roomCode: 'love520',
    });

    const supaUrl = buildInviteUrl({
      transport: 'supabase',
      roomCode: 'couple99',
      supabaseUrl: 'https://demo.supabase.co',
      supabaseAnonKey: 'anon-key-123',
    });
    expect(supaUrl).toContain('?invite=');
    expect(decodeInviteCode(supaUrl)).toEqual({
      transport: 'supabase',
      roomCode: 'couple99',
      supabaseUrl: 'https://demo.supabase.co',
      supabaseAnonKey: 'anon-key-123',
    });
  });

  it('rejects invalid or incomplete invite payloads', () => {
    expect(decodeInviteCode('')).toBeNull();
    expect(decodeInviteCode('hello')).toBeNull();
    expect(decodeInviteCode('ZENPOP:not-valid-base64!!!')).toBeNull();
    const incomplete = encodeInviteCode({ transport: 'supabase', roomCode: 'only-room' });
    expect(decodeInviteCode(incomplete)).toBeNull();
  });
});

describe('buildPublishableLocation privacy enforcement', () => {
  const user: UserState = {
    id: 'u1',
    name: '阿明',
    emoji: '😎',
    avatarUrl: null,
    colorFrom: '#6366f1',
    colorTo: '#ec4899',
    coord: { lat: 31.2304, lng: 121.4737 },
    speedKmh: 28,
    heading: 90,
    battery: 80,
    isCharging: false,
    isRealGps: true,
    gpsStatus: 'real',
    accuracyMeters: 10,
    lastUpdatedMs: 1_700_000_000_000,
    capturedAtMs: 1_700_000_000_000,
    locationSource: 'gps',
    placeName: '家',
    placeEmoji: '🏠',
    stayStartMs: 1_699_999_000_000,
    statusBubble: '想你了 💕',
    statusBubbleExpiresAt: 1_700_001_000_000,
  };

  const activePrecisePrivacy = {
    ...DEFAULT_PRIVACY_SETTINGS,
    shareStatus: 'precise' as const,
  };

  it('preserves null battery and matched saved place in precise mode', () => {
    const snap = buildPublishableLocation(
      'love520',
      { ...user, battery: null },
      activePrecisePrivacy,
      1_700_000_000_500,
    );
    expect(snap.battery).toBeNull();
    expect(snap.placeName).toBe('家');
    expect(snap.placeEmoji).toBe('🏠');
    expect(snap.stayStartMs).toBe(1_699_999_000_000);
    expect(snap.capturedAtMs).toBe(1_700_000_000_000);
  });

  it('strips exact speed and offsets coord in blurred mode before publishing', () => {
    const snap = buildPublishableLocation(
      'love520',
      user,
      {
        ...DEFAULT_PRIVACY_SETTINGS,
        shareStatus: 'blurred',
        globalMode: 'blurred',
        blurRadiusMeters: 1000,
      },
      1_700_000_000_500,
    );
    expect(snap.privacyMode).toBe('blurred');
    expect(snap.blurRadiusMeters).toBe(1000);
    expect(snap.speedKmh).toBe(0);
    expect(snap.coord).not.toBeNull();
    expect(snap.coord).not.toEqual(user.coord);
    expect(distanceMeters(user.coord, snap.coord!)).toBeLessThan(600);
    expect(snap.statusBubble).toBe('想你了 💕');
    expect(snap.placeName).toBe('附近区域');
  });

  it('locks coord to frozen point and zeroes speed in frozen mode', () => {
    const frozenCoord = { lat: 31.245, lng: 121.488 };
    const snap = buildPublishableLocation(
      'love520',
      user,
      {
        ...DEFAULT_PRIVACY_SETTINGS,
        shareStatus: 'frozen',
        globalMode: 'frozen',
        frozenCoord,
      },
      1_700_000_000_500,
    );
    expect(snap.privacyMode).toBe('frozen');
    expect(snap.coord).toEqual(frozenCoord);
    expect(snap.speedKmh).toBe(0);
  });

  it('blocks demo coordinates and keeps capturedAtMs unchanged on heartbeats', () => {
    const demoSnap = buildPublishableLocation(
      'love520',
      { ...user, locationSource: 'demo', capturedAtMs: null },
      activePrecisePrivacy,
      1_700_000_000_500,
    );
    expect(demoSnap.coord).toBeNull();
    expect(demoSnap.shareStatus).toBe('off');
    expect(demoSnap.capturedAtMs).toBeNull();

    const realSnap = buildPublishableLocation(
      'love520',
      user,
      activePrecisePrivacy,
      1_700_000_000_500,
    );
    const hb = buildPresenceHeartbeat(realSnap, 1_700_003_600_500);
    expect(hb.capturedAtMs).toBe(1_700_000_000_000);
    expect(hb.presenceAtMs).toBe(1_700_003_600_500);
    expect(hb.sentAtMs).toBe(1_700_003_600_500);
  });
});

describe('buildIosShortcutGuide', () => {
  it('marks guide as not ready when supabase credentials are missing', () => {
    const g = buildIosShortcutGuide(
      {
        enabled: false,
        transport: 'off',
        showDemoFriends: true,
        supabaseUrl: '',
        supabaseAnonKey: '',
        roomCode: '',
        displayName: '我',
      },
      { id: 'u1', name: '宝贝', emoji: '🥰', colorFrom: '#ec4899', colorTo: '#8b5cf6' },
    );
    expect(g.ready).toBe(false);
    expect(g.headers.Prefer).toBe('resolution=merge-duplicates');
  });

  it('builds valid endpoint, headers, and JSON template when configured', () => {
    const g = buildIosShortcutGuide(
      {
        enabled: true,
        transport: 'supabase',
        showDemoFriends: false,
        supabaseUrl: 'https://demo.supabase.co/',
        supabaseAnonKey: 'anon-xyz',
        roomCode: 'love520',
        displayName: '宝贝',
      },
      { id: 'iphone_1', name: '宝贝', emoji: '🥰', colorFrom: '#ec4899', colorTo: '#8b5cf6' },
    );
    expect(g.ready).toBe(true);
    expect(g.endpointUrl).toBe('https://demo.supabase.co/rest/v1/user_locations?on_conflict=room_code,user_id');
    expect(g.headers.apikey).toBe('anon-xyz');
    expect(g.headers.Authorization).toBe('Bearer anon-xyz');
    const parsed = JSON.parse(g.jsonTemplate);
    expect(parsed.room_code).toBe('love520');
    expect(parsed.user_id).toBe('iphone_1');
    expect(parsed.display_name).toBe('宝贝');
  });
});

describe('saved places and stay tracker', () => {
  const home = {
    id: 'home',
    name: '家',
    emoji: '🏠',
    coord: { lat: 31.2304, lng: 121.4737 },
    radiusMeters: 120,
  };

  it('matches closest saved place within radius and ignores far coords', () => {
    expect(matchSavedPlace({ lat: 31.2308, lng: 121.4739 }, [home])?.name).toBe('家');
    expect(matchSavedPlace({ lat: 31.24, lng: 121.49 }, [home])).toBeNull();
  });

  it('keeps stayStartMs when within 80m and resets when leaving', () => {
    const stay = updateStayTracker(home.coord, 1000, { lat: 31.2306, lng: 121.4738 }, 5000);
    expect(stay.changed).toBe(false);
    expect(stay.stayStartMs).toBe(1000);

    const moved = updateStayTracker(home.coord, 1000, { lat: 31.233, lng: 121.476 }, 9000);
    expect(moved.changed).toBe(true);
    expect(moved.stayStartMs).toBe(9000);
  });
});

describe('couple features & weather', () => {
  it('computes inclusive days together accurately', () => {
    const now = new Date(2026, 11, 27, 12, 0).getTime();
    expect(computeDaysTogether('2026-12-27', now)).toBe(1);
    expect(computeDaysTogether('2026-12-20', now)).toBe(8);
    expect(computeDaysTogether('2027-01-01', now)).toBeNull();
    expect(computeDaysTogether(null, now)).toBeNull();
  });

  it('appends track points only when moving >= 25m or after 5 minutes', () => {
    const p1 = { lat: 31.2304, lng: 121.4737 };
    let pts = appendTrackPoint([], p1, 0, 1000);
    expect(pts).toHaveLength(1);
    pts = appendTrackPoint(pts, { lat: 31.23042, lng: 121.47372 }, 0, 5000);
    expect(pts).toHaveLength(1);
    pts = appendTrackPoint(pts, { lat: 31.231, lng: 121.4737 }, 12, 10_000);
    expect(pts).toHaveLength(2);
    expect(totalTrackDistanceMeters(pts)).toBeGreaterThan(60);
  });

  it('records daily interaction counts and maps WMO weather codes', () => {
    let stats = createEmptyDailyStats('2026-12-27');
    stats = recordDailyInteraction(stats, 'sentEmoji', '❤️', new Date(2026, 11, 27, 10).getTime());
    stats = recordDailyInteraction(stats, 'receivedMsg', undefined, new Date(2026, 11, 27, 10).getTime());
    stats = recordDailyInteraction(stats, 'bump', undefined, new Date(2026, 11, 27, 10).getTime());
    expect(stats.sentEmojis).toBe(1);
    expect(stats.receivedMessages).toBe(1);
    expect(stats.bumps).toBe(1);
    expect(stats.emojiCounts['❤️']).toBe(1);

    expect(mapWeatherCode(0, true)).toEqual({ label: '晴', emoji: '☀️' });
    expect(mapWeatherCode(0, false)).toEqual({ label: '晴夜', emoji: '🌙' });
    expect(mapWeatherCode(61, true).label).toBe('小雨');
    expect(mapWeatherCode(95, true).label).toBe('雷阵雨');
  });
});

describe('midpoint, geofence & hidden secret achievements', () => {
  it('computes symmetric geographic midpoint between two coordinates', () => {
    const a = { lat: 31.2304, lng: 121.4737 };
    const b = { lat: 31.2504, lng: 121.4937 };
    const mid = computeMidpoint(a, b);
    const dA = distanceMeters(a, mid);
    const dB = distanceMeters(b, mid);
    expect(Math.abs(dA - dB)).toBeLessThan(1);
    expect(mid.lat).toBeGreaterThan(a.lat);
    expect(mid.lat).toBeLessThan(b.lat);
  });

  it('detects arrival, departure, and 500m proximity transitions cleanly', () => {
    const me = { lat: 31.2304, lng: 121.4737 };
    const basePeer = {
      id: 'p1',
      name: 'vvJiing',
      emoji: '🥰',
      colorFrom: '#ec4899',
      colorTo: '#8b5cf6',
      coord: { lat: 31.2404, lng: 121.4737 }, // ~1.1km away
      speedKmh: 0,
      heading: 0,
      battery: null,
      isCharging: false,
      placeName: '实时在线',
      placeEmoji: '📍',
      stayStartMs: 0,
      isMoving: false,
      statusBubble: '',
      statusBubbleExpiresAt: 0,
      lastUpdatedMs: 1000,
      waypoints: [],
      waypointIndex: 0,
      waypointProgress: 0,
      baseSpeedKmh: 0,
      activityType: 'stay' as const,
      unreadCount: 0,
      isRealFriend: true,
      privacyMode: 'precise' as const,
    };

    const arrivedAlerts = detectGeofenceTransitions(
      [basePeer],
      [{ ...basePeer, placeName: '家', placeEmoji: '🏠', coord: { lat: 31.232, lng: 121.4737 } }],
      me,
      2000,
    );
    expect(arrivedAlerts.some((a) => a.message.includes('安全到家'))).toBe(true);
    expect(arrivedAlerts.some((a) => a.message.includes('正在靠近你'))).toBe(true);

    const departedAlerts = detectGeofenceTransitions(
      [{ ...basePeer, placeName: '公司', placeEmoji: '💼' }],
      [{ ...basePeer, placeName: '实时在线', placeEmoji: '📍' }],
      me,
      3000,
    );
    expect(departedAlerts.some((a) => a.message.includes('已离开「公司」'))).toBe(true);

    // Privacy-blurred peer should not emit geofence alerts
    const blurredAlerts = detectGeofenceTransitions(
      [basePeer],
      [{ ...basePeer, placeName: '家', placeEmoji: '🏠', privacyMode: 'blurred' as const }],
      me,
      4000,
    );
    expect(blurredAlerts).toHaveLength(0);
  });

  it('defines 10 hidden secret achievements and unlocks idempotently', () => {
    expect(SECRET_ACHIEVEMENTS).toHaveLength(10);
    const r1 = unlockAchievementIfNew([], 'goodnight', 12345);
    expect(r1.newlyUnlocked?.title).toBe('晚安守护者');
    expect(r1.next).toEqual([{ id: 'goodnight', unlockedAtMs: 12345 }]);

    const r2 = unlockAchievementIfNew(r1.next, 'goodnight', 99999);
    expect(r2.newlyUnlocked).toBeNull();
    expect(r2.next).toHaveLength(1);

    const r3 = unlockAchievementIfNew(r1.next, 'does_not_exist', 99999);
    expect(r3.newlyUnlocked).toBeNull();
  });
});

describe('hangout, wishlist & visited cities', () => {
  it('applies 80m enter / 120m exit hysteresis and skips blurred peers', () => {
    const me = { lat: 31.2304, lng: 121.4737 };
    const mkPeer = (lat: number, privacyMode: 'precise' | 'blurred' | 'frozen' = 'precise') => ({
      id: 'p1',
      name: 'vvJiing',
      emoji: '🥰',
      colorFrom: '#ec4899',
      colorTo: '#8b5cf6',
      coord: { lat, lng: 121.4737 },
      speedKmh: 0,
      heading: 0,
      battery: null,
      isCharging: false,
      placeName: '',
      placeEmoji: '',
      stayStartMs: 0,
      isMoving: false,
      statusBubble: '',
      statusBubbleExpiresAt: 0,
      lastUpdatedMs: 1000,
      waypoints: [],
      waypointIndex: 0,
      waypointProgress: 0,
      baseSpeedKmh: 0,
      activityType: 'stay' as const,
      unreadCount: 0,
      isRealFriend: true,
      isOnline: true,
      privacyMode,
    });

    // ~55m -> enters hangout
    expect(findHangoutCandidate(me, [mkPeer(31.2309)], null)?.friend.id).toBe('p1');
    // ~100m -> does not enter, but stays if already active
    expect(findHangoutCandidate(me, [mkPeer(31.2313)], null)).toBeNull();
    expect(findHangoutCandidate(me, [mkPeer(31.2313)], 'p1')?.friend.id).toBe('p1');
    // ~165m -> exits even when active
    expect(findHangoutCandidate(me, [mkPeer(31.2319)], 'p1')).toBeNull();
    // blurred -> ignored
    expect(findHangoutCandidate(me, [mkPeer(31.2305, 'blurred')], null)).toBeNull();
  });

  it('toggles wishlist pin status between want and visited', () => {
    const pin = {
      id: 'w1',
      roomCode: 'love520',
      title: '街角糖水铺',
      category: 'food' as const,
      emoji: '🍜',
      note: '双皮奶',
      coord: { lat: 31.23, lng: 121.47 },
      status: 'want' as const,
      createdBy: 'wonggin',
      createdAtMs: 100,
      visitedAtMs: null,
    };
    const visited = toggleWishlistStatus(pin, 5000);
    expect(visited.status).toBe('visited');
    expect(visited.visitedAtMs).toBe(5000);
    const back = toggleWishlistStatus(visited, 9000);
    expect(back.status).toBe('want');
    expect(back.visitedAtMs).toBeNull();
  });

  it('matches major Chinese cities and merges solo/shared visited state', () => {
    expect(matchChineseCity({ lat: 31.2304, lng: 121.4737 })?.name).toBe('上海');
    expect(matchChineseCity({ lat: 35.6762, lng: 139.6503 })).toBeNull();

    const r1 = mergeVisitedCity([], { lat: 31.2304, lng: 121.4737 }, 'me', 1000);
    expect(r1.changed).toBe(true);
    expect(r1.next[0].visitedByMe).toBe(true);
    expect(r1.next[0].visitedByPartner).toBe(false);

    const r2 = mergeVisitedCity(r1.next, { lat: 31.235, lng: 121.48 }, 'partner', 2000);
    expect(r2.changed).toBe(true);
    expect(r2.next[0].visitedByMe).toBe(true);
    expect(r2.next[0].visitedByPartner).toBe(true);

    const r3 = mergeVisitedCity(r2.next, { lat: 31.235, lng: 121.48 }, 'me', 3000);
    expect(r3.changed).toBe(false);
  });
});

describe('GPS filter, Amap URLs, backup & version compare', () => {
  it('filters coarse indoor GPS drift and impossible jumps while accepting cold-start', () => {
    const base = { lat: 31.2304, lng: 121.4737 };
    expect(
      shouldAcceptGpsReading(null, { coord: base, accuracyMeters: 150, timestampMs: 1000 }),
    ).toBe(true);
    expect(
      shouldAcceptGpsReading(
        { coord: base, timestampMs: 1000 },
        { coord: base, accuracyMeters: 120, timestampMs: 5000 },
      ),
    ).toBe(false);
    expect(
      shouldAcceptGpsReading(
        { coord: base, timestampMs: 1000 },
        { coord: { lat: 31.25, lng: 121.49 }, accuracyMeters: 45, timestampMs: 4000 },
      ),
    ).toBe(false);
    expect(
      shouldAcceptGpsReading(
        { coord: base, timestampMs: 1000 },
        { coord: { lat: 31.2308, lng: 121.474 }, accuracyMeters: 18, timestampMs: 6000 },
      ),
    ).toBe(true);
  });

  it('builds GCJ-02 Amap search and navigation deep links for Android, iOS, and Web', () => {
    const wgs = { lat: 31.2304, lng: 121.4737 };
    const search = buildAmapSearchUrls(wgs, '咖啡奶茶');
    expect(search.androidUrl).toContain('androidamap://arroundpoi?');
    expect(search.iosUrl).toContain('iosamap://poi?');
    expect(search.webUrl).toContain('https://uri.amap.com/search?');

    const nav = buildAmapNavUrls(wgs, '外滩');
    expect(nav.androidUrl).toContain('androidamap://route/plan/');
    expect(nav.iosUrl).toContain('iosamap://path?');
    expect(nav.webUrl).toContain('https://uri.amap.com/navigation?');
  });

  it('round-trips ZenPop backup JSON and rejects invalid payloads', () => {
    const raw = serializeBackup(
      {
        coupleSettings: { anniversaryDate: '2025-12-27' },
        fogCells: {},
        savedPlaces: [],
        bumpMemories: [],
        hangoutHistory: [],
        visitedCities: [],
        wishlistPins: [],
        unlockedAchievements: [{ id: 'goodnight', unlockedAtMs: 100 }],
        photoMoments: [],
      },
      999,
    );
    const parsed = parseBackup(raw);
    expect(parsed?.app).toBe('ZenPop');
    expect(parsed?.version).toBe(1);
    expect(parsed?.coupleSettings.anniversaryDate).toBe('2025-12-27');
    expect(parsed?.unlockedAchievements).toHaveLength(1);

    expect(parseBackup('not json')).toBeNull();
    expect(parseBackup('{"app":"Other","version":1}')).toBeNull();
  });

  it('compares semantic versions accurately', () => {
    expect(compareVersions('1.2.0', '1.1.9')).toBe(1);
    expect(compareVersions('v1.2.0', '1.2.0')).toBe(0);
    expect(compareVersions('1.2.0', '1.3.0')).toBe(-1);
    expect(compareVersions('1.10.0', '1.2.0')).toBe(1);
  });
});

describe('countdowns & couple room state merge', () => {
  it('computes countdown days including today and annual rollover', () => {
    const now = new Date(2026, 11, 27, 10, 0).getTime();
    expect(computeCountdownDays({ id: '1', title: '今天', date: '2026-12-27', emoji: '🎉' }, now)).toBe(0);
    expect(computeCountdownDays({ id: '2', title: '元旦', date: '2027-01-01', emoji: '✨' }, now)).toBe(5);
    expect(computeCountdownDays({ id: '3', title: '过去', date: '2026-12-01', emoji: '📅' }, now)).toBeNull();
    // Annual birthday already passed in 2026 -> rolls over to 2027-05-01
    const rolled = computeCountdownDays(
      { id: '4', title: '生日', date: '2000-05-01', emoji: '🎂', annual: true },
      now,
    );
    expect(rolled).toBeGreaterThan(100);
    expect(rolled).toBeLessThan(130);

    const nearest = pickNearestCountdown(
      [
        { id: 'a', title: '旅行', date: '2027-02-01', emoji: '✈️' },
        { id: 'b', title: '见面', date: '2026-12-30', emoji: '💕' },
      ],
      now,
    );
    expect(nearest?.event.id).toBe('b');
    expect(nearest?.daysLeft).toBe(3);
  });

  it('merges local and remote CoupleRoomState idempotently', () => {
    const local = {
      anniversaryDate: null,
      countdowns: [{ id: 'c1', title: '见面', date: '2027-01-01', emoji: '💕' }],
      bumpMemories: [],
      hangoutHistory: [],
      visitedCities: [
        {
          cityId: 'shanghai',
          cityName: '上海',
          province: '上海',
          emoji: '🌆',
          visitedByMe: true,
          visitedByPartner: false,
          firstVisitedAtMs: 1000,
        },
      ],
      updatedAtMs: 1000,
    };
    const remote = {
      anniversaryDate: '2025-12-27',
      countdowns: [{ id: 'c2', title: '生日', date: '2000-05-01', emoji: '🎂', annual: true }],
      bumpMemories: [],
      hangoutHistory: [],
      visitedCities: [
        {
          cityId: 'shanghai',
          cityName: '上海',
          province: '上海',
          emoji: '🌆',
          visitedByMe: false,
          visitedByPartner: true,
          firstVisitedAtMs: 500,
        },
      ],
      updatedAtMs: 2000,
    };
    const merged = mergeCoupleRoomState(local, remote);
    expect(merged.anniversaryDate).toBe('2025-12-27');
    expect(merged.countdowns).toHaveLength(2);
    expect(merged.visitedCities[0].visitedByMe).toBe(true);
    expect(merged.visitedCities[0].visitedByPartner).toBe(true);
    expect(merged.visitedCities[0].firstVisitedAtMs).toBe(500);
  });
});

describe('weather code normalization & motion trails', () => {
  it('normalizes wttr.in clear code 113 to WMO 0 so clear nights show stars, never storm', () => {
    expect(wttrCodeToWmoCode(113)).toBe(0);
    expect(wttrCodeToWmoCode(200)).toBe(95);
    expect(
      classifyWeatherFx({
        tempC: -2,
        apparentTempC: -4,
        weatherCode: 113, // legacy cached raw wttr.in code
        label: '晴夜',
        emoji: '🌙',
        windKmh: 5,
        isDay: false,
        fetchedAtMs: 0,
      }),
    ).toBe('stars');
    expect(
      classifyWeatherFx({
        tempC: 24,
        apparentTempC: 24,
        weatherCode: 0,
        label: '晴',
        emoji: '☀️',
        windKmh: 5,
        isDay: true,
        fetchedAtMs: 0,
      }),
    ).toBe('none');
    expect(
      classifyWeatherFx({
        tempC: 20,
        apparentTempC: 20,
        weatherCode: 95,
        label: '雷阵雨',
        emoji: '⛈️',
        windKmh: 20,
        isDay: false,
        fetchedAtMs: 0,
      }),
    ).toBe('storm');
  });

  it('records moving trails and clears stopped/stale points', () => {
    const base = {
      id: 'f1',
      name: '糖糖',
      emoji: '🐱',
      colorFrom: '#f472b6',
      colorTo: '#a855f7',
      coord: { lat: 31.23, lng: 121.47 },
      speedKmh: 15,
      heading: 0,
      battery: 90,
      isCharging: false,
      placeName: '',
      placeEmoji: '',
      stayStartMs: 0,
      isMoving: true,
      statusBubble: '',
      statusBubbleExpiresAt: 0,
      lastUpdatedMs: 0,
      waypoints: [],
      waypointIndex: 0,
      waypointProgress: 0,
      baseSpeedKmh: 15,
      activityType: 'bike' as const,
      unreadCount: 0,
    };
    let trails = updateFriendTrails({}, [base], 1000);
    expect(trails.f1).toHaveLength(1);
    trails = updateFriendTrails(
      trails,
      [{ ...base, coord: { lat: 31.2305, lng: 121.47 } }],
      2000,
    );
    expect(trails.f1).toHaveLength(2);
    // City switch / teleport > 1500m resets trail cleanly
    trails = updateFriendTrails(
      trails,
      [{ ...base, coord: { lat: 22.5431, lng: 114.0579 } }],
      3000,
    );
    expect(trails.f1).toHaveLength(1);
    // Stopped beyond 6s clears trail
    trails = updateFriendTrails(
      trails,
      [{ ...base, speedKmh: 0, coord: { lat: 31.2305, lng: 121.47 } }],
      20_000,
    );
    expect(trails.f1).toBeUndefined();
  });

  it('smooths screen-space route points gently without moving endpoints', () => {
    const line = [
      { x: 0, y: 0 },
      { x: 20, y: 20 },
      { x: 40, y: 0 },
    ];
    const smoothed = smoothTrailPoints(line);
    expect(smoothed).toHaveLength(3);
    expect(smoothed[0]).toEqual({ x: 0, y: 0 });
    expect(smoothed[1]).toEqual({ x: 20, y: 10 });
    expect(smoothed[2]).toEqual({ x: 40, y: 0 });
    expect(resamplePolyline([{ x: 0, y: 0 }, { x: 40, y: 0 }], 10).length).toBeGreaterThanOrEqual(5);
  });
});

describe('miniature landmarks & universities', () => {
  it('includes 33 landmarks including the 4 requested universities and iconic skyline towers', () => {
    expect(MAP_LANDMARKS).toHaveLength(33);
    const names = MAP_LANDMARKS.map((l) => l.name);
    expect(names).toContain('东方明珠塔');
    expect(names).toContain('广州塔');
    expect(names).toContain('山西大学');
    expect(names).toContain('南方科技大学');
    expect(names).toContain('福建医科大学');
    expect(names).toContain('集美大学');
    for (const lm of MAP_LANDMARKS) {
      expect(renderLandmarkSvg(lm.artId)).toContain('<svg');
    }
  });

  it('detects landmarks within 300m for automatic check-in', () => {
    const nearPearl = findNearbyLandmarks({ lat: 31.242, lng: 121.4953 }, 300);
    expect(nearPearl.some((l) => l.name === '东方明珠塔')).toBe(true);
    const nearSxs = findNearbyLandmarks({ lat: 37.8002, lng: 112.5818 }, 300);
    expect(nearSxs.some((l) => l.name === '山西大学')).toBe(true);
    expect(findNearbyLandmarks({ lat: 31.2304, lng: 121.4737 }, 300)).toHaveLength(0);
  });
});

describe('generative art trail math & geometry', () => {
  it('evaluates deterministic continuous simplex/fbm/curl noise', () => {
    const a = simplex2D(1.23, 4.56);
    const b = simplex2D(1.23, 4.56);
    expect(a).toBe(b);
    expect(Math.abs(fbm2D(2.1, 0.7))).toBeLessThanOrEqual(1.1);
    const c = curl2D(0.5, 1.2);
    expect(Number.isFinite(c.x)).toBe(true);
    expect(Number.isFinite(c.y)).toBe(true);
  });

  it('computes bounded pearlescent thin-film interference RGB for dark and light maps', () => {
    const dark = evalThinFilmColor(410, 0.7, 0.9, true);
    const light = evalThinFilmColor(410, 0.7, 0.9, false);
    for (const ch of [...dark, ...light]) {
      expect(ch).toBeGreaterThanOrEqual(0);
      expect(ch).toBeLessThanOrEqual(1);
    }
    expect(dark).not.toEqual(light);
  });

  it('builds variable-width samples with curvature and dissolves cleanly when stopped', () => {
    const curve = [
      { x: 0, y: 0 },
      { x: 40, y: -30 },
      { x: 90, y: 20 },
      { x: 150, y: -15 },
    ];
    const moving = buildTrailSamples('u1', curve, 90, 22, 0, 1.0, DEFAULT_TRAIL_PARAMS);
    expect(moving.length).toBeGreaterThan(8);
    expect(moving.some((s) => Math.abs(s.curvature) > 0.001)).toBe(true);
    expect(moving[moving.length - 1].u).toBeCloseTo(1, 2);

    const midFade = buildTrailSamples('u1', curve, 90, 0, 2.0, 1.0, DEFAULT_TRAIL_PARAMS);
    expect(midFade.length).toBeGreaterThan(0);
    expect(midFade[0].alpha).toBeLessThan(moving[moving.length - 1].alpha);

    const gone = buildTrailSamples('u1', curve, 90, 0, 5.0, 1.0, DEFAULT_TRAIL_PARAMS);
    expect(gone).toHaveLength(0);
  });
});

describe('3D architectural landmarks (Ping An Finance Centre)', () => {
  it('generates valid indexed WebGL1 meshes with escalating LOD detail and exact 599.1m height', () => {
    const far = PING_AN_ASSET.buildLod('far');
    const mid = PING_AN_ASSET.buildLod('mid');
    const near = PING_AN_ASSET.buildLod('near');

    expect(far.solid.triangleCount).toBeGreaterThan(20);
    expect(mid.solid.triangleCount).toBeGreaterThan(far.solid.triangleCount);
    expect(near.solid.triangleCount).toBeGreaterThan(mid.solid.triangleCount);

    let maxZ = -Infinity;
    for (const bundle of [far, mid, near]) {
      expect(bundle.solid.vertexCount).toBeLessThan(65535);
      for (let i = 0; i < bundle.solid.indices.length; i++) {
        expect(bundle.solid.indices[i]).toBeLessThan(bundle.solid.vertexCount);
      }
      for (let v = 0; v < bundle.solid.vertexCount; v++) {
        const off = v * ARCH_VERTEX_STRIDE_FLOATS;
        const z = bundle.solid.vertices[off + 2];
        if (z > maxZ) maxZ = z;
        const nx = bundle.solid.vertices[off + 3];
        const ny = bundle.solid.vertices[off + 4];
        const nz = bundle.solid.vertices[off + 5];
        const nLen = Math.hypot(nx, ny, nz);
        expect(nLen).toBeGreaterThan(0.95);
        expect(nLen).toBeLessThan(1.05);
      }
    }
    expect(maxZ).toBeCloseTo(599.1, 1);

    expect(selectArchLod(11.0)).toBe('far');
    expect(selectArchLod(13.5)).toBe('mid');
    expect(selectArchLod(15.5)).toBe('near');
  });

  it('produces valid low-saturation lighting configs across all 3 styles and 4 times of day', () => {
    const styles: ArchStyleId[] = ['miniaturism', 'scandi-minimal', 'architectural-impressionism'];
    const tods: ArchTimeOfDay[] = ['dawn', 'day', 'dusk', 'night'];
    for (const s of styles) {
      for (const t of tods) {
        const cfg = getArchLightingConfig(s, t);
        for (const rgb of [
          cfg.sunColor,
          cfg.shadowColor,
          cfg.skyColor,
          cfg.matGlass,
          cfg.matSteel,
          cfg.matConcrete,
        ]) {
          for (const ch of rgb) {
            expect(ch).toBeGreaterThanOrEqual(0);
            expect(ch).toBeLessThanOrEqual(1);
          }
        }
        if (t === 'day') expect(cfg.nightWindowStrength).toBe(0);
        if (t === 'night') expect(cfg.nightWindowStrength).toBeGreaterThan(0.5);
      }
    }

    const imprDusk = getArchLightingConfig('architectural-impressionism', 'dusk');
    // Warm sunlit key (red > blue) vs cool blue-violet shadow (blue > red)
    expect(imprDusk.sunColor[0]).toBeGreaterThan(imprDusk.sunColor[2]);
    expect(imprDusk.shadowColor[2]).toBeGreaterThan(imprDusk.shadowColor[0]);
    expect(resolveAutoTimeOfDay(true)).toBe('night');
    expect(resolveAutoTimeOfDay(false)).toBe('day');
  });
});

describe('Living Motion V3.0 trail engine', () => {
  it('derives pure bounded palettes from avatar theme rings for dark and light maps', () => {
    const light = deriveTrailPalette('#7c3aed', '#ec4899', false);
    const dark = deriveTrailPalette('#7c3aed', '#ec4899', true);
    for (const rgb of [
      light.coreA,
      light.coreB,
      light.luminousCore,
      light.edgeInk,
      dark.coreA,
      dark.coreB,
      dark.luminousCore,
      dark.edgeInk,
    ]) {
      for (const ch of rgb) {
        expect(Number.isFinite(ch)).toBe(true);
        expect(ch).toBeGreaterThanOrEqual(0);
        expect(ch).toBeLessThanOrEqual(1);
      }
    }
    // High luminance core & deeper ink boundary on light maps prevent muddy plastic film
    expect(light.luminousCore[0]).toBeGreaterThan(light.edgeInk[0]);
  });

  it('guards against GPS abnormal jumps (> 1200m) and classifies walk/cycle/drive accurately', () => {
    expect(classifyKinematicMode(0)).toBe('stopped');
    expect(classifyKinematicMode(4.5)).toBe('walk');
    expect(classifyKinematicMode(18)).toBe('cycle');
    expect(classifyKinematicMode(46)).toBe('drive');

    const pts: GeoTrailPoint[] = [
      { lat: 22.540, lng: 114.050, timestampMs: 1, speedKmh: 20 },
      { lat: 22.541, lng: 114.051, timestampMs: 2, speedKmh: 20 },
      // ~2.8km abnormal GPS jump
      { lat: 22.565, lng: 114.070, timestampMs: 3, speedKmh: 20 },
      { lat: 22.566, lng: 114.071, timestampMs: 4, speedKmh: 20 },
    ];
    const clean = extractContinuousGeoSegment(pts);
    expect(clean).toHaveLength(2);
    expect(clean[0].lat).toBeCloseTo(22.565, 3);
  });

  it('projects geo points cleanly and executes 5-stage dissolution when stopped', () => {
    const geo: GeoTrailPoint[] = [
      { lat: 22.540, lng: 114.054, timestampMs: 1, speedKmh: 22 },
      { lat: 22.541, lng: 114.056, timestampMs: 2, speedKmh: 22 },
      { lat: 22.5405, lng: 114.058, timestampMs: 3, speedKmh: 22 },
      { lat: 22.542, lng: 114.060, timestampMs: 4, speedKmh: 22 },
    ];
    const project = (lng: number, lat: number) => ({
      x: (lng - 114.05) * 40000,
      y: -(lat - 22.54) * 40000,
    });
    const moving = buildTrailV3Samples(
      'u1',
      geo,
      { lat: 22.542, lng: 114.060 },
      22,
      0,
      0,
      1.0,
      DEFAULT_TRAIL_V3_PARAMS,
      1.0,
      project,
    );
    expect(moving.length).toBeGreaterThan(10);
    expect(moving[moving.length - 1].alpha).toBeGreaterThan(0.8);

    const midStop = buildTrailV3Samples(
      'u1',
      geo,
      { lat: 22.542, lng: 114.060 },
      0,
      -5,
      DEFAULT_TRAIL_V3_PARAMS.dissolveSec * 0.55,
      1.0,
      DEFAULT_TRAIL_V3_PARAMS,
      1.0,
      project,
    );
    expect(midStop.length).toBeGreaterThan(0);
    expect(midStop[0].dissolveMask).toBeLessThan(midStop[midStop.length - 1].dissolveMask);

    const gone = buildTrailV3Samples(
      'u1',
      geo,
      { lat: 22.542, lng: 114.060 },
      0,
      0,
      DEFAULT_TRAIL_V3_PARAMS.dissolveSec + 0.5,
      1.0,
      DEFAULT_TRAIL_V3_PARAMS,
      1.0,
      project,
    );
    expect(gone).toHaveLength(0);
  });
});

describe('V4 discrete personalized motion engine', () => {
  const project = (lng: number, lat: number) => ({
    x: (lng - 114.05) * 40000,
    y: -(lat - 22.54) * 40000,
  });

  it('enforces maxAlivePerChar hard cap across long motion sequences', () => {
    const emitter = new DiscreteMotionEmitter();
    const params = { ...DEFAULT_MOTION_V4_PARAMS, maxAlivePerChar: 7 };
    let nowMs = 1000;
    for (let i = 0; i < 100; i++) {
      nowMs += 90;
      const lng = 114.05 + i * 0.00045;
      const list = emitter.update(
        [
          {
            id: 'c1',
            name: '糖糖',
            emoji: '🐱',
            skin: 'auto',
            primaryHex: '#f472b6',
            secondaryHex: '#a855f7',
            coord: { lat: 22.54, lng },
            headingDeg: 90,
            speedKmh: 20,
          },
        ],
        nowMs,
        project,
        params,
      );
      expect(list.length).toBeLessThanOrEqual(7);
    }
    expect(emitter.getParticles('c1').length).toBeGreaterThan(0);
  });

  it('keeps sibling particles non-collinear and spaced with negative space', () => {
    const emitter = new DiscreteMotionEmitter();
    const D = DEFAULT_MOTION_V4_PARAMS.avatarDiameterPx;
    let nowMs = 1000;
    for (let i = 0; i < 30; i++) {
      nowMs += 180;
      emitter.update(
        [
          {
            id: 'space-test',
            name: '林林',
            emoji: '🐰',
            skin: 'petal',
            primaryHex: '#34d399',
            secondaryHex: '#06b6d4',
            coord: { lat: 22.54, lng: 114.05 + i * 0.0005 },
            headingDeg: 90,
            speedKmh: 18,
          },
        ],
        nowMs,
        project,
        DEFAULT_MOTION_V4_PARAMS,
      );
    }
    const pts = emitter.getParticles('space-test');
    expect(pts.length).toBeGreaterThanOrEqual(2);
    for (const p of pts) {
      expect(Math.abs(p.offsetPxY)).toBeGreaterThanOrEqual(
        DEFAULT_MOTION_V4_PARAMS.spreadMinD * D * 0.85,
      );
    }
    const stats = emitter.getSpatialStats();
    expect(stats.avgSpacingD).toBeGreaterThanOrEqual(DEFAULT_MOTION_V4_PARAMS.minSpacingD * 0.7);
  });

  it('prevents trail elongation into a long line at high driving speed (46 km/h)', () => {
    const emitter = new DiscreteMotionEmitter();
    const params = { ...DEFAULT_MOTION_V4_PARAMS, spanD: 2.1, maxAlivePerChar: 7 };
    let nowMs = 1000;
    for (let i = 0; i < 40; i++) {
      nowMs += 140;
      emitter.update(
        [
          {
            id: 'fast',
            name: '阿泽',
            emoji: '🦊',
            skin: 'pop',
            primaryHex: '#fb923c',
            secondaryHex: '#f43f5e',
            coord: { lat: 22.54, lng: 114.05 + i * 0.0012 },
            headingDeg: 90,
            speedKmh: 46,
          },
        ],
        nowMs,
        project,
        params,
      );
    }
    const stats = emitter.getSpatialStats();
    expect(emitter.getParticles('fast').length).toBeLessThanOrEqual(7);
    expect(stats.maxSpanD).toBeLessThanOrEqual(params.spanD * 1.15);
  });

  it('rejects abnormal GPS jumps (> 1.2 km) without spawning bridge particles', () => {
    const emitter = new DiscreteMotionEmitter();
    emitter.update(
      [
        {
          id: 'jump',
          name: '我',
          emoji: '😎',
          skin: 'stardust',
          primaryHex: '#6366f1',
          secondaryHex: '#ec4899',
          coord: { lat: 22.54, lng: 114.05 },
          headingDeg: 90,
          speedKmh: 20,
        },
      ],
      1000,
      project,
    );
    const afterJump = emitter.update(
      [
        {
          id: 'jump',
          name: '我',
          emoji: '😎',
          skin: 'stardust',
          primaryHex: '#6366f1',
          secondaryHex: '#ec4899',
          coord: { lat: 22.56, lng: 114.08 }, // ~3.8 km jump
          headingDeg: 90,
          speedKmh: 20,
        },
      ],
      1400,
      project,
    );
    expect(afterJump).toHaveLength(0);
  });

  it('stops spawning when stationary and fades active particles cleanly to zero', () => {
    const emitter = new DiscreteMotionEmitter();
    let nowMs = 1000;
    for (let i = 0; i < 12; i++) {
      nowMs += 200;
      emitter.update(
        [
          {
            id: 'stop-test',
            name: '大宇',
            emoji: '🐻',
            skin: 'impression',
            primaryHex: '#fbbf24',
            secondaryHex: '#10b981',
            coord: { lat: 22.54, lng: 114.05 + i * 0.00055 },
            headingDeg: 90,
            speedKmh: 16,
          },
        ],
        nowMs,
        project,
      );
    }
    const countBeforeStop = emitter.getParticles('stop-test').length;
    expect(countBeforeStop).toBeGreaterThan(0);

    const endCoord = { lat: 22.54, lng: 114.05 + 11 * 0.00055 };
    const afterStopEarly = emitter.update(
      [
        {
          id: 'stop-test',
          name: '大宇',
          emoji: '🐻',
          skin: 'impression',
          primaryHex: '#fbbf24',
          secondaryHex: '#10b981',
          coord: endCoord,
          headingDeg: 90,
          speedKmh: 0,
        },
      ],
      nowMs + 100,
      project,
    );
    expect(afterStopEarly.length).toBeLessThanOrEqual(countBeforeStop);

    const afterDecay = emitter.update(
      [
        {
          id: 'stop-test',
          name: '大宇',
          emoji: '🐻',
          skin: 'impression',
          primaryHex: '#fbbf24',
          secondaryHex: '#10b981',
          coord: endCoord,
          headingDeg: 90,
          speedKmh: 0,
        },
      ],
      nowMs + DEFAULT_MOTION_V4_PARAMS.lifeMaxMs + 200,
      project,
    );
    expect(afterDecay).toHaveLength(0);
  });

  it('keeps spawned particle visual properties deterministic across frames', () => {
    const emitter = new DiscreteMotionEmitter();
    emitter.update(
      [
        {
          id: 'det',
          name: '我',
          emoji: '😎',
          skin: 'pixel',
          primaryHex: '#38bdf8',
          secondaryHex: '#34d399',
          coord: { lat: 22.54, lng: 114.05 },
          headingDeg: 90,
          speedKmh: 20,
        },
      ],
      1000,
      project,
    );
    const list1 = emitter.update(
      [
        {
          id: 'det',
          name: '我',
          emoji: '😎',
          skin: 'pixel',
          primaryHex: '#38bdf8',
          secondaryHex: '#34d399',
          coord: { lat: 22.54, lng: 114.0506 },
          headingDeg: 90,
          speedKmh: 20,
        },
      ],
      1350,
      project,
    );
    expect(list1.length).toBeGreaterThan(0);
    const snap = {
      id: list1[0].id,
      sizeD: list1[0].sizeD,
      variant: list1[0].shapeVariant,
      rot: list1[0].rotationRad,
      color: list1[0].colorHex,
    };
    const list2 = emitter.update(
      [
        {
          id: 'det',
          name: '我',
          emoji: '😎',
          skin: 'pixel',
          primaryHex: '#38bdf8',
          secondaryHex: '#34d399',
          coord: { lat: 22.54, lng: 114.0508 },
          headingDeg: 90,
          speedKmh: 20,
        },
      ],
      1420,
      project,
    );
    const same = list2.find((p) => p.id === snap.id);
    expect(same).toBeDefined();
    expect(same?.sizeD).toBe(snap.sizeD);
    expect(same?.shapeVariant).toBe(snap.variant);
    expect(same?.rotationRad).toBe(snap.rot);
    expect(same?.colorHex).toBe(snap.color);
  });

  it('resolves avatar-matched personal motion skins and respects explicit overrides', () => {
    expect(resolveAvatarMotionSkin('🐱', 'auto')).toBe('pawprints');
    expect(resolveAvatarMotionSkin('🦊', 'auto')).toBe('fox-ember');
    expect(resolveAvatarMotionSkin('🐰', 'auto')).toBe('petal');
    expect(resolveAvatarMotionSkin('🐼', 'auto')).toBe('bamboo-ink');
    expect(resolveAvatarMotionSkin('🐻', 'auto')).toBe('impression');
    expect(resolveAvatarMotionSkin('😎', 'auto')).toBe('stardust');
    expect(resolveAvatarMotionSkin('🐱', 'pixel')).toBe('pixel');
  });
});

describe('33-landmark global 3D asset registry (99 LOD meshes)', () => {
  it('upgrades 100% of MAP_LANDMARKS (33/33) to valid WebGL1 3D meshes with zero NaNs', () => {
    expect(MAP_LANDMARKS.length).toBe(33);
    expect(ARCHITECTURAL_ASSETS.length).toBe(33);
    expect(ARCHITECTURAL_LANDMARK_IDS.size).toBe(33);

    for (const lm of MAP_LANDMARKS) {
      expect(ARCHITECTURAL_LANDMARK_IDS.has(lm.id)).toBe(true);
    }

    let badFloats = 0;
    let badIndices = 0;
    let maxVerts = 0;
    for (const asset of ARCHITECTURAL_ASSETS) {
      for (const tier of ['far', 'mid', 'near'] as const) {
        const bundle = asset.buildLod(tier);
        expect(bundle.solid.vertexCount).toBeGreaterThan(12);
        expect(bundle.solid.vertexCount).toBeLessThan(65535);
        expect(bundle.solid.triangleCount).toBeGreaterThanOrEqual(8);
        expect(bundle.solid.indices.length).toBe(bundle.solid.triangleCount * 3);
        if (bundle.solid.vertexCount > maxVerts) maxVerts = bundle.solid.vertexCount;

        const verts = bundle.solid.vertices;
        for (let i = 0; i < verts.length; i++) {
          if (!Number.isFinite(verts[i])) badFloats++;
        }
        const idx = bundle.solid.indices;
        for (let i = 0; i < idx.length; i++) {
          if (idx[i] >= bundle.solid.vertexCount) badIndices++;
        }
        expect(bundle.shadowVertices.length).toBeGreaterThanOrEqual(20);
        expect(bundle.shadowIndices.length).toBeGreaterThanOrEqual(6);
      }
    }
    expect(badFloats).toBe(0);
    expect(badIndices).toBe(0);
    expect(maxVerts).toBeLessThan(65535);
  });

  it('preserves Shenzhen Ping An FC 599.1m benchmark intact', () => {
    expect(PING_AN_ASSET.realHeightMeters).toBe(599.1);
    const pa = ARCHITECTURAL_ASSETS.find((a) => a.landmarkId === 'lm-pingan-fc');
    expect(pa?.realHeightMeters).toBe(599.1);
  });

  it('publishes chosen V4 motionSkinV4 in realtime location snapshots without SQL changes', () => {
    const snap = buildPublishableLocation(
      'love520',
      {
        id: 'u_me',
        name: 'wonggin',
        emoji: '😎',
        avatarUrl: null,
        colorFrom: '#6366f1',
        colorTo: '#ec4899',
        coord: { lat: 22.54, lng: 114.05 },
        speedKmh: 12,
        heading: 90,
        battery: 85,
        isCharging: false,
        isRealGps: true,
        gpsStatus: 'real',
        accuracyMeters: 8,
        lastUpdatedMs: 1000,
        capturedAtMs: 1000,
        locationSource: 'gps',
        placeName: '',
        placeEmoji: '',
        stayStartMs: 1000,
        statusBubble: '',
        statusBubbleExpiresAt: 0,
        motionSkinV4: 'petal',
      },
      { ...DEFAULT_PRIVACY_SETTINGS, shareStatus: 'precise' },
      2000,
    );
    expect(snap.motionSkinV4).toBe('petal');
  });
});

describe('Stage 1 trust core: photo/weather privacy, room isolation, tombstones & honest status', () => {
  it('defaults photo location to city-level and enforces privacy modes', () => {
    const exact = { lat: 22.543123, lng: 114.05789 };
    const cityCenter = { lat: 22.54, lng: 114.05 };
    const defaultHidden = sanitizePhotoLocation(
      exact,
      '某咖啡店',
      cityCenter,
      '深圳',
      { ...DEFAULT_PRIVACY_SETTINGS, shareStatus: 'precise' },
      false,
    );
    expect(defaultHidden.isCoarse).toBe(true);
    expect(defaultHidden.coord).toEqual(cityCenter);

    const offMode = sanitizePhotoLocation(
      exact,
      '某咖啡店',
      cityCenter,
      '深圳',
      { ...DEFAULT_PRIVACY_SETTINGS, shareStatus: 'off' },
      true,
    );
    expect(offMode.isCoarse).toBe(true);
    expect(offMode.coord).toEqual(cityCenter);

    const preciseOptIn = sanitizePhotoLocation(
      exact,
      '某咖啡店',
      cityCenter,
      '深圳',
      { ...DEFAULT_PRIVACY_SETTINGS, shareStatus: 'precise' },
      true,
    );
    expect(preciseOptIn.isCoarse).toBe(false);
    expect(preciseOptIn.coord).toEqual(exact);
  });

  it('rounds weather query coordinates to 1 decimal (~11 km city grid)', () => {
    expect(coarsenWeatherCoord({ lat: 22.543123, lng: 114.05789 })).toEqual({
      lat: 22.5,
      lng: 114.1,
    });
  });

  it('namespaces room storage strictly by transport, userId, and roomCode', () => {
    const demoScope = computeRoomStorageScope(DEFAULT_SYNC_CONFIG, 'u1');
    const roomAScope = computeRoomStorageScope(
      { enabled: true, transport: 'supabase', roomCode: 'roomA' },
      'u1',
    );
    const roomBScope = computeRoomStorageScope(
      { enabled: true, transport: 'supabase', roomCode: 'roomB' },
      'u1',
    );
    expect(demoScope).toBe('demo');
    expect(roomAScope).not.toBe(roomBScope);
    expect(roomStorageKey(roomAScope, 'chatMessages')).not.toBe(
      roomStorageKey(roomBScope, 'chatMessages'),
    );
  });

  it('keeps deleted countdowns deleted after out-of-order room state merges', () => {
    const local = {
      anniversaryDate: null,
      countdowns: [],
      bumpMemories: [],
      hangoutHistory: [],
      visitedCities: [],
      deletedCountdownIds: { c_del: 5000 },
      version: 3,
      updatedAtMs: 5000,
    };
    const staleRemote = {
      anniversaryDate: null,
      countdowns: [{ id: 'c_del', title: '已删倒数日', date: '2027-01-01', emoji: '🎉' }],
      bumpMemories: [],
      hangoutHistory: [],
      visitedCities: [],
      version: 1,
      updatedAtMs: 1000,
    };
    const merged = mergeCoupleRoomState(local, staleRemote);
    expect(merged.countdowns).toHaveLength(0);
    expect(merged.deletedCountdownIds?.c_del).toBe(5000);
    expect(merged.version).toBe(3);
  });

  it('reports honest connection status instead of claiming connected before handshake', () => {
    const cfg = {
      enabled: true,
      transport: 'supabase' as const,
      showDemoFriends: false,
      supabaseUrl: 'https://demo.supabase.co',
      supabaseAnonKey: 'anon-key',
      roomCode: 'love520',
      displayName: '我',
    };
    expect(getSyncStatus(cfg).message).not.toContain('已连接');
    expect(getSyncStatus(cfg, 'connecting').message).toContain('正在连接');
    expect(getSyncStatus(cfg, 'offline').message).toContain('离线');
    expect(getSyncStatus(cfg, 'connected').message).toContain('已连接');
  });
});

describe('Stage 2 visual truth: V4 anti-fake-motion, camera-pan immunity & WCAG AA contrast', () => {
  const project = (lng: number, lat: number) => ({
    x: (lng - 114.05) * 40000,
    y: -(lat - 22.54) * 40000,
  });

  it('emits 0 particles when coordinate is stationary even if cached speedKmh > 0', () => {
    const emitter = new DiscreteMotionEmitter();
    const fixedCoord = { lat: 22.54, lng: 114.05 };
    for (let i = 0; i < 20; i++) {
      const list = emitter.update(
        [
          {
            id: 'stale-speed',
            name: '糖糖',
            emoji: '🐱',
            skin: 'auto',
            primaryHex: '#f472b6',
            secondaryHex: '#a855f7',
            coord: fixedCoord,
            headingDeg: 90,
            speedKmh: 6,
            capturedAtMs: 1000 + i * 250,
          },
        ],
        1000 + i * 250,
        project,
      );
      expect(list).toHaveLength(0);
    }
  });

  it('stops spawning and fades to 0 when real displacement stops even while speedKmh stays cached', () => {
    const emitter = new DiscreteMotionEmitter();
    let nowMs = 1000;
    for (let i = 0; i < 10; i++) {
      nowMs += 200;
      emitter.update(
        [
          {
            id: 'cached-stop',
            name: '阿泽',
            emoji: '🦊',
            skin: 'auto',
            primaryHex: '#fb923c',
            secondaryHex: '#f59e0b',
            coord: { lat: 22.54, lng: 114.05 + i * 0.0004 },
            headingDeg: 90,
            speedKmh: 6,
            capturedAtMs: nowMs,
          },
        ],
        nowMs,
        project,
      );
    }
    expect(emitter.getParticles('cached-stop').length).toBeGreaterThan(0);

    const endCoord = { lat: 22.54, lng: 114.05 + 9 * 0.0004 };
    for (let i = 1; i <= 15; i++) {
      nowMs += 250; // 3.75s total with ZERO geo displacement while speed stays 6
      emitter.update(
        [
          {
            id: 'cached-stop',
            name: '阿泽',
            emoji: '🦊',
            skin: 'auto',
            primaryHex: '#fb923c',
            secondaryHex: '#f59e0b',
            coord: endCoord,
            headingDeg: 90,
            speedKmh: 6,
            capturedAtMs: nowMs,
          },
        ],
        nowMs,
        project,
      );
    }
    expect(emitter.getParticles('cached-stop')).toHaveLength(0);
  });

  it('never spawns particles from map camera panning alone', () => {
    const emitter = new DiscreteMotionEmitter();
    const fixedCoord = { lat: 22.54, lng: 114.05 };
    for (let i = 0; i < 12; i++) {
      const panX = i * 45;
      const panY = i * -18;
      const list = emitter.update(
        [
          {
            id: 'pan-only',
            name: '林林',
            emoji: '🐰',
            skin: 'petal',
            primaryHex: '#fb7185',
            secondaryHex: '#fda4af',
            coord: fixedCoord,
            headingDeg: 90,
            speedKmh: 10,
            capturedAtMs: 1000 + i * 250,
          },
        ],
        1000 + i * 250,
        (lng, lat) => {
          const p = project(lng, lat);
          return { x: p.x + panX, y: p.y + panY };
        },
      );
      expect(list).toHaveLength(0);
    }
  });

  it('refuses to spawn particles when capturedAtMs is stale (> 45s old)', () => {
    const emitter = new DiscreteMotionEmitter();
    const list = emitter.update(
      [
        {
          id: 'stale-fix',
          name: '大宇',
          emoji: '🐻',
          skin: 'impression',
          primaryHex: '#3b82f6',
          secondaryHex: '#f59e0b',
          coord: { lat: 22.54, lng: 114.051 },
          headingDeg: 90,
          speedKmh: 12,
          capturedAtMs: 1000,
        },
      ],
      65_000,
      project,
    );
    expect(list).toHaveLength(0);
  });

  it('meets WCAG 2.2 AA (>= 4.5:1) contrast for every battery badge color against white text', () => {
    expect(getBatteryBadgeColor(15, false)).toBe(BATTERY_BADGE_COLORS.low);
    expect(getBatteryBadgeColor(80, true)).toBe(BATTERY_BADGE_COLORS.charging);
    expect(getBatteryBadgeColor(70, false)).toBe(BATTERY_BADGE_COLORS.normal);
    expect(getBatteryBadgeColor(null, false)).toBe(BATTERY_BADGE_COLORS.unknown);

    for (const hex of Object.values(BATTERY_BADGE_COLORS)) {
      expect(contrastRatio(hex, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('Stage 3 GIS integrity: coordinate SSOT, real-world tower geometry & LOD buffer deduplication', () => {
  it('keeps all 33 MAP_LANDMARKS coordinates synchronized identically with ARCHITECTURAL_ASSETS', () => {
    expect(MAP_LANDMARKS).toHaveLength(33);
    expect(ARCHITECTURAL_ASSETS).toHaveLength(33);
    for (const lm of MAP_LANDMARKS) {
      const asset = ARCHITECTURAL_ASSETS.find((a) => a.landmarkId === lm.id);
      expect(asset).toBeDefined();
      expect(distanceMeters(lm.coord, asset!.coord)).toBeLessThan(0.01);
    }
  });

  it('places Lujiazui, Zhujiang, and Beijing CBD skyline towers at accurate real-world spacing', () => {
    const byId = (id: string) => MAP_LANDMARKS.find((l) => l.id === id)!.coord;
    const shToJm = distanceMeters(byId('lm-shanghai-tower'), byId('lm-jinmao'));
    const shToSwfc = distanceMeters(byId('lm-shanghai-tower'), byId('lm-swfc'));
    const jmToSwfc = distanceMeters(byId('lm-jinmao'), byId('lm-swfc'));
    expect(shToJm).toBeGreaterThanOrEqual(140);
    expect(shToJm).toBeLessThanOrEqual(220);
    expect(shToSwfc).toBeGreaterThanOrEqual(140);
    expect(shToSwfc).toBeLessThanOrEqual(230);
    expect(jmToSwfc).toBeGreaterThanOrEqual(110);
    expect(jmToSwfc).toBeLessThanOrEqual(190);

    const gzSpan = distanceMeters(byId('lm-gz-ifc'), byId('lm-gz-ctf'));
    expect(gzSpan).toBeGreaterThanOrEqual(200);
    expect(gzSpan).toBeLessThanOrEqual(340);

    const bjSpan = distanceMeters(byId('lm-cctv-hq'), byId('lm-china-zun'));
    expect(bjSpan).toBeGreaterThanOrEqual(260);
    expect(bjSpan).toBeLessThanOrEqual(340);

    // Ping An FC benchmark unchanged
    expect(byId('lm-pingan-fc')).toEqual({ lat: 22.53641, lng: 114.05047 });
    expect(PING_AN_ASSET.realHeightMeters).toBe(599.1);
  });

  it('detects byte-identical mid/near LOD bundles for GPU buffer deduplication', () => {
    const pa = ARCHITECTURAL_ASSETS.find((a) => a.landmarkId === 'lm-pingan-fc')!;
    expect(areLodBundlesEqual(pa.buildLod('mid'), pa.buildLod('near'))).toBe(false);

    let dedupableCount = 0;
    for (const asset of ARCHITECTURAL_ASSETS) {
      if (areLodBundlesEqual(asset.buildLod('mid'), asset.buildLod('near'))) {
        dedupableCount += 1;
      }
    }
    expect(dedupableCount).toBeGreaterThanOrEqual(15);
  });
});

describe('stage 4 governance, honesty & storage contracts', () => {
  it('keeps package.json, public/version.json, and android/app/build.gradle version in sync', () => {
    const root = process.cwd();
    const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
      version: string;
    };
    const manifest = JSON.parse(readFileSync(resolve(root, 'public/version.json'), 'utf8')) as {
      version: string;
      notes: string;
    };
    const gradle = readFileSync(resolve(root, 'android/app/build.gradle'), 'utf8');
    const versionNameMatch = gradle.match(/versionName\s+"([^"]+)"/);
    const versionCodeMatch = gradle.match(/versionCode\s+(\d+)/);

    expect(pkg.version).toBe('1.8.0');
    expect(manifest.version).toBe(pkg.version);
    expect(versionNameMatch?.[1]).toBe(pkg.version);
    expect(Number(versionCodeMatch?.[1])).toBeGreaterThanOrEqual(10800);
    expect(manifest.notes).not.toMatch(/Living Motion V3\.0 拖尾视觉系统/);
  });

  it('reports checked=false honestly when update manifest fetch fails', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      throw new Error('network down');
    }) as typeof fetch;
    try {
      const info = await checkForAppUpdate();
      expect(info.checked).toBe(false);
      expect(info.hasUpdate).toBe(false);
      expect(info.notes).toContain('无法连接');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('removes static hardcoded FPS/score claims from VisualComparisonGallery', () => {
    const gallery = readFileSync(
      resolve(process.cwd(), 'src/lab/VisualComparisonGallery.tsx'),
      'utf8',
    );
    expect(gallery).not.toContain('0.10–0.30 ms');
    expect(gallery).not.toContain('60 FPS · 1 DrawCall');
    expect(gallery).not.toContain('9.28 ★');
    expect(gallery).not.toContain('feat/overnight-aesthetic-upgrade');
  });

  it('returns false from saveJson when localStorage throws QuotaExceededError', async () => {
    const hadLocalStorage = 'localStorage' in globalThis;
    const origLocalStorage = (globalThis as { localStorage?: Storage }).localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: () => null,
        setItem: () => {
          const err = new Error('quota exceeded');
          err.name = 'QuotaExceededError';
          throw err;
        },
        removeItem: () => undefined,
        clear: () => undefined,
        key: () => null,
        length: 0,
      },
    });
    try {
      const ok = await saveJson('zenpop_quota_test', { a: 1 });
      expect(ok).toBe(false);
    } finally {
      if (hadLocalStorage) {
        Object.defineProperty(globalThis, 'localStorage', {
          configurable: true,
          value: origLocalStorage,
        });
      } else {
        delete (globalThis as { localStorage?: Storage }).localStorage;
      }
    }
  });
});
