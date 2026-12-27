import type { TrailSkinId } from '../trails/types';
import type { MotionSkinV4Id } from '../motionV4/types';

export interface LatLng {
  lat: number;
  lng: number;
}

export type PrivacyMode = 'precise' | 'blurred' | 'frozen';

export type ShareStatus = 'off' | 'precise' | 'blurred' | 'frozen';

export type LocationSource = 'gps' | 'manual' | 'demo';

export type ConnectionState =
  | 'idle'
  | 'configuring'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'offline'
  | 'error';

export type MessageDeliveryStatus = 'pending' | 'sent' | 'failed';

export type MapStyleId = 'amap-vivid' | 'amap-dark' | 'amap-satellite' | 'osm-global';

export interface PrivacySettings {
  /** Authoritative room-level sharing toggle; defaults to 'off' for safety */
  shareStatus: ShareStatus;
  globalMode: PrivacyMode;
  blurRadiusMeters: 500 | 1000 | 2000;
  frozenCoord: LatLng | null;
  frozenAtMs: number | null;
  /** Optional auto-unfreeze timestamp; null means frozen until manually cleared */
  frozenUntilMs: number | null;
  /** Deprecated: kept only for backward storage compatibility; room-level settings apply uniformly */
  perFriendOverrides: Record<string, PrivacyMode>;
}

export interface UserProfile {
  id: string;
  name: string;
  emoji: string;
  avatarUrl: string | null;
  colorFrom: string;
  colorTo: string;
}

export interface SavedPlace {
  id: string;
  name: string;
  emoji: string;
  coord: LatLng; // WGS-84
  radiusMeters: number;
}

export type MoodStickerId =
  | 'sleep'
  | 'music'
  | 'game'
  | 'tea'
  | 'bath'
  | 'busy'
  | 'study'
  | 'eat'
  | null;

export interface NowPlayingInfo {
  title: string;
  url?: string;
}

export interface Friend {
  id: string;
  name: string;
  emoji: string;
  avatarUrl?: string | null;
  /** Tailwind/CSS hex colors for avatar gradient ring */
  colorFrom: string;
  colorTo: string;
  coord: LatLng; // Real WGS-84 coordinate (or privacy-filtered for real friends)
  speedKmh: number;
  heading: number; // degrees 0-360
  battery: number | null; // 0-100, or null when unavailable (e.g. iOS Safari)
  isCharging: boolean;
  placeName: string;
  placeEmoji: string;
  stayStartMs: number;
  isMoving: boolean;
  statusBubble: string;
  statusBubbleExpiresAt: number;
  moodSticker?: MoodStickerId;
  nowPlaying?: NowPlayingInfo | null;
  trailSkin?: TrailSkinId;
  motionSkinV4?: MotionSkinV4Id;
  lastUpdatedMs: number;
  waypoints: LatLng[];
  waypointIndex: number;
  waypointProgress: number;
  baseSpeedKmh: number;
  activityType: 'walk' | 'bike' | 'drive' | 'stay';
  unreadCount: number;
  isRealFriend?: boolean;
  privacyMode?: PrivacyMode;
  blurRadiusMeters?: number;
  isOnline?: boolean;
  capturedAtMs?: number | null;
  presenceAtMs?: number;
  shareStatus?: ShareStatus;
  locationSource?: LocationSource;
  accuracyMeters?: number | null;
}

export interface UserState {
  id: string;
  name: string;
  emoji: string;
  avatarUrl: string | null;
  colorFrom: string;
  colorTo: string;
  coord: LatLng; // Real WGS-84 coordinate
  speedKmh: number;
  heading: number;
  battery: number | null;
  isCharging: boolean;
  isRealGps: boolean;
  gpsStatus: 'locating' | 'real' | 'sim' | 'denied';
  accuracyMeters: number;
  lastUpdatedMs: number;
  capturedAtMs: number | null;
  locationSource: LocationSource;
  placeName: string;
  placeEmoji: string;
  stayStartMs: number;
  statusBubble: string;
  statusBubbleExpiresAt: number;
  moodSticker?: MoodStickerId;
  nowPlaying?: NowPlayingInfo | null;
  trailSkin?: TrailSkinId;
  motionSkinV4?: MotionSkinV4Id;
}

export interface FogCell {
  key: string;
  lat: number;
  lng: number;
  visitedAtMs: number;
}

export interface FogStats {
  unlockedCells: number;
  areaKm2: number;
  cityPercent: number;
  cityName: string;
}

export interface EmojiParticle {
  id: number;
  emoji: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  opacity: number;
  life: number;
  maxLife: number;
}

export interface PingWave {
  id: number;
  coord: LatLng; // WGS-84
  color: string;
  createdAtMs: number;
  label?: string;
}

