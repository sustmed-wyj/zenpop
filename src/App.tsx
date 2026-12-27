import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ZenMap } from './components/ZenMap';
import { TopHud } from './components/TopHud';
import { BottomDock } from './components/BottomDock';
import { FriendSheet } from './components/FriendSheet';
import { EmojiBombCanvas } from './components/EmojiBombOverlay';
import { BumpModal } from './components/BumpModal';
import { PrivacyModal } from './components/PrivacyModal';
import { FogStatsSheet } from './components/FogStatsSheet';
import { SettingsModal } from './components/SettingsModal';
import { InvitePreviewModal } from './components/InvitePreviewModal';
import { WardrobeModal } from './components/WardrobeModal';
import { ProfileModal } from './components/ProfileModal';
import { BubbleComposer } from './components/BubbleComposer';
import { ChatDrawer } from './components/ChatDrawer';
import { PhotoLightbox, PhotoMomentModal } from './components/PhotoMomentModal';
import { TimelineModal } from './components/TimelineModal';
import { TrackPlaybackBar } from './components/TrackPlaybackBar';
import { WeatherFxOverlay } from './components/WeatherFxOverlay';
import { AchievementBanner } from './components/AchievementBanner';
import { MidpointCard } from './components/MidpointCard';
import { WishlistModal } from './components/WishlistModal';
import { HeartbeatOverlay, IncomingHeartbeatPulse } from './components/HeartbeatOverlay';
import { LandmarkModal } from './components/LandmarkModal';
import { getTrailSkinMeta, type TrailSkinId } from './trails/types';
import { getTrailV3Asset, type TrailV3SchemeId } from './trailsV3/types';
import { getMotionSkinV4Meta, type MotionSkinV4Id } from './motionV4/types';

const TrailDesignLab = React.lazy(() =>
  import('./lab/TrailDesignLab').then((m) => ({ default: m.TrailDesignLab })),
);
const LandmarkDesignLab = React.lazy(() =>
  import('./lab/LandmarkDesignLab').then((m) => ({ default: m.LandmarkDesignLab })),
);
const VisualComparisonGallery = React.lazy(() =>
  import('./lab/VisualComparisonGallery').then((m) => ({ default: m.VisualComparisonGallery })),
);
import {
  type ArchLightingId,
  type ArchStyleId,
  getArchStyleMeta,
} from './landmarks3d/types';
import type {
  BackgroundKeepAliveMode,
  BackgroundStatus,
  BumpEvent,
  BumpMemory,
  ChatMessage,
  CityPreset,
  ConnectionState,
  CountdownEvent,
  CoupleRoomState,
  CoupleSettings,
  DailyInteractionStats,
  EmojiParticle,
  FogCell,
  Friend,
  HangoutSession,
  IncomingReaction,
  LatLng,
  MapStyleId,
  MidpointTarget,
  MoodStickerId,
  NowPlayingInfo,
  PhotoComment,
  PhotoMoment,
  PingWave,
  PrivacyMode,
  PrivacySettings,
  SavedPlace,
  ShareStatus,
  SyncConfig,
  TrackPoint,
  UnlockedAchievement,
  UserProfile,
  UserState,
  VisitedCityRecord,
  WeatherInfo,
  WishlistCategory,
  WishlistPin,
} from './types';
import { bearingDegrees, computeMidpoint, distanceMeters, formatDistance } from './utils/coordTransform';
import {
  DEFAULT_PRIVACY_SETTINGS,
  getEffectiveShareStatus,
  sanitizePhotoLocation,
} from './utils/privacy';
import { computeRoomStorageScope, roomStorageKey } from './utils/roomStorage';
import { DEFAULT_PLACE_RADIUS_M, matchSavedPlace, updateStayTracker } from './utils/places';
import {
  appendTrackPoint,
  computeDaysTogether,
  createEmptyDailyStats,
  getTodayDateKey,
  recordDailyInteraction,
} from './utils/couple';
import { fetchLiveWeather } from './services/weatherService';
import { requestShakePermission, startShakeDetector } from './services/shakeService';
import { detectGeofenceTransitions } from './utils/geofence';
import { getMoodMeta } from './utils/moods';
import { findHangoutCandidate } from './utils/hangout';
import { getWishlistCategoryMeta, toggleWishlistStatus } from './utils/wishlist';
import { mergeVisitedCity } from './utils/cities';
import { isTrackWorthyAccuracy, shouldAcceptGpsReading } from './utils/gpsFilter';
import { parseBackup, serializeBackup } from './utils/backup';
import { checkForAppUpdate } from './services/updateService';
import { mergeCoupleRoomState, pickNearestCountdown } from './utils/roomState';
import { type TrailPoint, updateFriendTrails } from './utils/trails';
import { findNearbyLandmarks, type MapLandmark } from './utils/landmarks';
import {
  type SecretAchievementDef,
  unlockAchievementIfNew,
} from './utils/achievements';
import { playBump, playFreeze, playHeartbeat, playPing, playPop, setSoundMuted } from './utils/sound';
import { decodeInviteCode, type InvitePayload } from './utils/invite';
import { addVisitedPoint, computeFogStats, seedStarterFog } from './services/fogOfWar';
import {
  buildExploreLoop,
  CITY_PRESETS,
  createDemoFriends,
  pickFriendReply,
  tickDemoFriends,
} from './services/simulation';
import {
  readBatteryInfo,
  requestCurrentPosition,
  startPositionWatch,
  triggerHaptic,
} from './services/locationService';
import {
  getBackgroundKeepAliveStatus,
  listenNativeBackgroundLocation,
  startBackgroundKeepAlive,
  stopBackgroundKeepAlive,
  updateAndroidWidget,
  updateBackgroundKeepAlive,
} from './services/backgroundLocation';
import { loadJson, saveJson } from './services/storage';
import {
  buildPublishableLocation,
  DEFAULT_SYNC_CONFIG,
  getOrCreateUserId,
  type LocationSnapshot,
  RealtimeSyncClient,
} from './services/syncService';

const MAP_STYLES: MapStyleId[] = ['amap-vivid', 'amap-dark', 'amap-satellite', 'osm-global'];
const STORAGE_KEYS = {
  cityId: 'zenpop:cityId',
  mapStyle: 'zenpop:mapStyle',
  privacy: 'zenpop:privacy',
  fogCells: 'zenpop:fogCells',
  syncConfig: 'zenpop:syncConfig',
  profile: 'zenpop:profile',
  tabProfile: 'zenpop:tabProfile',
  bgEnabled: 'zenpop:bgEnabled',
  bgMode: 'zenpop:bgMode',
  savedPlaces: 'zenpop:savedPlaces',
  chatMessages: 'zenpop:chatMessages',
  dailyStats: 'zenpop:dailyStats',
  todayTrack: 'zenpop:todayTrack',
  bumpMemories: 'zenpop:bumpMemories',
  photoMoments: 'zenpop:photoMoments',
  coupleSettings: 'zenpop:coupleSettings',
  moodSticker: 'zenpop:moodSticker',
  unlockedAchievements: 'zenpop:unlockedAchievements',
  shakeEnabled: 'zenpop:shakeEnabled',
  weatherFxEnabled: 'zenpop:weatherFxEnabled',
  geofenceAlertsEnabled: 'zenpop:geofenceAlertsEnabled',
  wishlistPins: 'zenpop:wishlistPins',
  visitedCities: 'zenpop:visitedCities',
  hangoutHistory: 'zenpop:hangoutHistory',
  countdowns: 'zenpop:countdowns',
  autoDayNightMap: 'zenpop:autoDayNightMap',
  nowPlaying: 'zenpop:nowPlaying',
  showLandmarks: 'zenpop:showLandmarks',
  visitedLandmarks: 'zenpop:visitedLandmarks',
  rainbowTrailsEnabled: 'zenpop:rainbowTrailsEnabled',
  trailSkin: 'zenpop:trailSkin',
  archStyle: 'zenpop:archStyle',
  archLighting: 'zenpop:archLighting',
  trailEngineMode: 'zenpop:trailEngineMode',
  trailV3Scheme: 'zenpop:trailV3Scheme',
  motionSkinV4: 'zenpop:motionSkinV4',
};

function loadTabProfile(): UserProfile | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.tabProfile);
    if (!raw) return null;
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

