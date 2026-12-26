export interface LatLng {
  lat: number;
  lng: number;
}

export type PrivacyMode = 'precise' | 'blurred' | 'frozen';

export type MapStyleId = 'amap-vivid' | 'amap-dark' | 'amap-satellite' | 'osm-global';

export interface PrivacySettings {
  globalMode: PrivacyMode;
  blurRadiusMeters: 500 | 1000 | 2000;
  frozenCoord: LatLng | null;
  frozenAtMs: number | null;
  /** Optional auto-unfreeze timestamp; null means frozen until manually cleared */
  frozenUntilMs: number | null;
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
  placeName: string;
  placeEmoji: string;
  stayStartMs: number;
  statusBubble: string;
  statusBubbleExpiresAt: number;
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
  kind: 'emoji' | 'poke' | 'bump';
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