export interface CityPreset {
  id: string;
  name: string;
  center: LatLng; // WGS-84
  zoom: number;
  /** Approximate urban core area in km² for exploration percentage */
  referenceAreaKm2: number;
}

export type SyncTransport = 'off' | 'local-room' | 'supabase';

export interface SyncConfig {
  enabled: boolean;
  transport: SyncTransport;
  showDemoFriends: boolean;
  supabaseUrl: string;
  supabaseAnonKey: string;
  roomCode: string;
  displayName: string;
}

export interface IncomingReaction {
  fromUserId: string;
  fromName: string;
  emoji: string;
  combo: number;
  kind: 'emoji' | 'poke' | 'bump' | 'shake_miss' | 'peek' | 'heartbeat';
  timestampMs: number;
}

export type BackgroundKeepAliveMode = 'saver' | 'balanced' | 'precise';

export interface BackgroundStatus {
  supportedNative: boolean;
  running: boolean;
  mode: BackgroundKeepAliveMode;
  wakeLockActive: boolean;
  ignoringBatteryOptimizations?: boolean;
}

export interface BumpEvent {
  friend: Friend;
  distanceMeters: number;
  timestampMs: number;
}

export interface WeatherInfo {
  tempC: number;
  apparentTempC: number;
  weatherCode: number;
  label: string;
  emoji: string;
  windKmh: number;
  isDay: boolean;
  fetchedAtMs: number;
}

export interface ChatMessage {
  id: string;
  roomCode: string;
  senderId: string;
  senderName: string;
  senderEmoji: string;
  senderAvatarUrl: string | null;
  text: string;
  photoUrl?: string | null;
  audioUrl?: string | null;
  audioDurationSec?: number | null;
  createdAtMs: number;
  deliveryStatus?: MessageDeliveryStatus;
}

export interface DailyInteractionStats {
  date: string; // YYYY-MM-DD
  sentEmojis: number;
  receivedEmojis: number;
  sentMessages: number;
  receivedMessages: number;
  bumps: number;
  emojiCounts: Record<string, number>;
}

export interface TrackPoint {
  lat: number;
  lng: number;
  timestampMs: number;
  speedKmh: number;
}

export interface BumpMemory {
  id: string;
  friendId: string;
  friendName: string;
  friendEmoji: string;
  friendAvatarUrl: string | null;
  coord: LatLng;
  placeName: string;
  distanceMeters: number;
  timestampMs: number;
}

export interface PhotoComment {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAtMs: number;
}

export interface PhotoMoment {
  id: string;
  roomCode: string;
  authorId: string;
  authorName: string;
  authorEmoji: string;
  authorAvatarUrl: string | null;
  imageUrl: string;
  caption: string;
  coord: LatLng;
  placeName: string;
  likes: number;
  comments?: PhotoComment[];
  createdAtMs: number;
}

export interface CoupleSettings {
  anniversaryDate: string | null; // YYYY-MM-DD
}

export interface UnlockedAchievement {
  id: string;
  unlockedAtMs: number;
}

export interface GeofenceAlert {
  id: string;
  friendName: string;
  message: string;
  emoji: string;
  timestampMs: number;
}

export interface MidpointTarget {
  friendId: string;
  friendName: string;
  coord: LatLng;
  myDistM: number;
  friendDistM: number;
}

export interface HangoutSession {
  id: string;
  friendId: string;
  friendName: string;
  friendEmoji: string;
  startedAtMs: number;
  endedAtMs: number | null;
  coord: LatLng;
  placeName: string;
}

export type WishlistCategory = 'food' | 'date' | 'park' | 'movie' | 'travel';

export interface WishlistPin {
  id: string;
  roomCode: string;
  title: string;
  category: WishlistCategory;
  emoji: string;
  note: string;
  coord: LatLng;
  status: 'want' | 'visited';
  createdBy: string;
  createdAtMs: number;
  visitedAtMs?: number | null;
}

export interface VisitedCityRecord {
  cityId: string;
  cityName: string;
  province: string;
  emoji: string;
  visitedByMe: boolean;
  visitedByPartner: boolean;
  firstVisitedAtMs: number;
}

export interface CountdownEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  emoji: string;
  annual?: boolean;
}

export interface CoupleRoomState {
  anniversaryDate: string | null;
  countdowns: CountdownEvent[];
  bumpMemories: BumpMemory[];
  hangoutHistory: HangoutSession[];
  visitedCities: VisitedCityRecord[];
  deletedCountdownIds?: Record<string, number>;
  deletedBumpIds?: Record<string, number>;
  version?: number;
  updatedAtMs: number;
}