function saveTabProfile(profile: UserProfile): void {
  try {
    sessionStorage.setItem(STORAGE_KEYS.tabProfile, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

const DEFAULT_CITY = CITY_PRESETS[0];

const DEFAULT_PROFILE: UserProfile = {
  id: 'me',
  name: '我',
  emoji: '😎',
  avatarUrl: null,
  colorFrom: '#6366f1',
  colorTo: '#ec4899',
};

export function App() {
  const [city, setCity] = useState<CityPreset>(DEFAULT_CITY);
  const [mapStyle, setMapStyle] = useState<MapStyleId>('amap-vivid');
  const [soundMuted, setSoundMutedState] = useState(false);

  const [user, setUser] = useState<UserState>(() => ({
    id: getOrCreateUserId('off'),
    name: DEFAULT_PROFILE.name,
    emoji: DEFAULT_PROFILE.emoji,
    avatarUrl: DEFAULT_PROFILE.avatarUrl,
    colorFrom: DEFAULT_PROFILE.colorFrom,
    colorTo: DEFAULT_PROFILE.colorTo,
    coord: DEFAULT_CITY.center,
    speedKmh: 0,
    heading: 0,
    battery: null,
    isCharging: false,
    isRealGps: false,
    gpsStatus: 'sim',
    accuracyMeters: 15,
    lastUpdatedMs: Date.now(),
    capturedAtMs: null,
    locationSource: 'demo',
    placeName: '',
    placeEmoji: '',
    stayStartMs: Date.now(),
    statusBubble: '',
    statusBubbleExpiresAt: 0,
    moodSticker: null,
    nowPlaying: null,
    trailSkin: 'iridescent-impression',
    motionSkinV4: 'auto',
  }));

  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([]);
  const stayAnchorRef = useRef<{ coord: LatLng; stayStartMs: number }>({
    coord: DEFAULT_CITY.center,
    stayStartMs: Date.now(),
  });

  const [demoFriends, setDemoFriends] = useState<Friend[]>(() =>
    createDemoFriends(DEFAULT_CITY.center),
  );
  const [realFriends, setRealFriends] = useState<Friend[]>([]);
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(null);
  const [privacy, setPrivacy] = useState<PrivacySettings>(DEFAULT_PRIVACY_SETTINGS);
  const [fogEnabled, setFogEnabled] = useState(false);
  const [fogCells, setFogCells] = useState<Record<string, FogCell>>(() =>
    seedStarterFog(DEFAULT_CITY.center),
  );
  const [autoExplore, setAutoExplore] = useState(false);
  const [isSimWalk, setIsSimWalk] = useState(false);
  const [pitch3d, setPitch3d] = useState(true);
  const [useRealGps, setUseRealGps] = useState(false);

  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showWardrobeModal, setShowWardrobeModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showBubbleComposer, setShowBubbleComposer] = useState(false);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [showTimelineModal, setShowTimelineModal] = useState(false);
  const [activePhoto, setActivePhoto] = useState<PhotoMoment | null>(null);
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [dailyStats, setDailyStats] = useState<DailyInteractionStats>(() => createEmptyDailyStats());
  const [todayTrack, setTodayTrack] = useState<TrackPoint[]>([]);
  const [bumpMemories, setBumpMemories] = useState<BumpMemory[]>([]);
  const [photoMoments, setPhotoMoments] = useState<PhotoMoment[]>([]);
  const [coupleSettings, setCoupleSettings] = useState<CoupleSettings>({ anniversaryDate: null });
  const [myWeather, setMyWeather] = useState<WeatherInfo | null>(null);
  const [friendWeatherMap, setFriendWeatherMap] = useState<Record<string, WeatherInfo>>({});
  const [unlockedAchievements, setUnlockedAchievements] = useState<UnlockedAchievement[]>([]);
  const [activeAchievementToast, setActiveAchievementToast] =
    useState<SecretAchievementDef | null>(null);
  const [shakeEnabled, setShakeEnabled] = useState(false);
  const [weatherFxEnabled, setWeatherFxEnabled] = useState(true);
  const [geofenceAlertsEnabled, setGeofenceAlertsEnabled] = useState(true);
  const [midpointTarget, setMidpointTarget] = useState<MidpointTarget | null>(null);
  const [wishlistPins, setWishlistPins] = useState<WishlistPin[]>([]);
  const [visitedCities, setVisitedCities] = useState<VisitedCityRecord[]>([]);
  const [hangoutHistory, setHangoutHistory] = useState<HangoutSession[]>([]);
  const [activeHangout, setActiveHangout] = useState<HangoutSession | null>(null);
  const [peekBanner, setPeekBanner] = useState<{ fromName: string; ts: number } | null>(null);
  const [incomingHeartbeat, setIncomingHeartbeat] = useState<{
    fromName: string;
    seq: number;
  } | null>(null);
  const [showWishlistModal, setShowWishlistModal] = useState(false);
  const [selectedWishlistPin, setSelectedWishlistPin] = useState<WishlistPin | null>(null);
  const [pendingWishCoord, setPendingWishCoord] = useState<LatLng | null>(null);
  const [isPlacingWish, setIsPlacingWish] = useState(false);
  const [showHeartbeatModal, setShowHeartbeatModal] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateStatusText, setUpdateStatusText] = useState<string | null>(null);
  const [countdowns, setCountdowns] = useState<CountdownEvent[]>([]);
  const [deletedCountdownIds, setDeletedCountdownIds] = useState<Record<string, number>>({});
  const [deletedBumpIds, setDeletedBumpIds] = useState<Record<string, number>>({});
  const [roomStateVersion, setRoomStateVersion] = useState(1);
  const [pendingInvite, setPendingInvite] = useState<InvitePayload | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('idle');
  const [mapHealthIssue, setMapHealthIssue] = useState<'offline' | 'tiles' | 'webgl' | null>(null);
  const [autoDayNightMap, setAutoDayNightMap] = useState(false);
  const [friendTrails, setFriendTrails] = useState<Record<string, TrailPoint[]>>({});
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [rainbowTrailsEnabled, setRainbowTrailsEnabled] = useState(true);
  const [trailSkin, setTrailSkin] = useState<TrailSkinId>('iridescent-impression');
  const [trailEngineMode, setTrailEngineMode] = useState<'v4' | 'v3' | 'v2'>('v4');
  const [trailV3Scheme, setTrailV3Scheme] = useState<TrailV3SchemeId>('living-motion');
  const [motionSkinV4, setMotionSkinV4] = useState<MotionSkinV4Id>('auto');
  const [archStyle, setArchStyle] = useState<ArchStyleId>('architectural-impressionism');
  const [archLighting, setArchLighting] = useState<ArchLightingId>('auto');
  const [showTrailLab, setShowTrailLab] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.search.includes('lab=trails'),
  );
  const [showLandmarkLab, setShowLandmarkLab] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.search.includes('lab=landmarks'),
  );
  const [showGallery, setShowGallery] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.search.includes('lab=gallery'),
  );
  const [visitedLandmarkIds, setVisitedLandmarkIds] = useState<string[]>([]);
  const [activeLandmark, setActiveLandmark] = useState<MapLandmark | null>(null);
  const lastPeekSentRef = useRef<Record<string, number>>({});
  const heartbeatSeqRef = useRef(1);
  const lastGoodGpsRef = useRef<{ coord: LatLng; timestampMs: number } | null>(null);
  const suppressRoomPublishRef = useRef(false);
  const roomStateHydratedRef = useRef(false);
  const latestRoomStateRef = useRef<CoupleRoomState>({
    anniversaryDate: null,
    countdowns: [],
    bumpMemories: [],
    hangoutHistory: [],
    visitedCities: [],
    deletedCountdownIds: {},
    deletedBumpIds: {},
    version: 1,
    updatedAtMs: 0,
  });
  const lastPublishedSnapshotRef = useRef<LocationSnapshot | null>(null);
  const activeRoomScopeRef = useRef<string>('demo');
  const hydratedScopeRef = useRef<string | null>(null);

  const [playbackActive, setPlaybackActive] = useState(false);
  const [playbackIndex, setPlaybackIndex] = useState(0);
  const [playbackPlaying, setPlaybackPlaying] = useState(false);
  const showChatDrawerRef = useRef(false);
  showChatDrawerRef.current = showChatDrawer;
  const [bumpEvent, setBumpEvent] = useState<BumpEvent | null>(null);
  const [pingWaves, setPingWaves] = useState<PingWave[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [syncConfig, setSyncConfig] = useState<SyncConfig>(DEFAULT_SYNC_CONFIG);

  const [bgEnabled, setBgEnabled] = useState(false);
  const [bgMode, setBgMode] = useState<BackgroundKeepAliveMode>('balanced');
  const [bgStatus, setBgStatus] = useState<BackgroundStatus>({
    supportedNative: false,
    running: false,
    mode: 'balanced',
    wakeLockActive: false,
  });

  const [cameraCommand, setCameraCommand] = useState<{
    seq: number;
    coord: LatLng;
    zoom?: number;
    pitch?: number;
  } | null>(null);

  const spawnQueueRef = useRef<EmojiParticle[]>([]);
  const particleIdRef = useRef(1);
  const pingIdRef = useRef(1);
  const comboTimerRef = useRef<number | null>(null);
  const lastBumpAtRef = useRef<Record<string, number>>({});
  const walkTargetRef = useRef<LatLng | null>(null);
  const exploreIndexRef = useRef(0);
  const exploreLoopRef = useRef<LatLng[]>(buildExploreLoop(DEFAULT_CITY.center));
  const getFriendScreenPosRef = useRef<((friendId: string) => { x: number; y: number } | null) | null>(
    null,
  );
  const camSeqRef = useRef(1);
  const syncClientRef = useRef<RealtimeSyncClient | null>(null);
  const latestUserRef = useRef(user);
  const latestPrivacyRef = useRef(privacy);
  const latestSyncConfigRef = useRef(syncConfig);
  const latestRealFriendsRef = useRef(realFriends);
  const prevRealFriendsRef = useRef<Friend[]>([]);
  const latestFriendsRef = useRef<Friend[]>([]);
  const geofenceEnabledRef = useRef(geofenceAlertsEnabled);
  latestUserRef.current = user;
  latestPrivacyRef.current = privacy;
  latestSyncConfigRef.current = syncConfig;
  latestRealFriendsRef.current = realFriends;
  geofenceEnabledRef.current = geofenceAlertsEnabled;

  const [comboState, setComboState] = useState<{ count: number; emoji: string; visible: boolean }>({
    count: 0,
    emoji: '🔥',
    visible: false,
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 2600);
  }, []);

  const triggerAchievement = useCallback((id: string) => {
    setUnlockedAchievements((prev) => {
      const { next, newlyUnlocked } = unlockAchievementIfNew(prev, id);
      if (newlyUnlocked) {
        setActiveAchievementToast(newlyUnlocked);
        playBump();
        triggerHaptic('success');
      }
      return next;
    });
  }, []);

  const checkNightOwl = useCallback(() => {
    const hour = new Date().getHours();
    if (hour >= 0 && hour < 5) {
      triggerAchievement('night_owl');
    }
  }, [triggerAchievement]);

  const flyTo = useCallback((coord: LatLng, zoom?: number, pitch?: number) => {
    camSeqRef.current += 1;
    setCameraCommand({ seq: camSeqRef.current, coord, zoom, pitch });
  }, []);

  const spawnEmojiBurst = useCallback(
    (emoji: string, origin: { x: number; y: number }, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
        const speed = 150 + Math.random() * 260;
        spawnQueueRef.current.push({
          id: particleIdRef.current++,
          emoji,
          x: origin.x + (Math.random() - 0.5) * 28,
          y: origin.y + (Math.random() - 0.5) * 18,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          size: 24 + Math.random() * 22,
          rotation: (Math.random() - 0.5) * 0.6,
          vRot: (Math.random() - 0.5) * 4.5,
          opacity: 1,
          life: 0,
          maxLife: 1.05 + Math.random() * 0.55,
        });
      }
    },
    [],
  );

  // Merge real friends + optional demo friends cleanly
  const friends = useMemo(() => {
    if (!syncConfig.showDemoFriends) {
      return realFriends;
    }
    const realIds = new Set(realFriends.map((f) => f.id));
    return [...realFriends, ...demoFriends.filter((d) => !realIds.has(d.id))];
  }, [realFriends, demoFriends, syncConfig.showDemoFriends]);
  latestFriendsRef.current = friends;

  const publishSelfNow = useCallback((persistToDb: boolean = true) => {
    const client = syncClientRef.current;
    const cfg = latestSyncConfigRef.current;
    if (!client || !cfg.enabled || cfg.transport === 'off' || !cfg.roomCode.trim()) return;
    const snap = buildPublishableLocation(
      cfg.roomCode.trim(),
      latestUserRef.current,
      latestPrivacyRef.current,
      Date.now(),
    );
    lastPublishedSnapshotRef.current = snap;
    client.publishLocation(snap, persistToDb).catch(() => undefined);
  }, []);

  useEffect(() => {
    const handleOffline = () => setMapHealthIssue('offline');
    const handleOnline = () => setMapHealthIssue((cur) => (cur === 'offline' ? null : cur));
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  // Load persisted preferences + check ?invite= URL parameter on mount
  useEffect(() => {
    let alive = true;
    (async () => {
      const [
        savedCityId,
        savedStyle,
        savedPrivacy,
        savedFog,
        savedSync,
        savedProfile,
        savedBgEnabled,
        savedBgMode,
        storedPlaces,
        storedChats,
        storedStats,
        storedTrack,
        storedMemories,
        storedPhotos,
        storedCouple,
        storedMood,
        storedAchievements,
        storedShake,
        storedWeatherFx,
        storedGeofence,
        storedWishlist,
        storedCities,
        storedHangouts,
        storedCountdowns,
        storedAutoDayNight,
        storedNowPlaying,
        storedShowLandmarks,
        storedVisitedLandmarks,
        storedRainbowTrails,
        storedTrailSkin,
        storedArchStyle,
        storedArchLighting,
        storedTrailEngineMode,
        storedTrailV3Scheme,
        storedMotionSkinV4,
      ] = await Promise.all([
        loadJson<string | null>(STORAGE_KEYS.cityId, null),
        loadJson<MapStyleId | null>(STORAGE_KEYS.mapStyle, null),
        loadJson<PrivacySettings | null>(STORAGE_KEYS.privacy, null),
        loadJson<Record<string, FogCell> | null>(STORAGE_KEYS.fogCells, null),
        loadJson<SyncConfig | null>(STORAGE_KEYS.syncConfig, null),
        loadJson<UserProfile | null>(STORAGE_KEYS.profile, null),
        loadJson<boolean>(STORAGE_KEYS.bgEnabled, false),
        loadJson<BackgroundKeepAliveMode>(STORAGE_KEYS.bgMode, 'balanced'),
        loadJson<SavedPlace[] | null>(STORAGE_KEYS.savedPlaces, null),
        loadJson<ChatMessage[] | null>(STORAGE_KEYS.chatMessages, null),
        loadJson<DailyInteractionStats | null>(STORAGE_KEYS.dailyStats, null),
        loadJson<{ date: string; points: TrackPoint[] } | null>(STORAGE_KEYS.todayTrack, null),
        loadJson<BumpMemory[] | null>(STORAGE_KEYS.bumpMemories, null),
        loadJson<PhotoMoment[] | null>(STORAGE_KEYS.photoMoments, null),
        loadJson<CoupleSettings | null>(STORAGE_KEYS.coupleSettings, null),
        loadJson<MoodStickerId>(STORAGE_KEYS.moodSticker, null),
        loadJson<UnlockedAchievement[] | null>(STORAGE_KEYS.unlockedAchievements, null),
        loadJson<boolean>(STORAGE_KEYS.shakeEnabled, false),
        loadJson<boolean>(STORAGE_KEYS.weatherFxEnabled, true),
        loadJson<boolean>(STORAGE_KEYS.geofenceAlertsEnabled, true),
        loadJson<WishlistPin[] | null>(STORAGE_KEYS.wishlistPins, null),
        loadJson<VisitedCityRecord[] | null>(STORAGE_KEYS.visitedCities, null),
        loadJson<HangoutSession[] | null>(STORAGE_KEYS.hangoutHistory, null),
        loadJson<CountdownEvent[] | null>(STORAGE_KEYS.countdowns, null),
        loadJson<boolean>(STORAGE_KEYS.autoDayNightMap, false),
        loadJson<NowPlayingInfo | null>(STORAGE_KEYS.nowPlaying, null),
        loadJson<boolean>(STORAGE_KEYS.showLandmarks, true),
        loadJson<string[] | null>(STORAGE_KEYS.visitedLandmarks, null),
        loadJson<boolean>(STORAGE_KEYS.rainbowTrailsEnabled, true),
        loadJson<TrailSkinId | null>(STORAGE_KEYS.trailSkin, null),
        loadJson<ArchStyleId | null>(STORAGE_KEYS.archStyle, null),
        loadJson<ArchLightingId | null>(STORAGE_KEYS.archLighting, null),
        loadJson<'v4' | 'v3' | 'v2' | null>(STORAGE_KEYS.trailEngineMode, null),
        loadJson<TrailV3SchemeId | null>(STORAGE_KEYS.trailV3Scheme, null),
        loadJson<MotionSkinV4Id | null>(STORAGE_KEYS.motionSkinV4, null),
      ]);
      if (!alive) return;
      if (storedCountdowns && Array.isArray(storedCountdowns)) setCountdowns(storedCountdowns);
      setAutoDayNightMap(Boolean(storedAutoDayNight));
      if (storedNowPlaying?.title) setUser((u) => ({ ...u, nowPlaying: storedNowPlaying }));
      setShowLandmarks(storedShowLandmarks !== false);
      setRainbowTrailsEnabled(storedRainbowTrails !== false);
      if (storedTrailSkin) {
        setTrailSkin(storedTrailSkin);
        setUser((u) => ({ ...u, trailSkin: storedTrailSkin }));
      }
      if (storedArchStyle) setArchStyle(storedArchStyle);
      if (storedArchLighting) setArchLighting(storedArchLighting);
      if (
        storedTrailEngineMode === 'v4' ||
        storedTrailEngineMode === 'v3' ||
        storedTrailEngineMode === 'v2'
      ) {
        setTrailEngineMode(storedTrailEngineMode);
      }
      if (storedTrailV3Scheme) setTrailV3Scheme(storedTrailV3Scheme);
      if (storedMotionSkinV4) {
        setMotionSkinV4(storedMotionSkinV4);
        setUser((u) => ({ ...u, motionSkinV4: storedMotionSkinV4 }));
      }
      if (storedVisitedLandmarks && Array.isArray(storedVisitedLandmarks)) {
        setVisitedLandmarkIds(storedVisitedLandmarks);
      }
      roomStateHydratedRef.current = true;
      if (storedWishlist && Array.isArray(storedWishlist)) setWishlistPins(storedWishlist);
      if (storedCities && Array.isArray(storedCities)) {
        setVisitedCities((cur) => {
          const map = new Map<string, VisitedCityRecord>();
          for (const c of [...storedCities, ...cur]) {
            const existing = map.get(c.cityId);
            if (!existing) {
              map.set(c.cityId, c);
            } else {
              map.set(c.cityId, {
                ...existing,
                visitedByMe: existing.visitedByMe || c.visitedByMe,
                visitedByPartner: existing.visitedByPartner || c.visitedByPartner,
              });
            }
          }
          const merged = Array.from(map.values());
          return mergeVisitedCity(merged, latestUserRef.current.coord, 'me').next;
        });
      }
      if (storedHangouts && Array.isArray(storedHangouts)) setHangoutHistory(storedHangouts);
      if (storedPlaces && Array.isArray(storedPlaces)) setSavedPlaces(storedPlaces);
      if (storedChats && Array.isArray(storedChats)) setChatMessages(storedChats);
      if (storedStats && storedStats.date === getTodayDateKey()) setDailyStats(storedStats);
      if (storedTrack && storedTrack.date === getTodayDateKey() && Array.isArray(storedTrack.points)) {
        setTodayTrack(storedTrack.points);
      }
      if (storedMemories && Array.isArray(storedMemories)) setBumpMemories(storedMemories);
      if (storedPhotos && Array.isArray(storedPhotos)) setPhotoMoments(storedPhotos);
      if (storedCouple) setCoupleSettings(storedCouple);
      if (storedMood) setUser((u) => ({ ...u, moodSticker: storedMood }));
      if (storedAchievements && Array.isArray(storedAchievements)) {
        setUnlockedAchievements(storedAchievements);
      }
      setShakeEnabled(Boolean(storedShake));
      setWeatherFxEnabled(storedWeatherFx !== false);
      setGeofenceAlertsEnabled(storedGeofence !== false);

      if (savedCityId) {
        const found = CITY_PRESETS.find((c) => c.id === savedCityId);
        if (found) {
          setCity(found);
          setUser((u) => ({ ...u, coord: found.center }));
          setDemoFriends(createDemoFriends(found.center));
          exploreLoopRef.current = buildExploreLoop(found.center);
          flyTo(found.center, found.zoom);
        }
      }
      if (savedStyle && MAP_STYLES.includes(savedStyle)) setMapStyle(savedStyle);
      if (savedPrivacy) {
        setPrivacy({
          ...DEFAULT_PRIVACY_SETTINGS,
          ...savedPrivacy,
          // Always restore conservatively with sharing off until user confirms active sharing
          shareStatus: savedPrivacy.shareStatus ?? 'off',
        });
      }
      if (savedFog && Object.keys(savedFog).length > 0) setFogCells(savedFog);
      if (savedBgMode) setBgMode(savedBgMode);
      if (savedBgEnabled) setBgEnabled(savedBgEnabled);

      const nextSync: SyncConfig = savedSync
        ? {
            ...DEFAULT_SYNC_CONFIG,
            ...savedSync,
            transport:
              savedSync.transport ?? (savedSync.enabled ? 'supabase' : 'off'),
          }
        : DEFAULT_SYNC_CONFIG;

      // Never auto-connect on ?invite=... — always show explicit preview & consent modal first!
      const invite =
        typeof window !== 'undefined' && window.location.search.includes('invite=')
          ? decodeInviteCode(window.location.href)
          : null;

      const existingTabProfile = loadTabProfile();
      const chosenProfile =
        nextSync.transport === 'local-room' && existingTabProfile
          ? existingTabProfile
          : savedProfile;
      if (chosenProfile) {
        setUser((u) => ({
          ...u,
          name: chosenProfile.name || u.name,
          emoji: chosenProfile.emoji || u.emoji,
          avatarUrl: chosenProfile.avatarUrl ?? null,
          colorFrom: chosenProfile.colorFrom || u.colorFrom,
          colorTo: chosenProfile.colorTo || u.colorTo,
        }));
      }

      if (invite) {
        setPendingInvite(invite);
      }

      setSyncConfig(nextSync);

      const bat = await readBatteryInfo();
      const status = await getBackgroundKeepAliveStatus(savedBgMode || 'balanced');
      if (alive) {
        setUser((u) => ({ ...u, battery: bat.level, isCharging: bat.isCharging }));
        setBgStatus(status);
      }
    })();

    return () => {
      alive = false;
    };
  }, [flyTo, showToast]);

  // Persist settings
  useEffect(() => {
    saveJson(STORAGE_KEYS.mapStyle, mapStyle);
  }, [mapStyle]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.privacy, privacy);
  }, [privacy]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.syncConfig, syncConfig);
  }, [syncConfig]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.bgEnabled, bgEnabled);
  }, [bgEnabled]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.bgMode, bgMode);
  }, [bgMode]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.savedPlaces, savedPlaces);
  }, [savedPlaces]);

  const roomScope = useMemo(
    () => computeRoomStorageScope(syncConfig, user.id),
    [syncConfig.enabled, syncConfig.transport, syncConfig.roomCode, user.id],
  );
  activeRoomScopeRef.current = roomScope;

  // Room-scoped storage isolation: atomically reset ephemeral state & load scoped cache on room switch
  useEffect(() => {
    if (!roomStateHydratedRef.current) return;
    let alive = true;
    hydratedScopeRef.current = null;
    suppressRoomPublishRef.current = true;

    // Atomic teardown of transient peer/selection state when changing rooms
    setRealFriends([]);
    prevRealFriendsRef.current = [];
    setSelectedFriendId(null);
    setMidpointTarget(null);
    setActiveHangout(null);
    setPeekBanner(null);
    setFriendWeatherMap({});
    setFriendTrails({});

    (async () => {
      const [
        scChats,
        scStats,
        scMemories,
        scPhotos,
        scCouple,
        scWishlist,
        scCities,
        scHangouts,
        scCountdowns,
        scDelCd,
        scDelBm,
      ] = await Promise.all([
        loadJson<ChatMessage[]>(roomStorageKey(roomScope, 'chatMessages'), []),
        loadJson<DailyInteractionStats | null>(roomStorageKey(roomScope, 'dailyStats'), null),
        loadJson<BumpMemory[]>(roomStorageKey(roomScope, 'bumpMemories'), []),
        loadJson<PhotoMoment[]>(roomStorageKey(roomScope, 'photoMoments'), []),
        loadJson<CoupleSettings>(roomStorageKey(roomScope, 'coupleSettings'), { anniversaryDate: null }),
        loadJson<WishlistPin[]>(roomStorageKey(roomScope, 'wishlistPins'), []),
        loadJson<VisitedCityRecord[]>(roomStorageKey(roomScope, 'visitedCities'), []),
        loadJson<HangoutSession[]>(roomStorageKey(roomScope, 'hangoutHistory'), []),
        loadJson<CountdownEvent[]>(roomStorageKey(roomScope, 'countdowns'), []),
        loadJson<Record<string, number>>(roomStorageKey(roomScope, 'deletedCountdownIds'), {}),
        loadJson<Record<string, number>>(roomStorageKey(roomScope, 'deletedBumpIds'), {}),
      ]);
      if (!alive) return;

      // Never auto-upload legacy global caches into a joined cloud room
      setChatMessages(Array.isArray(scChats) ? scChats : []);
      setDailyStats(scStats && scStats.date === getTodayDateKey() ? scStats : createEmptyDailyStats());
      setBumpMemories(Array.isArray(scMemories) ? scMemories : []);
      setPhotoMoments(Array.isArray(scPhotos) ? scPhotos : []);
      setCoupleSettings(scCouple ?? { anniversaryDate: null });
      setWishlistPins(Array.isArray(scWishlist) ? scWishlist : []);
      setVisitedCities(Array.isArray(scCities) ? scCities : []);
      setHangoutHistory(Array.isArray(scHangouts) ? scHangouts : []);
      setCountdowns(Array.isArray(scCountdowns) ? scCountdowns : []);
      setDeletedCountdownIds(scDelCd ?? {});
      setDeletedBumpIds(scDelBm ?? {});

      hydratedScopeRef.current = roomScope;
      window.setTimeout(() => {
        suppressRoomPublishRef.current = false;
      }, 300);
    })();

    return () => {
      alive = false;
    };
  }, [roomScope]);

  useEffect(() => {
    if (hydratedScopeRef.current !== roomScope) return;
    saveJson(roomStorageKey(roomScope, 'chatMessages'), chatMessages.slice(-60));
  }, [chatMessages, roomScope]);

  useEffect(() => {
    if (hydratedScopeRef.current !== roomScope) return;
    saveJson(roomStorageKey(roomScope, 'dailyStats'), dailyStats);
  }, [dailyStats, roomScope]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.todayTrack, { date: getTodayDateKey(), points: todayTrack });
  }, [todayTrack]);

  useEffect(() => {
    if (hydratedScopeRef.current !== roomScope) return;
    saveJson(roomStorageKey(roomScope, 'bumpMemories'), bumpMemories.slice(0, 40));
  }, [bumpMemories, roomScope]);

  useEffect(() => {
    if (hydratedScopeRef.current !== roomScope) return;
    saveJson(roomStorageKey(roomScope, 'photoMoments'), photoMoments.slice(0, 20));
  }, [photoMoments, roomScope]);

  useEffect(() => {
    if (hydratedScopeRef.current !== roomScope) return;
    saveJson(roomStorageKey(roomScope, 'coupleSettings'), coupleSettings);
  }, [coupleSettings, roomScope]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.moodSticker, user.moodSticker ?? null);
  }, [user.moodSticker]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.unlockedAchievements, unlockedAchievements);
  }, [unlockedAchievements]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.shakeEnabled, shakeEnabled);
  }, [shakeEnabled]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.weatherFxEnabled, weatherFxEnabled);
  }, [weatherFxEnabled]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.geofenceAlertsEnabled, geofenceAlertsEnabled);
  }, [geofenceAlertsEnabled]);

  useEffect(() => {
    if (hydratedScopeRef.current !== roomScope) return;
    saveJson(roomStorageKey(roomScope, 'wishlistPins'), wishlistPins);
  }, [wishlistPins, roomScope]);

  useEffect(() => {
    if (hydratedScopeRef.current !== roomScope) return;
    if (visitedCities.length > 0) {
      saveJson(roomStorageKey(roomScope, 'visitedCities'), visitedCities);
    }
  }, [visitedCities, roomScope]);

  useEffect(() => {
    if (hydratedScopeRef.current !== roomScope) return;
    saveJson(roomStorageKey(roomScope, 'hangoutHistory'), hangoutHistory.slice(0, 40));
  }, [hangoutHistory, roomScope]);

  useEffect(() => {
    if (hydratedScopeRef.current !== roomScope) return;
    saveJson(roomStorageKey(roomScope, 'countdowns'), countdowns);
  }, [countdowns, roomScope]);

  useEffect(() => {
    if (hydratedScopeRef.current !== roomScope) return;
    saveJson(roomStorageKey(roomScope, 'deletedCountdownIds'), deletedCountdownIds);
  }, [deletedCountdownIds, roomScope]);

  useEffect(() => {
    if (hydratedScopeRef.current !== roomScope) return;
    saveJson(roomStorageKey(roomScope, 'deletedBumpIds'), deletedBumpIds);
  }, [deletedBumpIds, roomScope]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.autoDayNightMap, autoDayNightMap);
  }, [autoDayNightMap]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.nowPlaying, user.nowPlaying ?? null);
  }, [user.nowPlaying]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.showLandmarks, showLandmarks);
  }, [showLandmarks]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.rainbowTrailsEnabled, rainbowTrailsEnabled);
  }, [rainbowTrailsEnabled]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.trailSkin, trailSkin);
  }, [trailSkin]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.archStyle, archStyle);
  }, [archStyle]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.archLighting, archLighting);
  }, [archLighting]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.trailEngineMode, trailEngineMode);
  }, [trailEngineMode]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.trailV3Scheme, trailV3Scheme);
  }, [trailV3Scheme]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.motionSkinV4, motionSkinV4);
  }, [motionSkinV4]);

  useEffect(() => {
    saveJson(STORAGE_KEYS.visitedLandmarks, visitedLandmarkIds);
  }, [visitedLandmarkIds]);

  // Automatic 300m landmark & university check-in
  useEffect(() => {
    const nearby = findNearbyLandmarks(user.coord, 300);
    if (nearby.length === 0) return;
    setVisitedLandmarkIds((prev) => {
      const missing = nearby.filter((lm) => !prev.includes(lm.id));
      if (missing.length === 0) return prev;
      playBump();
      showToast(`🎉 已实地打卡地标「${missing[0].name}」✅`);
      return [...prev, ...missing.map((m) => m.id)];
    });
  }, [user.coord.lat, user.coord.lng, showToast]);

  // Update short neon motion trails behind moving friends
  useEffect(() => {
    setFriendTrails((prev) => updateFriendTrails(prev, friends));
  }, [friends]);

  // Keep latest room state snapshot updated for safe merging (with tombstones)
  // Only bump updatedAtMs when room-state fields actually change (not on unrelated UI renders).
  const roomStateUpdatedAtMsRef = useRef<number>(Date.now());
  useEffect(() => {
    roomStateUpdatedAtMsRef.current = Date.now();
    latestRoomStateRef.current = {
      anniversaryDate: coupleSettings.anniversaryDate,
      countdowns,
      bumpMemories,
      hangoutHistory,
      visitedCities,
      deletedCountdownIds,
      deletedBumpIds,
      version: roomStateVersion,
      updatedAtMs: roomStateUpdatedAtMsRef.current,
    };
  }, [
    coupleSettings.anniversaryDate,
    countdowns,
    bumpMemories,
    hangoutHistory,
    visitedCities,
    deletedCountdownIds,
    deletedBumpIds,
    roomStateVersion,
  ]);

  // Debounced sync of shared couple room state (anniversary, countdowns, tombstones, memories, cities)
  useEffect(() => {
    if (!roomStateHydratedRef.current || hydratedScopeRef.current !== roomScope) return;
    if (!syncConfig.enabled || syncConfig.transport === 'off' || !syncConfig.roomCode.trim()) return;
    if (suppressRoomPublishRef.current) return;
    const t = window.setTimeout(() => {
      syncClientRef.current?.publishRoomState(latestRoomStateRef.current).catch(() => undefined);
    }, 900);
    return () => window.clearTimeout(t);
  }, [
    coupleSettings.anniversaryDate,
    countdowns,
    deletedCountdownIds,
    deletedBumpIds,
    roomStateVersion,
    bumpMemories,
    hangoutHistory,
    visitedCities,
    roomScope,
    syncConfig.enabled,
    syncConfig.transport,
    syncConfig.roomCode,
  ]);

  // Automatic sunrise/sunset map theme switching driven by live weather isDay
  useEffect(() => {
    if (!autoDayNightMap || !myWeather) return;
    const desired: MapStyleId = myWeather.isDay ? 'amap-vivid' : 'amap-dark';
    setMapStyle((cur) => (cur === desired ? cur : desired));
  }, [autoDayNightMap, myWeather?.isDay]);

  // Automatically record visited Chinese cities for me
  useEffect(() => {
    setVisitedCities((prev) => {
      const res = mergeVisitedCity(prev, user.coord, 'me');
      return res.changed ? res.next : prev;
    });
  }, [user.coord.lat, user.coord.lng]);

  // Automatically record visited Chinese cities for real partners (skipping blurred/frozen)
  useEffect(() => {
    if (realFriends.length === 0) return;
    setVisitedCities((prev) => {
      let cur = prev;
      let anyChanged = false;
      for (const rf of realFriends) {
        if (rf.privacyMode === 'blurred' || rf.privacyMode === 'frozen') continue;
        const res = mergeVisitedCity(cur, rf.coord, 'partner');
        if (res.changed) {
          cur = res.next;
          anyChanged = true;
        }
      }
      return anyChanged ? cur : prev;
    });
  }, [realFriends]);

    // Hangout Mode flame detection (80m enter / 120m exit hysteresis)
  useEffect(() => {
    // Isolate demo friends from real room hangout history
    const eligible =
      syncConfig.enabled && syncConfig.transport !== 'off'
        ? realFriends.filter((f) => f.shareStatus !== 'off' && f.capturedAtMs != null)
        : friends;
    const candidate = findHangoutCandidate(user.coord, eligible, activeHangout?.friendId ?? null);
    if (candidate) {
      setActiveHangout((cur) => {
        if (cur && cur.friendId === candidate.friend.id) {
          return { ...cur, coord: candidate.midpoint };
        }
        return {
          id: `ho_${Date.now().toString(36)}`,
          friendId: candidate.friend.id,
          friendName: candidate.friend.name,
          friendEmoji: candidate.friend.emoji,
          startedAtMs: Date.now(),
          endedAtMs: null,
          coord: candidate.midpoint,
          placeName: user.placeName || city.name,
        };
      });
    } else if (activeHangout) {
      const endedAt = Date.now();
      if (endedAt - activeHangout.startedAtMs >= 60_000) {
        setHangoutHistory((prev) => [{ ...activeHangout, endedAtMs: endedAt }, ...prev].slice(0, 40));
      }
      setActiveHangout(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.coord.lat, user.coord.lng, friends, city.name, user.placeName]);

  // Secret achievement: explorer (only after user genuinely expands beyond starter fog cells)
  const initialFogCountRef = useRef<number | null>(null);
  useEffect(() => {
    const count = Object.keys(fogCells).length;
    if (initialFogCountRef.current === null) {
      initialFogCountRef.current = count;
      return;
    }
    if (count >= 10 && count >= initialFogCountRef.current + 5) {
      triggerAchievement('explorer');
    }
  }, [fogCells, triggerAchievement]);

  // Fetch live weather for user's rounded location (cached 15 min)
  const myLatBucket = user.coord.lat.toFixed(2);
  const myLngBucket = user.coord.lng.toFixed(2);
  useEffect(() => {
    let alive = true;
    fetchLiveWeather(user.coord).then((w) => {
      if (alive && w) setMyWeather(w);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myLatBucket, myLngBucket]);

  // Fetch live weather when selecting a friend (only when sharing is active & precise, rounded to 1 decimal in service)
  useEffect(() => {
    if (!selectedFriendId || !weatherFxEnabled) return;
    const f = friends.find((x) => x.id === selectedFriendId);
    if (!f) return;
    if (
      f.isRealFriend &&
      (f.shareStatus === 'off' ||
        f.capturedAtMs == null ||
        f.privacyMode === 'blurred' ||
        f.privacyMode === 'frozen')
    ) {
      return;
    }
    let alive = true;
    fetchLiveWeather(f.coord).then((w) => {
      if (alive && w) {
        setFriendWeatherMap((prev) => ({ ...prev, [f.id]: w }));
      }
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFriendId, weatherFxEnabled]);

  // Record today's track points as user moves (skip coarse indoor GPS fixes)
  useEffect(() => {
    if (user.isRealGps && !isTrackWorthyAccuracy(user.accuracyMeters)) return;
    setTodayTrack((prev) => appendTrackPoint(prev, user.coord, user.speedKmh, Date.now()));
  }, [user.coord.lat, user.coord.lng, user.speedKmh, user.isRealGps, user.accuracyMeters]);

  // Track playback animation timer
  useEffect(() => {
    if (!playbackActive || !playbackPlaying || todayTrack.length < 2) return;
    const t = window.setInterval(() => {
      setPlaybackIndex((idx) => {
        if (idx >= todayTrack.length - 1) {
          setPlaybackPlaying(false);
          return idx;
        }
        return idx + 1;
      });
    }, 450);
    return () => window.clearInterval(t);
  }, [playbackActive, playbackPlaying, todayTrack.length]);

  // Periodically refresh real device battery (every 60s) on Android/Chrome
  useEffect(() => {
    const refresh = () => {
      readBatteryInfo().then((bat) => {
        setUser((u) =>
          u.battery === bat.level && u.isCharging === bat.isCharging
            ? u
            : { ...u, battery: bat.level, isCharging: bat.isCharging },
        );
      });
    };
    const t = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(t);
  }, []);

  // Automatically match saved place name & maintain accurate stay duration
  useEffect(() => {
    const now = Date.now();
    const stay = updateStayTracker(
      stayAnchorRef.current.coord,
      stayAnchorRef.current.stayStartMs,
      user.coord,
      now,
    );
    if (stay.changed) {
      stayAnchorRef.current = { coord: stay.anchor, stayStartMs: stay.stayStartMs };
    }
    const matched = matchSavedPlace(user.coord, savedPlaces);
    const nextPlaceName = matched?.name ?? '';
    const nextPlaceEmoji = matched?.emoji ?? '';
    setUser((u) => {
      const shouldWake = stay.changed && u.moodSticker === 'sleep';
      const nextMood = shouldWake ? null : u.moodSticker;
      if (
        u.placeName === nextPlaceName &&
        u.placeEmoji === nextPlaceEmoji &&
        u.stayStartMs === stay.stayStartMs &&
        nextMood === u.moodSticker
      ) {
        return u;
      }
      if (shouldWake) {
        showToast('检测到已移动，晚安模式已自动唤醒 ☀️');
      }
      return {
        ...u,
        placeName: nextPlaceName,
        placeEmoji: nextPlaceEmoji,
        stayStartMs: stay.stayStartMs,
        moodSticker: nextMood,
      };
    });
  }, [user.coord.lat, user.coord.lng, savedPlaces, showToast]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      saveJson(STORAGE_KEYS.fogCells, fogCells);
    }, 600);
    return () => window.clearTimeout(t);
  }, [fogCells]);

  // Ensure user.id matches transport (per-tab ID for local-room, stable device ID for Supabase)
  useEffect(() => {
    const id = getOrCreateUserId(syncConfig.transport);
    setUser((u) => (u.id === id ? u : { ...u, id }));
  }, [syncConfig.transport]);

  // Connect bidirectional RealtimeSyncClient
  useEffect(() => {
    if (!syncConfig.enabled || syncConfig.transport === 'off' || !syncConfig.roomCode.trim()) {
      syncClientRef.current?.disconnect();
      syncClientRef.current = null;
      setRealFriends([]);
      setConnectionState('idle');
      return;
    }

    const myId = getOrCreateUserId(syncConfig.transport);
    const client = new RealtimeSyncClient(syncConfig, myId, {
      onPeersChange: (peers) => {
        if (geofenceEnabledRef.current && prevRealFriendsRef.current.length > 0) {
          const alerts = detectGeofenceTransitions(
            prevRealFriendsRef.current,
            peers,
            latestUserRef.current.coord,
          );
          if (alerts.length > 0) {
            const first = alerts[0];
            playPing();
            showToast(`${first.emoji} ${first.message}`);
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              try {
                new Notification('ZenPop 提醒', { body: first.message });
              } catch {
                // Ignore Notification errors on restricted webviews
              }
            }
          }
        }
        prevRealFriendsRef.current = peers;
        setRealFriends(peers);
      },
      onIncomingChat: (msg) => {
        setChatMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg].slice(-80)));
        setDailyStats((prev) => recordDailyInteraction(prev, 'receivedMsg'));
        if (!showChatDrawerRef.current) {
          setUnreadChatCount((c) => c + 1);
          playPop(5);
          showToast(`💬 ${msg.senderName}：${msg.text || '[发来一张照片]'}`);
        }
      },
      onIncomingPhoto: (moment) => {
        setPhotoMoments((prev) => (prev.some((p) => p.id === moment.id) ? prev : [moment, ...prev].slice(0, 30)));
        playPop(6);
        showToast(`📷 ${moment.authorName} 刚在地图上 po 了新照片`);
      },
      onPhotoLike: (photoId, fromName) => {
        setPhotoMoments((prev) =>
          prev.map((p) => (p.id === photoId ? { ...p, likes: p.likes + 1 } : p)),
        );
        setActivePhoto((cur) => (cur && cur.id === photoId ? { ...cur, likes: cur.likes + 1 } : cur));
        showToast(`❤️ ${fromName} 赞了你的照片`);
      },
      onPhotoDelete: (photoId) => {
        setPhotoMoments((prev) => prev.filter((p) => p.id !== photoId));
        setActivePhoto((cur) => (cur && cur.id === photoId ? null : cur));
      },
      onPhotoComment: (photoId, comment) => {
        setPhotoMoments((prev) =>
          prev.map((p) => {
            if (p.id !== photoId) return p;
            const list = p.comments ?? [];
            if (list.some((c) => c.id === comment.id)) return p;
            return { ...p, comments: [...list, comment] };
          }),
        );
        setActivePhoto((cur) => {
          if (!cur || cur.id !== photoId) return cur;
          const list = cur.comments ?? [];
          if (list.some((c) => c.id === comment.id)) return cur;
          return { ...cur, comments: [...list, comment] };
        });
        showToast(`💬 ${comment.authorName} 留言：${comment.text}`);
      },
      onRoomStateSync: (remote) => {
        const merged = mergeCoupleRoomState(latestRoomStateRef.current, remote);
        suppressRoomPublishRef.current = true;
        setCoupleSettings({ anniversaryDate: merged.anniversaryDate });
        setCountdowns(merged.countdowns);
        setDeletedCountdownIds(merged.deletedCountdownIds ?? {});
        setDeletedBumpIds(merged.deletedBumpIds ?? {});
        setRoomStateVersion(merged.version ?? 1);
        setBumpMemories(merged.bumpMemories);
        setHangoutHistory(merged.hangoutHistory);
        setVisitedCities(merged.visitedCities);
        window.setTimeout(() => {
          suppressRoomPublishRef.current = false;
        }, 1200);
      },
      onHistoryLoaded: (msgs, photos) => {
        if (msgs.length > 0) {
          setChatMessages((prev) => {
            const map = new Map(prev.map((m) => [m.id, m]));
            msgs.forEach((m) => map.set(m.id, m));
            return Array.from(map.values()).sort((a, b) => a.createdAtMs - b.createdAtMs).slice(-80);
          });
        }
        if (photos.length > 0) {
          setPhotoMoments((prev) => {
            const map = new Map(prev.map((p) => [p.id, p]));
            photos.forEach((p) => map.set(p.id, p));
            return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs).slice(0, 30);
          });
        }
      },
      onWishlistUpsert: (pin) => {
        setWishlistPins((prev) => {
          const exists = prev.some((p) => p.id === pin.id);
          return exists ? prev.map((p) => (p.id === pin.id ? pin : p)) : [pin, ...prev];
        });
        showToast(`📌 心愿清单已同步：「${pin.title}」`);
      },
      onWishlistDelete: (pinId) => {
        setWishlistPins((prev) => prev.filter((p) => p.id !== pinId));
      },
      onWishlistLoaded: (pins) => {
        setWishlistPins((prev) => {
          const map = new Map(prev.map((p) => [p.id, p]));
          pins.forEach((p) => map.set(p.id, p));
          return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
        });
      },
      onIncomingReaction: (reaction: IncomingReaction) => {
        if (reaction.kind === 'poke') {
          playPing();
          triggerHaptic('medium');
          const id = pingIdRef.current++;
          setPingWaves((prev) => [
            ...prev,
            {
              id,
              coord: latestUserRef.current.coord,
              color: '#ec4899',
              createdAtMs: Date.now(),
            },
          ]);
          window.setTimeout(() => {
            setPingWaves((prev) => prev.filter((w) => w.id !== id));
          }, 1700);
          showToast(`${reaction.fromName} 戳了你一下 📡`);
          return;
        }

        if (reaction.kind === 'bump') {
          const peer = latestRealFriendsRef.current.find((p) => p.id === reaction.fromUserId);
          if (peer) {
            setBumpEvent({
              friend: peer,
              distanceMeters: distanceMeters(latestUserRef.current.coord, peer.coord),
              timestampMs: reaction.timestampMs,
            });
          }
          triggerAchievement('first_bump');
          playBump();
          triggerHaptic('success');
          spawnEmojiBurst('🎉', { x: window.innerWidth / 2, y: window.innerHeight * 0.42 }, 16);
          return;
        }

        if (reaction.kind === 'shake_miss') {
          playBump();
          triggerHaptic('heavy');
          setShaking(true);
          window.setTimeout(() => setShaking(false), 320);
          spawnEmojiBurst('💗', { x: window.innerWidth / 2, y: window.innerHeight * 0.48 }, 14);
          spawnEmojiBurst('💕', { x: window.innerWidth / 2, y: window.innerHeight * 0.48 }, 10);
          showToast(`${reaction.fromName} 刚刚摇了摇手机，正在隔空想你 💗`);
          return;
        }

        if (reaction.kind === 'peek') {
          const ts = Date.now();
          setPeekBanner({ fromName: reaction.fromName, ts });
          window.setTimeout(() => {
            setPeekBanner((cur) => (cur && cur.ts === ts ? null : cur));
          }, 3600);
          return;
        }

        if (reaction.kind === 'heartbeat') {
          const seq = heartbeatSeqRef.current++;
          playHeartbeat();
          triggerHaptic('medium');
          setIncomingHeartbeat({ fromName: reaction.fromName, seq });
          window.setTimeout(() => {
            setIncomingHeartbeat((cur) => (cur && cur.seq === seq ? null : cur));
          }, 1600);
          return;
        }

        // Incoming emoji bomb!
        setDailyStats((prev) => recordDailyInteraction(prev, 'receivedEmoji', reaction.emoji));
        playPop(reaction.combo);
        triggerHaptic(reaction.combo >= 6 ? 'heavy' : 'light');
        if (reaction.combo >= 8) {
          setShaking(true);
          window.setTimeout(() => setShaking(false), 260);
        }
        spawnEmojiBurst(
          reaction.emoji,
          { x: window.innerWidth / 2, y: window.innerHeight * 0.52 },
          reaction.combo >= 8 ? 8 : 5,
        );
        setComboState({
          count: reaction.combo,
          emoji: reaction.emoji,
          visible: true,
        });
        if (comboTimerRef.current !== null) {
          window.clearTimeout(comboTimerRef.current);
        }
        comboTimerRef.current = window.setTimeout(() => {
          setComboState((c) => ({ ...c, visible: false, count: 0 }));
        }, 1600);
        showToast(`${reaction.fromName} 给你发来 ${reaction.emoji} x${reaction.combo}`);
      },
      onRequestSelfBroadcast: () => {
        publishSelfNow(true);
      },
      onConnectionStateChange: (state, detail) => {
        setConnectionState(state);
        if (detail && (state === 'connected' || state === 'error' || state === 'offline')) {
          showToast(detail);
        }
      },
    });

    syncClientRef.current = client;
    client.connect();

    // Immediately broadcast current safe snapshot once connected
    const initTimer = window.setTimeout(() => publishSelfNow(true), 250);
    // Periodic presence-only heartbeat (NEVER refreshes capturedAtMs!)
    const heartbeat = window.setInterval(() => {
      const snap = lastPublishedSnapshotRef.current;
      if (snap) {
        syncClientRef.current?.publishPresenceHeartbeat(snap).catch(() => undefined);
      } else {
        publishSelfNow(false);
      }
    }, 12_000);

    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(heartbeat);
      client.disconnect();
      if (syncClientRef.current === client) {
        syncClientRef.current = null;
      }
    };
  }, [
    syncConfig.enabled,
    syncConfig.transport,
    syncConfig.roomCode,
    syncConfig.supabaseUrl,
    syncConfig.supabaseAnonKey,
    publishSelfNow,
    showToast,
    spawnEmojiBurst,
  ]);

  // Fast broadcast when profile, privacy, or bubble changes
  useEffect(() => {
    publishSelfNow(true);
  }, [
    user.name,
    user.emoji,
    user.avatarUrl,
    user.colorFrom,
    user.colorTo,
    user.statusBubble,
    user.statusBubbleExpiresAt,
    user.moodSticker,
    user.nowPlaying,
    user.trailSkin,
    privacy,
    publishSelfNow,
  ]);

  // Throttled + trailing location broadcast so arrival (speedKmh=0) & every move always sync cleanly
  const lastLocBroadcastMsRef = useRef(0);
  useEffect(() => {
    if (!syncConfig.enabled || syncConfig.transport === 'off' || !syncConfig.roomCode.trim()) {
      return;
    }
    const now = Date.now();
    const isStopped = user.speedKmh < 0.5;
    if (isStopped || now - lastLocBroadcastMsRef.current >= 250) {
      lastLocBroadcastMsRef.current = now;
      publishSelfNow(isStopped);
    }
    const trailing = window.setTimeout(() => {
      lastLocBroadcastMsRef.current = Date.now();
      publishSelfNow(true);
    }, 300);
    return () => window.clearTimeout(trailing);
  }, [
    user.id,
    user.coord.lat,
    user.coord.lng,
    user.speedKmh,
    user.battery,
    user.isCharging,
    syncConfig.enabled,
    syncConfig.transport,
    syncConfig.roomCode,
    publishSelfNow,
  ]);

  // Instant bidirectional reconnect & offline catch-up on tab switch / foreground / network reconnect
  useEffect(() => {
    if (!syncConfig.enabled || syncConfig.transport === 'off' || !syncConfig.roomCode.trim()) {
      return;
    }
    const handleFocus = () => {
      if (document.visibilityState === 'hidden') return;
      syncClientRef.current?.ensureConnectedAndRefresh();
      publishSelfNow(true);
    };
    window.addEventListener('focus', handleFocus);
    window.addEventListener('online', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, [syncConfig.enabled, syncConfig.transport, syncConfig.roomCode, publishSelfNow]);

  // Manage Android Background Keep-Alive Foreground Service / Web Wake Lock
  useEffect(() => {
    let cancelled = false;
    if (bgEnabled) {
      startBackgroundKeepAlive(
        bgMode,
        latestUserRef.current,
        latestPrivacyRef.current,
        latestSyncConfigRef.current,
      ).then((st) => {
        if (!cancelled) setBgStatus(st);
      });
    } else {
      stopBackgroundKeepAlive(bgMode).then((st) => {
        if (!cancelled) setBgStatus(st);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [bgEnabled, bgMode]);

  // Keep native background service config aligned with privacy/room changes
  useEffect(() => {
    if (!bgEnabled) return;
    updateBackgroundKeepAlive(bgMode, user, privacy, syncConfig);
  }, [
    bgEnabled,
    bgMode,
    user.id,
    user.name,
    user.emoji,
    user.colorFrom,
    user.colorTo,
    privacy,
    syncConfig,
  ]);

  // Listen to native Android background location callbacks
  useEffect(() => {
    let disposed = false;
    let cleanup: () => void = () => {};
    listenNativeBackgroundLocation((loc) => {
      if (disposed) return;
      const coord = { lat: loc.lat, lng: loc.lng };
      if (
        !shouldAcceptGpsReading(lastGoodGpsRef.current, {
          coord,
          accuracyMeters: loc.accuracyMeters,
          timestampMs: loc.timestampMs,
        })
      ) {
        return;
      }
      lastGoodGpsRef.current = { coord, timestampMs: loc.timestampMs };
      setUser((u) => ({
        ...u,
        coord,
        speedKmh: loc.speedKmh,
        accuracyMeters: loc.accuracyMeters,
        isRealGps: true,
        gpsStatus: 'real',
        capturedAtMs: loc.timestampMs,
        locationSource: 'gps',
        lastUpdatedMs: loc.timestampMs,
      }));
      setFogCells((prev) => addVisitedPoint(prev, coord, loc.timestampMs).cells);
      publishSelfNow(false);
    }).then((fn) => {
      if (disposed) {
        fn();
      } else {
        cleanup = fn;
      }
    });
    return () => {
      disposed = true;
      cleanup();
    };
  }, [publishSelfNow]);

  // Real GPS watcher when enabled
  useEffect(() => {
    if (!useRealGps) {
      setUser((u) => ({ ...u, isRealGps: false, gpsStatus: 'sim' }));
      return;
    }

    let active = true;
    setUser((u) => ({ ...u, gpsStatus: 'locating' }));
    let recentered = false;

    requestCurrentPosition().then((reading) => {
      if (!active) return;
      if (reading) {
        recentered = true;
        lastGoodGpsRef.current = { coord: reading.coord, timestampMs: reading.timestampMs };
        setUser((u) => ({
          ...u,
          coord: reading.coord,
          speedKmh: reading.speedKmh,
          heading: reading.heading,
          accuracyMeters: reading.accuracyMeters,
          isRealGps: true,
          gpsStatus: 'real',
          capturedAtMs: reading.timestampMs,
          locationSource: 'gps',
          lastUpdatedMs: reading.timestampMs,
        }));
        setFogCells((prev) => addVisitedPoint(prev, reading.coord).cells);
        setDemoFriends(createDemoFriends(reading.coord));
        exploreLoopRef.current = buildExploreLoop(reading.coord);
        flyTo(reading.coord, 15.2);
        publishSelfNow(true);
        showToast('已切换到真实 GPS 定位（已自动纠偏国内坐标）');
      } else {
        setUser((u) => ({ ...u, isRealGps: false, gpsStatus: 'denied' }));
        setUseRealGps(false);
        showToast('未获取到定位权限，已保持演示模式');
      }
    });

    const stopWatch = startPositionWatch(
      (reading) => {
        if (!active) return;
        if (
          !shouldAcceptGpsReading(lastGoodGpsRef.current, {
            coord: reading.coord,
            accuracyMeters: reading.accuracyMeters,
            timestampMs: reading.timestampMs,
          })
        ) {
          return;
        }
        lastGoodGpsRef.current = { coord: reading.coord, timestampMs: reading.timestampMs };
        setUser((u) => ({
          ...u,
          coord: reading.coord,
          speedKmh: reading.speedKmh,
          heading: reading.heading,
          accuracyMeters: reading.accuracyMeters,
          isRealGps: true,
          gpsStatus: 'real',
          capturedAtMs: reading.timestampMs,
          locationSource: 'gps',
          lastUpdatedMs: reading.timestampMs,
        }));
        setFogCells((prev) => addVisitedPoint(prev, reading.coord).cells);
        publishSelfNow(false);
        if (!recentered) {
          recentered = true;
          flyTo(reading.coord, 15.2);
        }
      },
      () => {
        if (!active) return;
        setUser((u) => ({ ...u, isRealGps: false, gpsStatus: 'denied' }));
      },
    );

    return () => {
      active = false;
      stopWatch();
    };
  }, [useRealGps, flyTo, publishSelfNow, showToast]);

  // Main smooth simulation loop (pauses when tab is hidden; drops to 1 Hz when idle)
  useEffect(() => {
    const needsFastTick = syncConfig.showDemoFriends || autoExplore || isSimWalk;
    const tickMs = needsFastTick ? 200 : 1000;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      const now = Date.now();
      setNowMs(now);
      if (syncConfig.showDemoFriends) {
        setDemoFriends((prev) => tickDemoFriends(prev, tickMs / 1000, now));
      }

      const target = autoExplore
        ? exploreLoopRef.current[exploreIndexRef.current % exploreLoopRef.current.length]
        : walkTargetRef.current;
      if (target) {
        const curUser = latestUserRef.current;
        const dist = distanceMeters(curUser.coord, target);
        const stepMeters = autoExplore ? 18 : 14;

        if (dist <= stepMeters) {
          if (autoExplore) {
            exploreIndexRef.current =
              (exploreIndexRef.current + 1) % exploreLoopRef.current.length;
          } else {
            walkTargetRef.current = null;
          }
          const nextCoord = target;
          const nextSpeed = autoExplore ? 14 : 0;
          setFogCells((prevFog) => addVisitedPoint(prevFog, nextCoord, now).cells);
          setUser((prevUser) => ({
            ...prevUser,
            coord: nextCoord,
            speedKmh: nextSpeed,
            lastUpdatedMs: now,
          }));
        } else {
          const ratio = stepMeters / dist;
          const nextCoord: LatLng = {
            lat: curUser.coord.lat + (target.lat - curUser.coord.lat) * ratio,
            lng: curUser.coord.lng + (target.lng - curUser.coord.lng) * ratio,
          };
          const nextHeading = bearingDegrees(curUser.coord, target);
          setFogCells((prevFog) => addVisitedPoint(prevFog, nextCoord, now).cells);
          setUser((prevUser) => ({
            ...prevUser,
            coord: nextCoord,
            heading: nextHeading,
            speedKmh: autoExplore ? 18 : 12.5,
            lastUpdatedMs: now,
          }));
        }
      }
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [autoExplore, syncConfig.showDemoFriends, isSimWalk]);

  // Automatic Bump detection
  useEffect(() => {
    if (!isSimWalk && !autoExplore && !useRealGps) return;
    const now = Date.now();
    for (const f of friends) {
      const dist = distanceMeters(user.coord, f.coord);
      const last = lastBumpAtRef.current[f.id] ?? 0;
      if (dist <= 75 && now - last > 30_000) {
        lastBumpAtRef.current[f.id] = now;
        setBumpEvent({ friend: f, distanceMeters: dist, timestampMs: now });
        setDailyStats((prev) => recordDailyInteraction(prev, 'bump'));
        triggerAchievement('first_bump');
        if (f.isRealFriend || !syncConfig.enabled || syncConfig.transport === 'off') {
          setBumpMemories((prev) => [
            {
              id: `bm_${now.toString(36)}`,
              friendId: f.id,
              friendName: f.name,
              friendEmoji: f.emoji,
              friendAvatarUrl: f.avatarUrl ?? null,
              coord: user.coord,
              placeName: user.placeName || city.name,
              distanceMeters: dist,
              timestampMs: now,
            },
            ...prev,
          ].slice(0, 40));
        }
        playBump();
        triggerHaptic('success');
        if (f.isRealFriend && syncClientRef.current) {
          syncClientRef.current.sendReaction(f.id, {
            fromUserId: user.id,
            fromName: user.name,
            emoji: '🎉',
            combo: 1,
            kind: 'bump',
            timestampMs: now,
          });
        }
        break;
      }
    }
  }, [user.coord, user.id, user.name, friends, isSimWalk, autoExplore, useRealGps]);

  const selectedFriend = useMemo(
    () => (selectedFriendId ? friends.find((f) => f.id === selectedFriendId) ?? null : null),
    [friends, selectedFriendId],
  );

  const fogStats = useMemo(() => computeFogStats(fogCells, city), [fogCells, city]);

  const handleSelectFriend = useCallback(
    (friendId: string | null) => {
      setSelectedFriendId(friendId);
      if (!friendId) return;
      setShowBubbleComposer(false);
      const target = friends.find((f) => f.id === friendId);
      if (target) {
        if (!target.isRealFriend || (target.shareStatus !== 'off' && target.capturedAtMs != null)) {
          flyTo(target.coord, Math.max(14.8, city.zoom));
        }
        setDemoFriends((prev) =>
          prev.map((f) => (f.id === friendId ? { ...f, unreadCount: 0 } : f)),
        );
      }
    },
    [friends, flyTo, city.zoom],
  );

  const handlePeekFriend = useCallback(
    (target: Friend) => {
      const now = Date.now();
      const lastPeek = lastPeekSentRef.current[target.id] ?? 0;
      if (now - lastPeek < 8_000) {
        showToast('刚刚已经打过招呼啦，稍等几秒再戳哦');
        return;
      }
      lastPeekSentRef.current[target.id] = now;
      playPop(4);
      if (target.isRealFriend && syncClientRef.current) {
        syncClientRef.current.sendReaction(target.id, {
          fromUserId: user.id,
          fromName: user.name,
          emoji: '👀',
          combo: 1,
          kind: 'peek',
          timestampMs: now,
        });
      }
      showToast(`已向 ${target.name} 打招呼 👀`);
    },
    [user.id, user.name, showToast],
  );

  const handleSendEmoji = useCallback(
    (emoji: string, sourceEvent?: { clientX: number; clientY: number }) => {
      setComboState((prev) => {
        const nextCount = prev.visible && prev.emoji === emoji ? prev.count + 1 : 1;
        playPop(nextCount);
        triggerHaptic(nextCount >= 10 ? 'heavy' : 'light');

        if (nextCount >= 8 && nextCount % 4 === 0) {
          setShaking(true);
          window.setTimeout(() => setShaking(false), 260);
        }

        const origin = sourceEvent
          ? { x: sourceEvent.clientX, y: sourceEvent.clientY - 20 }
          : selectedFriendId && getFriendScreenPosRef.current?.(selectedFriendId)
            ? getFriendScreenPosRef.current(selectedFriendId)!
            : { x: window.innerWidth / 2, y: window.innerHeight * 0.55 };

        spawnEmojiBurst(emoji, origin, nextCount >= 10 ? 7 : 4);
        setDailyStats((s) => recordDailyInteraction(s, 'sentEmoji', emoji));
        checkNightOwl();
        if (nextCount >= 10) {
          triggerAchievement('emoji_storm');
        }

        if (selectedFriendId) {
          const target = friends.find((f) => f.id === selectedFriendId);
          const fOrigin = getFriendScreenPosRef.current?.(selectedFriendId);
          if (fOrigin) spawnEmojiBurst(emoji, fOrigin, 2);

          if (target?.isRealFriend && syncClientRef.current) {
            syncClientRef.current.sendReaction(target.id, {
              fromUserId: user.id,
              fromName: user.name,
              emoji,
              combo: nextCount,
              kind: 'emoji',
              timestampMs: Date.now(),
            });
          } else if (nextCount === 6 && target && !target.isRealFriend) {
            const reply = pickFriendReply();
            window.setTimeout(() => {
              setDemoFriends((list) =>
                list.map((f) =>
                  f.id === selectedFriendId
                    ? { ...f, statusBubble: reply, statusBubbleExpiresAt: Date.now() + 20_000 }
                    : f,
                ),
              );
              showToast(`好友回复：“${reply}”`);
            }, 600);
          }
        }

        if (comboTimerRef.current !== null) {
          window.clearTimeout(comboTimerRef.current);
        }
        comboTimerRef.current = window.setTimeout(() => {
          setComboState((c) => ({ ...c, visible: false, count: 0 }));
        }, 1450);

        return { count: nextCount, emoji, visible: true };
      });
    },
    [selectedFriendId, friends, user.id, user.name, spawnEmojiBurst, showToast],
  );

  const handlePoke = useCallback(
    (friend: Friend) => {
      playPing();
      triggerHaptic('medium');
      const id = pingIdRef.current++;
      setPingWaves((prev) => [
        ...prev,
        { id, coord: friend.coord, color: friend.colorFrom, createdAtMs: Date.now() },
      ]);
      window.setTimeout(() => {
        setPingWaves((prev) => prev.filter((w) => w.id !== id));
      }, 1700);
      if (friend.isRealFriend && syncClientRef.current) {
        syncClientRef.current.sendReaction(friend.id, {
          fromUserId: user.id,
          fromName: user.name,
          emoji: '📡',
          combo: 1,
          kind: 'poke',
          timestampMs: Date.now(),
        });
      }
      showToast(`已向 ${friend.name} 发送雷达戳一戳 📡`);
    },
    [user.id, user.name, showToast],
  );

  const handleBumpTest = useCallback(
    (friend: Friend) => {
      const dist = distanceMeters(user.coord, friend.coord);
      const now = Date.now();
      setBumpEvent({
        friend,
        distanceMeters: Math.min(dist, 28),
        timestampMs: now,
      });
      setDailyStats((prev) => recordDailyInteraction(prev, 'bump'));
      triggerAchievement('first_bump');
      checkNightOwl();
      setBumpMemories((prev) => [
        {
          id: `bm_${now.toString(36)}`,
          friendId: friend.id,
          friendName: friend.name,
          friendEmoji: friend.emoji,
          friendAvatarUrl: friend.avatarUrl ?? null,
          coord: user.coord,
          placeName: user.placeName || city.name,
          distanceMeters: Math.min(dist, 28),
          timestampMs: now,
        },
        ...prev,
      ].slice(0, 40));
      playBump();
      triggerHaptic('success');
      spawnEmojiBurst('🎉', { x: window.innerWidth / 2, y: window.innerHeight * 0.45 }, 14);
      spawnEmojiBurst('✨', { x: window.innerWidth / 2, y: window.innerHeight * 0.45 }, 10);
      if (friend.isRealFriend && syncClientRef.current) {
        syncClientRef.current.sendReaction(friend.id, {
          fromUserId: user.id,
          fromName: user.name,
          emoji: '🎉',
          combo: 1,
          kind: 'bump',
          timestampMs: Date.now(),
        });
      }
    },
    [user.coord, user.id, user.name, spawnEmojiBurst],
  );

  const handleStopSharing = useCallback(() => {
    playFreeze();
    setPrivacy((prev) => ({ ...prev, shareStatus: 'off' }));
    setUseRealGps(false);
    setBgEnabled(false);
    syncClientRef.current?.publishStopSharing(latestUserRef.current).catch(() => undefined);
    lastPublishedSnapshotRef.current = null;
    showToast('已立即停止位置共享并关闭后台守护 🙈');
  }, [showToast]);

  const handleAcceptInvite = useCallback(
    (invite: InvitePayload) => {
      setPendingInvite(null);
      try {
        const cleanUrl = `${window.location.origin}${window.location.pathname}`;
        window.history.replaceState({}, '', cleanUrl);
      } catch {
        // Ignore history error
      }
      // Safe default: ALWAYS pause sharing when joining a room until user explicitly toggles ON
      setPrivacy((prev) => ({ ...prev, shareStatus: 'off' }));
      setUseRealGps(false);
      setBgEnabled(false);
      if (invite.transport === 'local-room') {
        const existingTabProfile = loadTabProfile();
        const partnerProfile: UserProfile = existingTabProfile ?? {
          id: getOrCreateUserId('local-room'),
          name: '宝贝',
          emoji: '🥰',
          avatarUrl: null,
          colorFrom: '#ec4899',
          colorTo: '#f59e0b',
        };
        saveTabProfile(partnerProfile);
        setUser((u) => ({
          ...u,
          id: getOrCreateUserId('local-room'),
          name: partnerProfile.name,
          emoji: partnerProfile.emoji,
          avatarUrl: partnerProfile.avatarUrl ?? null,
          colorFrom: partnerProfile.colorFrom,
          colorTo: partnerProfile.colorTo,
          coord: {
            lat: u.coord.lat + 0.0018,
            lng: u.coord.lng + 0.0022,
          },
          locationSource: 'demo',
          capturedAtMs: null,
        }));
      }
      setSyncConfig((prev) => ({
        ...prev,
        enabled: true,
        transport: invite.transport,
        roomCode: invite.roomCode,
        supabaseUrl: invite.supabaseUrl ?? prev.supabaseUrl,
        supabaseAnonKey: invite.supabaseAnonKey ?? prev.supabaseAnonKey,
        showDemoFriends: false,
      }));
      showToast(`已加入房间「${invite.roomCode}」（默认已暂停共享）💕`);
    },
    [showToast],
  );

  const handleDeclineInvite = useCallback(() => {
    setPendingInvite(null);
    try {
      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState({}, '', cleanUrl);
    } catch {
      // Ignore history error
    }
    showToast('已取消加入该邀请');
  }, [showToast]);

  const handleLeaveRoom = useCallback(async () => {
    await syncClientRef.current?.leaveRoom();
    syncClientRef.current = null;
    lastPublishedSnapshotRef.current = null;
    setPrivacy((prev) => ({ ...prev, shareStatus: 'off' }));
    setUseRealGps(false);
    setBgEnabled(false);
    setSyncConfig((prev) => ({
      ...prev,
      enabled: false,
      transport: 'off',
      roomCode: '',
      showDemoFriends: true,
    }));
    showToast('已退出房间并停止位置共享');
  }, [showToast]);

  const handleSelectCity = useCallback(
    (nextCity: CityPreset) => {
      setCity(nextCity);
      saveJson(STORAGE_KEYS.cityId, nextCity.id);
      setUseRealGps(false);
      setAutoExplore(false);
      walkTargetRef.current = null;
      setUser((u) => ({
        ...u,
        coord: nextCity.center,
        speedKmh: 0,
        gpsStatus: 'sim',
        locationSource: 'demo',
        capturedAtMs: null,
      }));
      setDemoFriends(createDemoFriends(nextCity.center));
      setFogCells(seedStarterFog(nextCity.center));
      exploreLoopRef.current = buildExploreLoop(nextCity.center);
      exploreIndexRef.current = 0;
      setSelectedFriendId(null);
      flyTo(nextCity.center, nextCity.zoom);
      window.setTimeout(() => publishSelfNow(true), 120);
      showToast(`已切换到 ${nextCity.name}`);
    },
    [flyTo, publishSelfNow, showToast],
  );

  const handleSaveProfile = useCallback(
    (next: UserProfile) => {
      setUser((u) => ({
        ...u,
        name: next.name,
        emoji: next.emoji,
        avatarUrl: next.avatarUrl,
        colorFrom: next.colorFrom,
        colorTo: next.colorTo,
      }));
      if (latestSyncConfigRef.current.transport === 'local-room') {
        saveTabProfile(next);
      } else {
        saveJson(STORAGE_KEYS.profile, next);
      }
      showToast('头像与昵称已更新并同步 ✨');
    },
    [showToast],
  );

  const handlePublishBubble = useCallback(
    (text: string, durationMinutes: number) => {
      const expiresAt = Date.now() + durationMinutes * 60_000;
      setUser((u) => ({
        ...u,
        statusBubble: text,
        statusBubbleExpiresAt: expiresAt,
      }));
      playPop(4);
      checkNightOwl();
      showToast(`已发送气泡：“${text}”`);
    },
    [showToast, checkNightOwl],
  );

  const handleClearBubble = useCallback(() => {
    setUser((u) => ({ ...u, statusBubble: '', statusBubbleExpiresAt: 0 }));
    showToast('已清除状态气泡');
  }, [showToast]);

  const handleSaveNowPlaying = useCallback(
    (next: NowPlayingInfo | null) => {
      setUser((u) => ({ ...u, nowPlaying: next }));
      if (next?.title) {
        playPop(5);
        showToast(`已挂上黑胶听歌：《${next.title}》🎵`);
      } else {
        showToast('已清空正在听的歌');
      }
    },
    [showToast],
  );

  const handleSelectMoodSticker = useCallback(
    (moodId: MoodStickerId) => {
      setUser((u) => ({ ...u, moodSticker: moodId }));
      playPop(4);
      checkNightOwl();
      if (!moodId) {
        showToast('已清除状态贴纸');
        return;
      }
      const meta = getMoodMeta(moodId);
      if (moodId === 'sleep') {
        triggerAchievement('goodnight');
        showToast('已开启晚安睡觉模式 💤（移动后自动唤醒）');
      } else if (meta) {
        showToast(`已切换状态贴纸：${meta.emoji} ${meta.label}`);
      }
    },
    [showToast, triggerAchievement, checkNightOwl],
  );

  const handleShakeAction = useCallback(() => {
    const curUser = latestUserRef.current;
    const allFriends = latestFriendsRef.current;
    const partner =
      latestRealFriendsRef.current[0] ??
      (selectedFriendId ? allFriends.find((f) => f.id === selectedFriendId) : null) ??
      allFriends[0] ??
      null;

    checkNightOwl();

    if (partner && distanceMeters(curUser.coord, partner.coord) <= 100) {
      handleBumpTest(partner);
      return;
    }

    // Remote shake-to-miss-you!
    playBump();
    triggerHaptic('heavy');
    setShaking(true);
    window.setTimeout(() => setShaking(false), 300);
    spawnEmojiBurst('💗', { x: window.innerWidth / 2, y: window.innerHeight * 0.48 }, 14);
    spawnEmojiBurst('✨', { x: window.innerWidth / 2, y: window.innerHeight * 0.48 }, 8);
    triggerAchievement('shake_miss');

    if (partner?.isRealFriend && syncClientRef.current) {
      syncClientRef.current.sendReaction(partner.id, {
        fromUserId: curUser.id,
        fromName: curUser.name,
        emoji: '💗',
        combo: 1,
        kind: 'shake_miss',
        timestampMs: Date.now(),
      });
      showToast(`已隔空摇一摇想念 ${partner.name} 💗`);
    } else {
      showToast('已发出隔空想你信号 💗');
    }
  }, [selectedFriendId, handleBumpTest, spawnEmojiBurst, triggerAchievement, checkNightOwl, showToast]);

  // Listen to physical phone shake when enabled
  useEffect(() => {
    if (!shakeEnabled) return;
    const stop = startShakeDetector(() => {
      handleShakeAction();
    });
    return stop;
  }, [shakeEnabled, handleShakeAction]);

  const handleToggleMidpoint = useCallback(
    (friend: Friend) => {
      setMidpointTarget((cur) => {
        if (cur && cur.friendId === friend.id) {
          showToast('已关闭约会中点');
          return null;
        }
        const mid = computeMidpoint(latestUserRef.current.coord, friend.coord);
        const myDistM = distanceMeters(latestUserRef.current.coord, mid);
        const friendDistM = distanceMeters(friend.coord, mid);
        flyTo(mid, Math.max(13, city.zoom - 1));
        setSelectedFriendId(null);
        triggerAchievement('midpoint_date');
        showToast(`已标出与「${friend.name}」的约会中点 💑`);
        return {
          friendId: friend.id,
          friendName: friend.name,
          coord: mid,
          myDistM,
          friendDistM,
        };
      });
    },
    [flyTo, city.zoom, triggerAchievement, showToast],
  );

  const handleCycleMapStyle = useCallback(() => {
    setMapStyle((prev) => {
      const next = MAP_STYLES[(MAP_STYLES.indexOf(prev) + 1) % MAP_STYLES.length];
      const names: Record<MapStyleId, string> = {
        'amap-vivid': '高德活力地图',
        'amap-dark': '高德暗夜霓虹',
        'amap-satellite': '高德卫星航拍',
        'osm-global': '全球底图 (Carto)',
      };
      showToast(`已切换：${names[next]}`);
      return next;
    });
  }, [showToast]);

  const handleToggleSound = useCallback(() => {
    setSoundMutedState((prev) => {
      const next = !prev;
      setSoundMuted(next);
      return next;
    });
  }, []);

  const handleToggleFog = useCallback(() => {
    setFogEnabled((prev) => {
      const next = !prev;
      playFreeze();
      showToast(next ? '已开启足迹迷雾 · 移动即可点亮城市' : '已关闭足迹迷雾');
      return next;
    });
  }, [showToast]);

  const handleMapClickCoord = useCallback(
    (wgsCoord: LatLng) => {
      if (isPlacingWish) {
        setPendingWishCoord(wgsCoord);
        setIsPlacingWish(false);
        setSelectedWishlistPin(null);
        setShowWishlistModal(true);
        playPop(4);
        return;
      }
      walkTargetRef.current = wgsCoord;
      setAutoExplore(false);
      playPop(2);
      showToast('正在漫步前往目标位置…');
    },
    [isPlacingWish, showToast],
  );

  const handleSendHeartbeatPulse = useCallback(() => {
    playHeartbeat();
    triggerHaptic('light');
    const partner =
      latestRealFriendsRef.current[0] ??
      (selectedFriendId ? latestFriendsRef.current.find((f) => f.id === selectedFriendId) : null) ??
      null;
    if (partner?.isRealFriend && syncClientRef.current) {
      syncClientRef.current.sendReaction(partner.id, {
        fromUserId: user.id,
        fromName: user.name,
        emoji: '💓',
        combo: 1,
        kind: 'heartbeat',
        timestampMs: Date.now(),
      });
    }
  }, [selectedFriendId, user.id, user.name]);

  const handleCreateWishlistPin = useCallback(
    (payload: { title: string; category: WishlistCategory; note: string; coord: LatLng }) => {
      const meta = getWishlistCategoryMeta(payload.category);
      const pin: WishlistPin = {
        id: `wp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        roomCode: syncConfig.roomCode.trim() || 'local',
        title: payload.title,
        category: payload.category,
        emoji: meta.emoji,
        note: payload.note,
        coord: payload.coord,
        status: 'want',
        createdBy: user.name,
        createdAtMs: Date.now(),
        visitedAtMs: null,
      };
      setWishlistPins((prev) => [pin, ...prev]);
      setPendingWishCoord(null);
      playPop(5);
      flyTo(pin.coord, Math.max(15, city.zoom));
      showToast(`已插下心愿钉：${pin.emoji} ${pin.title}`);
      syncClientRef.current?.upsertWishlistPin(pin).catch(() => undefined);
    },
    [syncConfig.roomCode, user.name, flyTo, city.zoom, showToast],
  );

  const handleToggleWishlistStatus = useCallback(
    (pin: WishlistPin) => {
      const updated = toggleWishlistStatus(pin);
      setWishlistPins((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      playBump();
      showToast(
        updated.status === 'visited'
          ? `已和另一半打卡「${updated.title}」✅`
          : `已将「${updated.title}」改回想去`,
      );
      syncClientRef.current?.upsertWishlistPin(updated).catch(() => undefined);
    },
    [showToast],
  );

  const handleDeleteWishlistPin = useCallback(
    (pinId: string) => {
      setWishlistPins((prev) => prev.filter((p) => p.id !== pinId));
      showToast('已删除心愿钉');
      syncClientRef.current?.deleteWishlistPin(pinId).catch(() => undefined);
    },
    [showToast],
  );

  const handleExportBackup = useCallback(() => {
    const json = serializeBackup({
      coupleSettings,
      countdowns,
      fogCells,
      savedPlaces,
      bumpMemories,
      hangoutHistory,
      visitedCities,
      wishlistPins,
      unlockedAchievements,
      photoMoments,
    });
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ZenPop-回忆备份-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('回忆备份已导出 💾');
  }, [
    coupleSettings,
    countdowns,
    fogCells,
    savedPlaces,
    bumpMemories,
    hangoutHistory,
    visitedCities,
    wishlistPins,
    unlockedAchievements,
    photoMoments,
    showToast,
  ]);

  const handleImportBackup = useCallback(
    (jsonText: string) => {
      const data = parseBackup(jsonText);
      if (!data) {
        showToast('备份文件格式无效，请选择 ZenPop 导出的 JSON');
        return;
      }
      if (data.coupleSettings.anniversaryDate) setCoupleSettings(data.coupleSettings);
      if (data.countdowns && data.countdowns.length > 0) setCountdowns(data.countdowns);
      if (Object.keys(data.fogCells).length > 0) setFogCells(data.fogCells);
      if (data.savedPlaces.length > 0) setSavedPlaces(data.savedPlaces);
      if (data.bumpMemories.length > 0) setBumpMemories(data.bumpMemories);
      if (data.hangoutHistory.length > 0) setHangoutHistory(data.hangoutHistory);
      if (data.visitedCities.length > 0) setVisitedCities(data.visitedCities);
      if (data.wishlistPins.length > 0) setWishlistPins(data.wishlistPins);
      if (data.unlockedAchievements.length > 0) setUnlockedAchievements(data.unlockedAchievements);
      if (data.photoMoments.length > 0) setPhotoMoments(data.photoMoments);
      playBump();
      showToast('已成功恢复回忆备份 🎉');
    },
    [showToast],
  );

  const handleCheckUpdate = useCallback(async () => {
    setCheckingUpdate(true);
    try {
      const info = await checkForAppUpdate();
      if (!info.checked) {
        const msg = `检查失败：${info.notes}`;
        setUpdateStatusText(msg);
        showToast('暂无法连接更新源，请稍后重试');
      } else if (info.hasUpdate) {
        const msg = `发现新版本 v${info.latestVersion}！${info.notes ? `（${info.notes}）` : ''}点右侧按钮下载更新`;
        setUpdateStatusText(msg);
        showToast(`发现新版本 v${info.latestVersion} 🎉`);
      } else {
        const msg = info.notes
          ? `当前已是最新版本 v${info.currentVersion}（${info.notes}）`
          : `当前已是最新版本 v${info.currentVersion} ✓`;
        setUpdateStatusText(msg);
        showToast(`当前已是最新版本 v${info.currentVersion}`);
      }
    } finally {
      setCheckingUpdate(false);
    }
  }, [showToast]);

  const globalEffectiveShareStatus: ShareStatus = getEffectiveShareStatus(privacy, nowMs);

  const currentProfile: UserProfile = {
    id: user.id,
    name: user.name,
    emoji: user.emoji,
    avatarUrl: user.avatarUrl,
    colorFrom: user.colorFrom,
    colorTo: user.colorTo,
  };

  const daysTogether = useMemo(
    () => computeDaysTogether(coupleSettings.anniversaryDate),
    [coupleSettings.anniversaryDate],
  );

  // Push latest partner snapshot to native Android 4x2 home screen widget
  useEffect(() => {
    const partner = realFriends[0] ?? friends[0] ?? null;
    if (!partner) return;
    const mood = getMoodMeta(partner.moodSticker);
    const dist = distanceMeters(user.coord, partner.coord);
    const placeLabel =
      partner.placeName && partner.placeName !== '实时在线'
        ? `${partner.placeEmoji} ${partner.placeName}`
        : '实时在线';
    const d = new Date();
    const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    updateAndroidWidget({
      partnerTitle: `${partner.emoji} ${partner.name}${mood ? ` · ${mood.emoji}${mood.label}` : ''}`,
      partnerPlace: `${placeLabel} · 距你 ${formatDistance(dist)}`,
      batteryText:
        partner.battery === null
          ? '🍎 iOS 网页端'
          : `${partner.isCharging ? '⚡充电中 ' : '电量 '}${partner.battery}%`,
      daysText: daysTogether !== null ? `第 ${daysTogether} 天` : '',
      updatedText: hm,
    }).catch(() => undefined);
  }, [realFriends, friends, user.coord.lat, user.coord.lng, daysTogether]);

  const nearestCountdown = useMemo(() => {
    const picked = pickNearestCountdown(countdowns);
    if (!picked) return null;
    return {
      title: picked.event.title,
      emoji: picked.event.emoji,
      daysLeft: picked.daysLeft,
    };
  }, [countdowns]);

  const replayCoord: LatLng | null =
    playbackActive && todayTrack.length >= 2
      ? {
          lat: todayTrack[Math.min(playbackIndex, todayTrack.length - 1)].lat,
          lng: todayTrack[Math.min(playbackIndex, todayTrack.length - 1)].lng,
        }
      : null;

  const handleSendChatMessage = useCallback(
    (text: string) => {
      const msg: ChatMessage = {
        id: `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        roomCode: syncConfig.roomCode.trim() || 'local',
        senderId: user.id,
        senderName: user.name,
        senderEmoji: user.emoji,
        senderAvatarUrl: user.avatarUrl,
        text,
        createdAtMs: Date.now(),
        deliveryStatus: syncConfig.enabled && syncConfig.transport !== 'off' ? 'pending' : 'sent',
      };
      setChatMessages((prev) => [...prev, msg].slice(-80));
      setDailyStats((prev) => recordDailyInteraction(prev, 'sentMsg'));
      playPop(3);
      checkNightOwl();
      // Auto-wake from sleep mode when sending a message
      setUser((u) => (u.moodSticker === 'sleep' ? { ...u, moodSticker: null } : u));
      if (syncClientRef.current) {
        syncClientRef.current
          .sendChatMessage(msg)
          .then((res) => {
            setChatMessages((prev) =>
              prev.map((m) =>
                m.id === msg.id ? { ...m, deliveryStatus: res.ok ? 'sent' : 'failed' } : m,
              ),
            );
            if (!res.ok) {
              showToast(`消息发送失败：${res.error || '请点击重试'}`);
            }
          })
          .catch(() => {
            setChatMessages((prev) =>
              prev.map((m) => (m.id === msg.id ? { ...m, deliveryStatus: 'failed' } : m)),
            );
          });
      }
    },
    [syncConfig.enabled, syncConfig.transport, syncConfig.roomCode, user, checkNightOwl, showToast],
  );

  const handleRetryChatMessage = useCallback(
    (msg: ChatMessage) => {
      setChatMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, deliveryStatus: 'pending' } : m)),
      );
      if (!syncClientRef.current) {
        setChatMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, deliveryStatus: 'failed' } : m)),
        );
        showToast('尚未连接到房间，请先检查联机状态');
        return;
      }
      syncClientRef.current
        .sendChatMessage(msg)
        .then((res) => {
          setChatMessages((prev) =>
            prev.map((m) =>
              m.id === msg.id ? { ...m, deliveryStatus: res.ok ? 'sent' : 'failed' } : m,
            ),
          );
          if (res.ok) showToast('消息重发成功 ✓');
        })
        .catch(() => {
          setChatMessages((prev) =>
            prev.map((m) => (m.id === msg.id ? { ...m, deliveryStatus: 'failed' } : m)),
          );
        });
    },
    [showToast],
  );

  const handleSendVoiceMessage = useCallback(
    (audioUrl: string, durationSec: number) => {
      const msg: ChatMessage = {
        id: `voice_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        roomCode: syncConfig.roomCode.trim() || 'local',
        senderId: user.id,
        senderName: user.name,
        senderEmoji: user.emoji,
        senderAvatarUrl: user.avatarUrl,
        text: `[语音 ${durationSec}"]`,
        audioUrl,
        audioDurationSec: durationSec,
        createdAtMs: Date.now(),
      };
      setChatMessages((prev) => [...prev, msg].slice(-80));
      setDailyStats((prev) => recordDailyInteraction(prev, 'sentMsg'));
      playPop(5);
      checkNightOwl();
      showToast(`已发送 ${durationSec} 秒语音条 🎙️`);
      if (syncClientRef.current) {
        syncClientRef.current.sendChatMessage(msg).catch(() => undefined);
      }
    },
    [syncConfig.roomCode, user, checkNightOwl, showToast],
  );

  const handlePostPhotoMoment = useCallback(
    (imageUrl: string, caption: string, includeLocation: boolean) => {
      const now = Date.now();
      const rawPlace = user.placeName ? `${user.placeEmoji} ${user.placeName}` : city.name;
      const safeLoc = sanitizePhotoLocation(
        user.coord,
        rawPlace,
        city.center,
        city.name,
        privacy,
        includeLocation,
        now,
      );
      const moment: PhotoMoment = {
        id: `pm_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        roomCode: syncConfig.roomCode.trim() || 'local',
        authorId: user.id,
        authorName: user.name,
        authorEmoji: user.emoji,
        authorAvatarUrl: user.avatarUrl,
        imageUrl,
        caption,
        coord: safeLoc.coord,
        placeName: safeLoc.placeName,
        likes: 0,
        createdAtMs: now,
      };
      setPhotoMoments((prev) => [moment, ...prev].slice(0, 30));
      const chatMsg: ChatMessage = {
        id: `msg_${now.toString(36)}_p`,
        roomCode: moment.roomCode,
        senderId: user.id,
        senderName: user.name,
        senderEmoji: user.emoji,
        senderAvatarUrl: user.avatarUrl,
        text: caption || 'po 了一张新照片 📷',
        photoUrl: imageUrl,
        createdAtMs: now,
      };
      setChatMessages((prev) => [...prev, chatMsg].slice(-80));
      setDailyStats((prev) => recordDailyInteraction(prev, 'sentMsg'));
      triggerAchievement('first_photo');
      checkNightOwl();
      playBump();
      showToast(
        safeLoc.isCoarse
          ? '照片已发送（已自动保护精确位置）📷✨'
          : '照片已钉在地图上并发送给对方 📷✨',
      );
      if (syncClientRef.current) {
        syncClientRef.current.publishPhotoMoment(moment).catch(() => undefined);
        syncClientRef.current.sendChatMessage(chatMsg).catch(() => undefined);
      }
    },
    [syncConfig.roomCode, user, city.name, city.center, privacy, showToast, triggerAchievement, checkNightOwl],
  );

  const handleLikePhoto = useCallback(
    (moment: PhotoMoment) => {
      const nextLikes = moment.likes + 1;
      setPhotoMoments((prev) =>
        prev.map((p) => (p.id === moment.id ? { ...p, likes: nextLikes } : p)),
      );
      setActivePhoto((cur) => (cur && cur.id === moment.id ? { ...cur, likes: nextLikes } : cur));
      playPop(8);
      triggerHaptic('light');
      if (syncClientRef.current) {
        syncClientRef.current.likePhotoMoment(moment.id, nextLikes, user.name).catch(() => undefined);
      }
    },
    [user.name],
  );

  const handleDeletePhoto = useCallback(
    (moment: PhotoMoment) => {
      setPhotoMoments((prev) => prev.filter((p) => p.id !== moment.id));
      setActivePhoto((cur) => (cur && cur.id === moment.id ? null : cur));
      showToast('已删除照片 🗑️');
      syncClientRef.current?.deletePhotoMoment(moment.id).catch(() => undefined);
    },
    [showToast],
  );

  const handleCommentPhoto = useCallback(
    (moment: PhotoMoment, text: string) => {
      const comment: PhotoComment = {
        id: `cm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        authorId: user.id,
        authorName: user.name,
        text,
        createdAtMs: Date.now(),
      };
      const nextComments = [...(moment.comments ?? []), comment];
      setPhotoMoments((prev) =>
        prev.map((p) => (p.id === moment.id ? { ...p, comments: nextComments } : p)),
      );
      setActivePhoto((cur) => (cur && cur.id === moment.id ? { ...cur, comments: nextComments } : cur));
      playPop(5);
      syncClientRef.current?.commentPhotoMoment(moment.id, nextComments, comment).catch(() => undefined);
    },
    [user.id, user.name],
  );

  const handleAddCountdown = useCallback(
    (ev: Omit<CountdownEvent, 'id'>) => {
      const item: CountdownEvent = {
        id: `cd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        ...ev,
      };
      setCountdowns((prev) => [...prev, item]);
      playPop(5);
      showToast(`已添加倒数日：${item.emoji} ${item.title}`);
    },
    [showToast],
  );

  const handleDeleteCountdown = useCallback(
    (id: string) => {
      setCountdowns((prev) => prev.filter((c) => c.id !== id));
      setDeletedCountdownIds((prev) => ({ ...prev, [id]: Date.now() }));
      setRoomStateVersion((v) => v + 1);
      showToast('已删除倒数日');
    },
    [showToast],
  );

  const isDarkUi = mapStyle === 'amap-dark' || mapStyle === 'amap-satellite';

  return (
    <div className={`relative h-full w-full overflow-hidden bg-slate-950 ${isDarkUi ? 'zen-theme-dark' : 'zen-theme-light'} ${shaking ? 'zen-shake' : ''}`}>
      <ZenMap
        paused={showTrailLab || showLandmarkLab || showGallery}
        mapStyle={mapStyle}
        user={user}
        friends={friends}
        selectedFriendId={selectedFriendId}
        privacy={privacy}
        fogEnabled={fogEnabled}
        fogCells={fogCells}
        pingWaves={pingWaves}
        photoMoments={photoMoments}
        trackPoints={todayTrack}
        replayCoord={replayCoord}
        midpoint={midpointTarget}
        hangout={activeHangout}
        wishlistPins={wishlistPins}
        friendTrails={friendTrails}
        rainbowTrailsEnabled={rainbowTrailsEnabled}
        trailSkin={trailSkin}
        trailEngineMode={trailEngineMode}
        trailV3Scheme={trailV3Scheme}
        motionSkinV4={motionSkinV4}
        showLandmarks={showLandmarks}
        archStyle={archStyle}
        archLighting={archLighting}
        visitedLandmarkIds={visitedLandmarkIds}
        isPlacingWish={isPlacingWish}
        isSimWalk={isSimWalk}
        pitch3d={pitch3d}
        cameraCommand={cameraCommand}
        onSelectFriend={handleSelectFriend}
        onSelectPhoto={(pm) => {
          setActivePhoto(pm);
          flyTo(pm.coord, 16);
        }}
        onSelectWishlistPin={(pin) => {
          setSelectedWishlistPin(pin);
          setPendingWishCoord(null);
          setShowWishlistModal(true);
          flyTo(pin.coord, Math.max(15, city.zoom));
        }}
        onSelectLandmark={(lm) => {
          setActiveLandmark(lm);
          flyTo(lm.coord, 14.8);
        }}
        onMapClickCoord={handleMapClickCoord}
        onTileFallback={(reason) => setMapHealthIssue(reason)}
        onTileHealthy={() => setMapHealthIssue((cur) => (cur === 'tiles' || cur === 'offline' ? null : cur))}
        getFriendScreenPosRef={getFriendScreenPosRef}
      />

      {mapHealthIssue && (
        <div className="pointer-events-none fixed left-0 right-0 top-[112px] z-40 flex justify-center px-3">
          <div className="pointer-events-auto aa-hud-pill flex max-w-sm items-center gap-2 rounded-full border-amber-400/50 px-3 py-1.5 text-[11px] font-bold">
            <span>
              {mapHealthIssue === 'offline'
                ? '📡 当前网络离线 · 好友与地点列表仍可查看'
                : mapHealthIssue === 'webgl'
                  ? '🧩 3D 渲染已自动降级为 2D 地标图标'
                  : '🗺️ 底图瓦片加载异常'}
            </span>
            {mapHealthIssue === 'tiles' && (
              <button
                type="button"
                onClick={() => {
                  const next: MapStyleId = mapStyle === 'osm-global' ? 'amap-vivid' : 'osm-global';
                  setMapStyle(next);
                  setMapHealthIssue(null);
                  showToast(next === 'osm-global' ? '已切换备用全球底图' : '已切回高德底图');
                }}
                className="shrink-0 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-black text-slate-950"
              >
                切换备用底图
              </button>
            )}
            <button
              type="button"
              onClick={() => setMapHealthIssue(null)}
              aria-label="关闭提示"
              className="shrink-0 rounded-full bg-white/15 px-1.5 py-0.5 text-[10px]"
            >
              ×
            </button>
          </div>
        </div>
      )}

      <WeatherFxOverlay weather={myWeather} enabled={weatherFxEnabled} />

      <TopHud
        city={city}
        user={user}
        shareStatus={globalEffectiveShareStatus}
        connectionState={connectionState}
        fogEnabled={fogEnabled}
        fogStats={fogStats}
        mapStyle={mapStyle}
        soundMuted={soundMuted}
        isSimWalk={isSimWalk || autoExplore}
        pitch3d={pitch3d}
        syncConfig={syncConfig}
        realFriendCount={realFriends.length}
        bgActive={bgEnabled}
        weather={myWeather}
        daysTogether={daysTogether}
        nearestCountdown={nearestCountdown}
        activeHangout={
          activeHangout
            ? { friendName: activeHangout.friendName, startedAtMs: activeHangout.startedAtMs }
            : null
        }
        nowMs={nowMs}
        onOpenProfile={() => setShowProfileModal(true)}
        onOpenPrivacy={() => {
          playFreeze();
          setShowPrivacyModal(true);
        }}
        onToggleFog={handleToggleFog}
        onCycleMapStyle={handleCycleMapStyle}
        onTogglePitch3d={() => {
          setPitch3d((prev) => {
            const next = !prev;
            showToast(next ? '已切换为 3D 倾斜视角' : '已切换为 2D 垂直俯视（精准对齐）');
            return next;
          });
        }}
        onToggleSound={handleToggleSound}
        onOpenWardrobe={() => setShowWardrobeModal(true)}
        onOpenSettings={() => setShowSettingsModal(true)}
        onOpenTimeline={() => setShowTimelineModal(true)}
        onWeatherTap={() => {
          if (myWeather) {
            showToast(
              `${myWeather.emoji} ${myWeather.label} · ${myWeather.tempC}°C（体感 ${myWeather.apparentTempC}°C，风速 ${myWeather.windKmh} km/h）`,
            );
          }
        }}
      />

      <FogStatsSheet
        visible={fogEnabled}
        stats={fogStats}
        autoExplore={autoExplore}
        onToggleAutoExplore={() => {
          setAutoExplore((prev) => {
            const next = !prev;
            if (next) {
              setIsSimWalk(true);
              showToast('已开始自动绕圈探索迷雾 🧭');
            }
            return next;
          });
        }}
        onResetFog={() => {
          setFogCells(seedStarterFog(user.coord));
          showToast('足迹迷雾已重置到当前位置附近');
        }}
        onClose={() => setFogEnabled(false)}
      />

      {selectedFriend && (
        <FriendSheet
          friend={selectedFriend}
          distanceMeters={distanceMeters(user.coord, selectedFriend.coord)}
          roomShareStatus={globalEffectiveShareStatus}
          weather={friendWeatherMap[selectedFriend.id] ?? null}
          unreadChatCount={unreadChatCount}
          isMidpointActive={midpointTarget?.friendId === selectedFriend.id}
          nowMs={nowMs}
          onClose={() => setSelectedFriendId(null)}
          onSendEmoji={handleSendEmoji}
          onPoke={handlePoke}
          onPeek={handlePeekFriend}
          onOpenChat={() => {
            setUnreadChatCount(0);
            setShowChatDrawer(true);
          }}
          onBumpTest={handleBumpTest}
          onOpenMidpoint={handleToggleMidpoint}
          onOpenHeartbeat={() => setShowHeartbeatModal(true)}
          onOpenPrivacy={() => {
            playFreeze();
            setShowPrivacyModal(true);
          }}
        />
      )}

      {!selectedFriend && midpointTarget && (
        <MidpointCard
          target={midpointTarget}
          onClose={() => setMidpointTarget(null)}
        />
      )}

      {playbackActive && (
        <TrackPlaybackBar
          points={todayTrack}
          index={playbackIndex}
          playing={playbackPlaying}
          onChangeIndex={(idx) => {
            setPlaybackPlaying(false);
            setPlaybackIndex(idx);
            const pt = todayTrack[idx];
            if (pt) flyTo({ lat: pt.lat, lng: pt.lng });
          }}
          onTogglePlay={() => {
            setPlaybackPlaying((prev) => {
              if (!prev && playbackIndex >= todayTrack.length - 1) {
                setPlaybackIndex(0);
              }
              return !prev;
            });
          }}
          onClose={() => {
            setPlaybackActive(false);
            setPlaybackPlaying(false);
          }}
        />
      )}

      <BubbleComposer
        open={showBubbleComposer}
        currentBubble={user.statusBubble}
        currentMoodSticker={user.moodSticker ?? null}
        nowPlaying={user.nowPlaying ?? null}
        onClose={() => setShowBubbleComposer(false)}
        onPublish={handlePublishBubble}
        onClear={handleClearBubble}
        onSelectMoodSticker={handleSelectMoodSticker}
        onSaveNowPlaying={handleSaveNowPlaying}
      />

      <BottomDock
        friends={friends}
        selectedFriendId={selectedFriendId}
        isSimWalk={isSimWalk}
        useRealGps={useRealGps}
        bubbleOpen={showBubbleComposer}
        onSelectFriend={handleSelectFriend}
        onCenterMe={() => flyTo(user.coord, 15.2)}
        onToggleBubble={() => {
          setSelectedFriendId(null);
          setShowBubbleComposer((prev) => !prev);
        }}
        onOpenPhotoMoment={() => setShowPhotoModal(true)}
        onOpenWishlist={() => {
          setSelectedWishlistPin(null);
          setPendingWishCoord(null);
          setShowWishlistModal(true);
        }}
        onOpenHeartbeat={() => setShowHeartbeatModal(true)}
        onOpenTimeline={() => setShowTimelineModal(true)}
        onOpenInvite={() => setShowSettingsModal(true)}
        onToggleSimWalk={() => {
          setIsSimWalk((prev) => {
            const next = !prev;
            if (!next) {
              walkTargetRef.current = null;
              setAutoExplore(false);
              setUser((u) => ({ ...u, speedKmh: 0, lastUpdatedMs: Date.now() }));
            } else {
              showToast('模拟漫步已开启：点击地图即可走过去');
            }
            return next;
          });
        }}
        onTriggerDemoBump={() => {
          const target = selectedFriend ?? friends[0];
          if (target) handleBumpTest(target);
        }}
      />

      <EmojiBombCanvas
        spawnQueueRef={spawnQueueRef}
        comboCount={comboState.count}
        comboEmoji={comboState.emoji}
        comboVisible={comboState.visible}
      />

      <ProfileModal
        open={showProfileModal}
        profile={currentProfile}
        onClose={() => setShowProfileModal(false)}
        onSave={handleSaveProfile}
      />

      <PrivacyModal
        open={showPrivacyModal}
        settings={privacy}
        userCoord={user.coord}
        onClose={() => setShowPrivacyModal(false)}
        onChange={(next) => {
          playFreeze();
          setPrivacy(next);
        }}
        onStopSharing={handleStopSharing}
      />

      <InvitePreviewModal
        invite={pendingInvite}
        trustedSupabaseHost={(() => {
          try {
            return syncConfig.supabaseUrl.trim()
              ? new URL(syncConfig.supabaseUrl.trim()).hostname
              : '';
          } catch {
            return '';
          }
        })()}
        onAccept={handleAcceptInvite}
        onDecline={handleDeclineInvite}
      />

      <SettingsModal
        open={showSettingsModal}
        city={city}
        user={user}
        realFriends={realFriends}
        savedPlaces={savedPlaces}
        useRealGps={useRealGps}
        gpsStatus={user.gpsStatus}
        syncConfig={syncConfig}
        connectionState={connectionState}
        bgStatus={bgStatus}
        bgEnabled={bgEnabled}
        bgMode={bgMode}
        onClose={() => setShowSettingsModal(false)}
        onSelectCity={handleSelectCity}
        onToggleRealGps={setUseRealGps}
        onUpdateSyncConfig={setSyncConfig}
        onPreviewInvite={(inv) => {
          setShowSettingsModal(false);
          setPendingInvite(inv);
        }}
        onLeaveRoom={() => {
          handleLeaveRoom().catch(() => undefined);
          setShowSettingsModal(false);
        }}
        onToggleBgKeepAlive={setBgEnabled}
        onChangeBgMode={setBgMode}
        onFlyToLandmark={(lm) => {
          setShowLandmarks(true);
          setPitch3d(true);
          flyTo({ lat: lm.coord.lat + 0.0022, lng: lm.coord.lng }, 14.65, 54);
          showToast(`已飞往「${lm.name}」${lm.kind === 'university' ? '🎓' : '🏛️'}`);
        }}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onCheckUpdate={handleCheckUpdate}
        checkingUpdate={checkingUpdate}
        updateStatusText={updateStatusText}
        onRemovePeer={async (peerId) => {
          const ok = await syncClientRef.current?.removePeer(peerId);
          if (ok) {
            setSelectedFriendId((cur) => (cur === peerId ? null : cur));
            showToast('已从房间移除该设备记录 🗑️');
          } else {
            showToast('移除失败，请检查网络连接');
          }
        }}
        onAddSavedPlace={(name, emoji) => {
          const place: SavedPlace = {
            id: `place_${Date.now().toString(36)}`,
            name,
            emoji,
            coord: user.coord,
            radiusMeters: DEFAULT_PLACE_RADIUS_M,
          };
          setSavedPlaces((prev) => [...prev.filter((p) => p.name !== name), place]);
          triggerAchievement('home_sweet_home');
          showToast(`已将当前位置设为 ${emoji} ${name}`);
        }}
        onDeleteSavedPlace={(id) => {
          setSavedPlaces((prev) => prev.filter((p) => p.id !== id));
          showToast('已删除该常用地点');
        }}
        onOpenProfile={() => setShowProfileModal(true)}
        onToast={showToast}
      />

      <WardrobeModal
        open={showWardrobeModal}
        user={{
          emoji: user.emoji,
          avatarUrl: user.avatarUrl,
          colorFrom: user.colorFrom,
          colorTo: user.colorTo,
        }}
        shakeEnabled={shakeEnabled}
        weatherFxEnabled={weatherFxEnabled}
        geofenceAlertsEnabled={geofenceAlertsEnabled}
        autoDayNightMap={autoDayNightMap}
        showLandmarks={showLandmarks}
        archStyle={archStyle}
        archLighting={archLighting}
        rainbowTrailsEnabled={rainbowTrailsEnabled}
        trailSkin={trailSkin}
        trailEngineMode={trailEngineMode}
        trailV3Scheme={trailV3Scheme}
        motionSkinV4={motionSkinV4}
        onClose={() => setShowWardrobeModal(false)}
        onToggleShake={async (next) => {
          if (next) {
            const ok = await requestShakePermission();
            if (!ok) {
              showToast('当前设备/浏览器不支持或拒绝了摇一摇传感器权限');
            }
          }
          setShakeEnabled(next);
          showToast(next ? '已开启摇一摇感应 📱' : '已关闭摇一摇感应');
        }}
        onSimulateShake={() => {
          setShowWardrobeModal(false);
          handleShakeAction();
        }}
        onToggleWeatherFx={(next) => {
          setWeatherFxEnabled(next);
          showToast(next ? '已开启天气动态氛围特效 🌧️' : '已关闭天气动态氛围特效');
        }}
        onToggleGeofenceAlerts={(next) => {
          setGeofenceAlertsEnabled(next);
          showToast(next ? '已开启安全到达 / 靠近提醒 🔔' : '已关闭电子围栏提醒');
        }}
        onToggleAutoDayNightMap={(next) => {
          setAutoDayNightMap(next);
          showToast(next ? '已开启昼夜自动切地图 🌇' : '已关闭昼夜自动切地图');
        }}
        onToggleShowLandmarks={(next) => {
          setShowLandmarks(next);
          showToast(next ? '已显示 3D 建筑地标与高校建筑 🏛️' : '已隐藏地标建筑');
        }}
        onSelectArchStyle={(style) => {
          setArchStyle(style);
          setShowLandmarks(true);
          const meta = getArchStyleMeta(style);
          showToast(`已切换建筑风格：${meta.code}. ${meta.name}`);
        }}
        onSelectArchLighting={(lighting) => {
          setArchLighting(lighting);
          const labelMap: Record<ArchLightingId, string> = {
            auto: '自动（随昼夜切换）',
            dawn: '清晨',
            day: '白天',
            dusk: '黄昏',
            night: '夜晚',
          };
          showToast(`建筑天光已设为：${labelMap[lighting]}`);
        }}
        onOpenLandmarkLab={() => setShowLandmarkLab(true)}
        onToggleRainbowTrails={(next) => {
          setRainbowTrailsEnabled(next);
          showToast(next ? '已开启艺术拖尾效果 ✨' : '已关闭艺术拖尾效果');
        }}
        onSelectTrailSkin={(skin) => {
          setTrailSkin(skin);
          setRainbowTrailsEnabled(true);
          setUser((u) => ({ ...u, trailSkin: skin }));
          const meta = getTrailSkinMeta(skin);
          showToast(`已切换拖尾皮肤：${meta.code}. ${meta.name} ✨`);
        }}
        onToggleTrailEngineMode={(mode) => {
          setTrailEngineMode(mode);
          showToast(
            mode === 'v4'
              ? '已切换至 V4 离散个性化残影 ✨'
              : mode === 'v3'
                ? '已切回 V3.0 连续丝带（旧版对照）'
                : '已切回 V2.0 薄膜拖尾（旧版对照）',
          );
        }}
        onSelectTrailV3Scheme={(scheme) => {
          setTrailV3Scheme(scheme);
          setTrailEngineMode('v3');
          setRainbowTrailsEnabled(true);
          const meta = getTrailV3Asset(scheme);
          showToast(`已切换 V3 拖尾：${meta.code}. ${meta.name}`);
        }}
        onSelectMotionSkinV4={(skin) => {
          setMotionSkinV4(skin);
          setTrailEngineMode('v4');
          setRainbowTrailsEnabled(true);
          setUser((u) => {
            const next = { ...u, motionSkinV4: skin };
            latestUserRef.current = next;
            if (latestSyncConfigRef.current.enabled && latestSyncConfigRef.current.roomCode.trim()) {
              syncClientRef.current?.publishLocation(
                buildPublishableLocation(latestSyncConfigRef.current.roomCode.trim(), next, latestPrivacyRef.current),
              );
            }
            return next;
          });
          const meta = getMotionSkinV4Meta(skin);
          showToast(`已切换 V4 残影：${meta.previewGlyph} ${meta.name}`);
        }}
        onOpenTrailLab={() => setShowTrailLab(true)}
        onOpenGallery={() => setShowGallery(true)}
        onFlyToLandmark={(lm) => {
          setShowLandmarks(true);
          setPitch3d(true);
          flyTo({ lat: lm.coord.lat + 0.0022, lng: lm.coord.lng }, 14.65, 54);
          showToast(`已飞往「${lm.name}」${lm.kind === 'university' ? '🎓' : '🏛️'}`);
        }}
      />

      <BumpModal
        bump={bumpEvent}
        me={user}
        onClose={() => setBumpEvent(null)}
        onSendCelebrate={(friendId) => {
          setSelectedFriendId(friendId);
          spawnEmojiBurst('🎉', { x: window.innerWidth / 2, y: window.innerHeight * 0.5 }, 18);
          spawnEmojiBurst('🔥', { x: window.innerWidth / 2, y: window.innerHeight * 0.5 }, 10);
          playPop(12);
        }}
      />

      <ChatDrawer
        open={showChatDrawer}
        me={user}
        partner={selectedFriend ?? realFriends[0] ?? friends[0] ?? null}
        messages={chatMessages}
        dailyStats={dailyStats}
        onClose={() => setShowChatDrawer(false)}
        onSendMessage={handleSendChatMessage}
        onRetryMessage={handleRetryChatMessage}
        onSendVoice={handleSendVoiceMessage}
        onOpenPhotoMoment={() => setShowPhotoModal(true)}
        onPreviewPhoto={(url) => {
          const found = photoMoments.find((p) => p.imageUrl === url);
          if (found) setActivePhoto(found);
        }}
      />

      <PhotoMomentModal
        open={showPhotoModal}
        placeLabel={user.placeName ? `${user.placeEmoji} ${user.placeName}` : city.name}
        cityName={city.name}
        onClose={() => setShowPhotoModal(false)}
        onPost={handlePostPhotoMoment}
      />

      <PhotoLightbox
        moment={activePhoto}
        currentUserId={user.id}
        onClose={() => setActivePhoto(null)}
        onLike={handleLikePhoto}
        onDelete={handleDeletePhoto}
        onComment={handleCommentPhoto}
        onFlyTo={(m) => flyTo(m.coord, 16.5)}
      />

      <TimelineModal
        open={showTimelineModal}
        meName={user.name}
        partnerName={selectedFriend?.name ?? realFriends[0]?.name ?? friends[0]?.name ?? 'TA'}
        coupleSettings={coupleSettings}
        countdowns={countdowns}
        bumpMemories={bumpMemories}
        hangoutHistory={hangoutHistory}
        todayTrack={todayTrack}
        photoMoments={photoMoments}
        visitedCities={visitedCities}
        dailyStats={dailyStats}
        wishlistVisitedCount={wishlistPins.filter((p) => p.status === 'visited').length}
        unlockedAchievements={unlockedAchievements}
        onClose={() => setShowTimelineModal(false)}
        onSaveAnniversary={(date) => {
          setCoupleSettings({ anniversaryDate: date });
          if (date) {
            triggerAchievement('anniversary_set');
            showToast('恋爱纪念日已保存 💕');
          }
        }}
        onAddCountdown={handleAddCountdown}
        onDeleteCountdown={handleDeleteCountdown}
        onStartPlayback={() => {
          setPlaybackIndex(0);
          setPlaybackActive(true);
          setPlaybackPlaying(true);
          const first = todayTrack[0];
          if (first) flyTo({ lat: first.lat, lng: first.lng }, 15.5);
        }}
        onOpenPhoto={(pm) => {
          setActivePhoto(pm);
          flyTo(pm.coord, 16);
        }}
        onOpenPhotoComposer={() => setShowPhotoModal(true)}
        onToast={showToast}
      />

      <WishlistModal
        open={showWishlistModal}
        pins={wishlistPins}
        myCoord={user.coord}
        initialPin={selectedWishlistPin}
        pickedCoord={pendingWishCoord}
        onClose={() => {
          setShowWishlistModal(false);
          setSelectedWishlistPin(null);
          setPendingWishCoord(null);
        }}
        onStartPickOnMap={() => {
          setShowWishlistModal(false);
          setSelectedWishlistPin(null);
          setIsPlacingWish(true);
          showToast('点击地图任意位置插下心愿钉 📌');
        }}
        onCreatePin={handleCreateWishlistPin}
        onToggleStatus={handleToggleWishlistStatus}
        onDeletePin={handleDeleteWishlistPin}
        onFlyToPin={(pin) => flyTo(pin.coord, Math.max(15.5, city.zoom))}
      />

      <HeartbeatOverlay
        open={showHeartbeatModal}
        partnerName={selectedFriend?.name ?? realFriends[0]?.name ?? friends[0]?.name ?? null}
        onSendPulse={handleSendHeartbeatPulse}
        onClose={() => setShowHeartbeatModal(false)}
      />

      <LandmarkModal
        landmark={activeLandmark}
        distanceMeters={activeLandmark ? distanceMeters(user.coord, activeLandmark.coord) : 0}
        isVisited={activeLandmark ? visitedLandmarkIds.includes(activeLandmark.id) : false}
        onClose={() => setActiveLandmark(null)}
        onAddToWishlist={(lm) => {
          handleCreateWishlistPin({
            title: lm.name,
            category: 'travel',
            note: lm.tagline,
            coord: lm.coord,
          });
        }}
      />

      <IncomingHeartbeatPulse incoming={incomingHeartbeat} />

      {peekBanner && (
        <div className="pointer-events-none fixed left-0 right-0 top-[70px] z-40 flex justify-center px-4">
          <div className="zen-pop-in glass-pill flex items-center gap-1.5 rounded-full border-indigo-300/45 bg-indigo-950/85 px-3.5 py-1.5 text-xs font-extrabold text-indigo-100 shadow-xl">
            <span className="zen-eye-blink">👀</span>
            <span>{peekBanner.fromName} 正在看你在哪</span>
          </div>
        </div>
      )}

      {(showTrailLab || showLandmarkLab || showGallery) && (
        <React.Suspense
          fallback={
            <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/90 text-xs font-bold text-slate-200 backdrop-blur-md">
              <div className="glass-card flex items-center gap-2 rounded-2xl px-4 py-3">
                <span className="h-2.5 w-2.5 animate-ping rounded-full bg-indigo-400" />
                <span>正在加载实验室资源…</span>
              </div>
            </div>
          }
        >
          {showTrailLab && (
            <TrailDesignLab
              currentSkin={trailSkin}
              currentMotionSkinV4={motionSkinV4}
              onApplyMotionSkinV4={(skin) => {
                setMotionSkinV4(skin);
                setTrailEngineMode('v4');
                setRainbowTrailsEnabled(true);
                setUser((u) => {
                  const next = { ...u, motionSkinV4: skin };
                  latestUserRef.current = next;
                  if (latestSyncConfigRef.current.enabled && latestSyncConfigRef.current.roomCode.trim()) {
                    syncClientRef.current?.publishLocation(
                      buildPublishableLocation(latestSyncConfigRef.current.roomCode.trim(), next, latestPrivacyRef.current),
                    );
                  }
                  return next;
                });
                const meta = getMotionSkinV4Meta(skin);
                showToast(`已应用 V4 离散残影：${meta.previewGlyph} ${meta.name}`);
              }}
              onApplySkin={(skin) => {
                setTrailSkin(skin);
                setRainbowTrailsEnabled(true);
                setUser((u) => ({ ...u, trailSkin: skin }));
                const meta = getTrailSkinMeta(skin);
                showToast(`已应用拖尾皮肤：${meta.code}. ${meta.name} ✨`);
              }}
              onExit={() => {
                setShowTrailLab(false);
                if (typeof window !== 'undefined' && window.location.search.includes('lab=trails')) {
                  try {
                    window.history.replaceState({}, '', `${window.location.origin}${window.location.pathname}`);
                  } catch {
                    // Ignore history error
                  }
                }
              }}
            />
          )}

          {showLandmarkLab && (
            <LandmarkDesignLab
              currentStyle={archStyle}
              onApplyStyle={(style) => {
                setArchStyle(style);
                setShowLandmarks(true);
                const meta = getArchStyleMeta(style);
                showToast(`已应用建筑风格：${meta.code}. ${meta.name}`);
              }}
              onExit={() => {
                setShowLandmarkLab(false);
                if (typeof window !== 'undefined' && window.location.search.includes('lab=landmarks')) {
                  try {
                    window.history.replaceState({}, '', `${window.location.origin}${window.location.pathname}`);
                  } catch {
                    // Ignore history error
                  }
                }
              }}
            />
          )}

          {showGallery && (
            <VisualComparisonGallery
              onOpenTrailLab={() => {
                setShowGallery(false);
                setShowTrailLab(true);
              }}
              onOpenLandmarkLab={() => {
                setShowGallery(false);
                setShowLandmarkLab(true);
              }}
              onExit={() => {
                setShowGallery(false);
                if (typeof window !== 'undefined' && window.location.search.includes('lab=gallery')) {
                  try {
                    window.history.replaceState({}, '', `${window.location.origin}${window.location.pathname}`);
                  } catch {
                    // Ignore history error
                  }
                }
              }}
            />
          )}
        </React.Suspense>
      )}

      <AchievementBanner
        achievement={showTrailLab || showLandmarkLab || showGallery ? null : activeAchievementToast}
        onDismiss={() => setActiveAchievementToast(null)}
      />

      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-[60] -translate-x-1/2">
          <div className="zen-pop-in glass-pill whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-bold text-white shadow-xl">
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
