import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type {
  ChatMessage,
  ConnectionState,
  CoupleRoomState,
  Friend,
  IncomingReaction,
  LatLng,
  LocationSource,
  MoodStickerId,
  NowPlayingInfo,
  PhotoComment,
  PhotoMoment,
  PrivacyMode,
  PrivacySettings,
  ShareStatus,
  SyncConfig,
  UserState,
  WishlistCategory,
  WishlistPin,
} from '../types';
import type { TrailSkinId } from '../trails/types';
import type { MotionSkinV4Id } from '../motionV4/types';
import { resolvePublishableLocation } from '../utils/privacy';

export interface SyncStatus {
  mode: 'local-demo' | 'local-room' | 'supabase-ready' | 'supabase-error';
  message: string;
}

export interface LocationSnapshot {
  roomCode: string;
  userId: string;
  displayName: string;
  emoji: string;
  avatarUrl: string | null;
  colorFrom: string;
  colorTo: string;
  /** Nullable when shareStatus === 'off', frozen without snapshot, or demo source */
  coord: LatLng | null;
  speedKmh: number;
  battery: number | null;
  isCharging: boolean;
  privacyMode: PrivacyMode;
  shareStatus: ShareStatus;
  source: LocationSource;
  accuracyMeters: number | null;
  blurRadiusMeters: number;
  placeName: string;
  placeEmoji: string;
  statusBubble: string;
  statusBubbleExpiresAt: number;
  moodSticker?: MoodStickerId;
  nowPlaying?: NowPlayingInfo | null;
  trailSkin?: TrailSkinId;
  motionSkinV4?: MotionSkinV4Id;
  stayStartMs: number;
  /** Timestamp when the underlying coordinate was actually captured (null if unshared/demo) */
  capturedAtMs: number | null;
  /** Timestamp when this packet was sent over the network */
  sentAtMs: number;
  /** Timestamp confirming device presence (heartbeat refreshes ONLY this) */
  presenceAtMs: number;
  updatedAtMs: number;
}

const DEVICE_ID_KEY = 'zenpop:deviceUserId';
const TAB_ID_KEY = 'zenpop:tabUserId';

function randomId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36).slice(-4);
  return `${prefix}_${ts}_${rand}`;
}

/**
 * Returns a stable device user ID for Supabase mode, or a per-tab ID for local multi-tab testing
 * so two tabs in the same browser appear as two distinct people.
 */
export function getOrCreateUserId(transport: SyncConfig['transport']): string {
  if (typeof window === 'undefined') return 'me';
  try {
    if (transport === 'local-room') {
      let tabId = sessionStorage.getItem(TAB_ID_KEY);
      if (!tabId) {
        tabId = randomId('u');
        sessionStorage.setItem(TAB_ID_KEY, tabId);
      }
      return tabId;
    }
    let devId = localStorage.getItem(DEVICE_ID_KEY);
    if (!devId) {
      devId = randomId('u');
      localStorage.setItem(DEVICE_ID_KEY, devId);
    }
    return devId;
  } catch {
    return randomId('u');
  }
}

/**
 * Build a privacy-filtered location snapshot suitable for publishing to cloud/peers.
 * - NEVER publishes `source === 'demo'` coordinates into a room.
 * - Refuses to publish coordinates when `shareStatus === 'off'` or `frozen` lacks `frozenCoord`.
 * - Separates `capturedAtMs` (real fix time), `sentAtMs`, and `presenceAtMs`.
 */
export function buildPublishableLocation(
  roomCode: string,
  user: UserState,
  privacy: PrivacySettings,
  nowMs: number = Date.now(),
): LocationSnapshot {
  const bubbleActive = user.statusBubble && user.statusBubbleExpiresAt > nowMs;
  const baseFields = {
    roomCode,
    userId: user.id,
    displayName: user.name || '我',
    emoji: user.emoji || '😎',
    avatarUrl: user.avatarUrl,
    colorFrom: user.colorFrom || '#6366f1',
    colorTo: user.colorTo || '#ec4899',
    battery: user.battery,
    isCharging: user.isCharging,
    statusBubble: bubbleActive ? user.statusBubble : '',
    statusBubbleExpiresAt: bubbleActive ? user.statusBubbleExpiresAt : 0,
    moodSticker: user.moodSticker ?? null,
    nowPlaying: user.nowPlaying ?? null,
    trailSkin: user.trailSkin,
    motionSkinV4: user.motionSkinV4,
    stayStartMs: user.stayStartMs || user.lastUpdatedMs || nowMs,
    sentAtMs: nowMs,
    presenceAtMs: nowMs,
  };

  // Block demo coordinates from ever entering a real room
  if (user.locationSource === 'demo') {
    return {
      ...baseFields,
      coord: null,
      speedKmh: 0,
      privacyMode: privacy.globalMode,
      shareStatus: 'off',
      source: 'demo',
      accuracyMeters: null,
      blurRadiusMeters: 0,
      placeName: '未共享定位',
      placeEmoji: '🙈',
      capturedAtMs: null,
      updatedAtMs: nowMs,
    };
  }

  const resolved = resolvePublishableLocation(user.coord, privacy, nowMs);
  if (!resolved.canPublishCoord || !resolved.coord) {
    const isFrozenNoAnchor = resolved.shareStatus === 'frozen';
    return {
      ...baseFields,
      coord: null,
      speedKmh: 0,
      privacyMode: resolved.mode,
      shareStatus: resolved.shareStatus,
      source: user.locationSource,
      accuracyMeters: null,
      blurRadiusMeters: 0,
      placeName: isFrozenNoAnchor ? '冻结未就绪' : '已暂停共享',
      placeEmoji: isFrozenNoAnchor ? '🧊' : '🙈',
      capturedAtMs: null,
      updatedAtMs: nowMs,
    };
  }

  const hideMotion = resolved.mode === 'blurred' || resolved.mode === 'frozen';
  const fixCapturedAt =
    resolved.mode === 'frozen' && privacy.frozenAtMs
      ? privacy.frozenAtMs
      : user.capturedAtMs ?? user.lastUpdatedMs;

  return {
    ...baseFields,
    coord: resolved.coord,
    speedKmh: hideMotion ? 0 : Number(user.speedKmh.toFixed(1)),
    privacyMode: resolved.mode,
    shareStatus: resolved.shareStatus,
    source: user.locationSource,
    accuracyMeters: hideMotion ? null : user.accuracyMeters,
    blurRadiusMeters: resolved.blurRadiusMeters,
    placeName:
      resolved.mode === 'frozen'
        ? '位置已冻结'
        : resolved.mode === 'blurred'
          ? '附近区域'
          : user.placeName || '实时在线',
    placeEmoji:
      resolved.mode === 'frozen'
        ? '🧊'
        : resolved.mode === 'blurred'
          ? '🟡'
          : user.moodSticker === 'sleep'
            ? '💤'
            : user.placeEmoji || '📍',
    capturedAtMs: fixCapturedAt,
    updatedAtMs: fixCapturedAt,
  };
}

/**
 * Refreshes ONLY device presence & packet send time during periodic heartbeats.
 * NEVER overwrites `capturedAtMs` or `coord` so stale fixes cannot impersonate live GPS.
 */
export function buildPresenceHeartbeat(
  prev: LocationSnapshot,
  nowMs: number = Date.now(),
): LocationSnapshot {
  return {
    ...prev,
    sentAtMs: nowMs,
    presenceAtMs: nowMs,
  };
}

function snapshotToFriend(s: LocationSnapshot, prev?: Friend, nowMs: number = Date.now()): Friend {
  const presenceAtMs = s.presenceAtMs || s.sentAtMs || s.updatedAtMs;
  const isOnline = nowMs - presenceAtMs < 90_000;
  const shareStatus: ShareStatus =
    s.shareStatus ?? (s.coord ? s.privacyMode : 'off');
  const hasCoord = Boolean(s.coord && shareStatus !== 'off' && s.source !== 'demo');
  const capturedAtMs = hasCoord ? (s.capturedAtMs ?? s.updatedAtMs) : null;
  const bubbleActive = Boolean(
    s.statusBubble && (!s.statusBubbleExpiresAt || s.statusBubbleExpiresAt > nowMs),
  );
  const speed = hasCoord ? s.speedKmh ?? 0 : 0;

  return {
    id: s.userId,
    name: s.displayName || '好友',
    emoji: s.emoji || '🥰',
    avatarUrl: s.avatarUrl,
    colorFrom: s.colorFrom || '#ec4899',
    colorTo: s.colorTo || '#8b5cf6',
    coord: s.coord ?? prev?.coord ?? { lat: 0, lng: 0 },
    speedKmh: speed,
    heading: prev?.heading ?? 0,
    battery: typeof s.battery === 'number' && s.battery >= 0 ? s.battery : null,
    isCharging: Boolean(s.isCharging),
    placeName: !hasCoord
      ? '已暂停共享'
      : s.placeName ||
        (s.privacyMode === 'blurred'
          ? '附近区域'
          : s.privacyMode === 'frozen'
            ? '冻结中'
            : '实时位置'),
    placeEmoji: !hasCoord
      ? '🙈'
      : s.placeEmoji ||
        (s.privacyMode === 'blurred'
          ? '🟡'
          : s.privacyMode === 'frozen'
            ? '🧊'
            : '📍'),
    stayStartMs: s.stayStartMs || prev?.stayStartMs || presenceAtMs,
    isMoving: speed >= 1.5,
    statusBubble: bubbleActive ? s.statusBubble : '',
    statusBubbleExpiresAt: bubbleActive ? s.statusBubbleExpiresAt : 0,
    moodSticker: s.moodSticker !== undefined ? s.moodSticker : prev?.moodSticker ?? null,
    nowPlaying: s.nowPlaying !== undefined ? s.nowPlaying : prev?.nowPlaying ?? null,
    trailSkin: s.trailSkin !== undefined ? s.trailSkin : prev?.trailSkin,
    motionSkinV4: s.motionSkinV4 !== undefined ? s.motionSkinV4 : prev?.motionSkinV4,
    lastUpdatedMs: capturedAtMs ?? presenceAtMs,
    capturedAtMs,
    presenceAtMs,
    shareStatus,
    locationSource: s.source,
    accuracyMeters: s.accuracyMeters ?? null,
    waypoints: [],
    waypointIndex: 0,
    waypointProgress: 0,
    baseSpeedKmh: speed,
    activityType:
      speed >= 25 ? 'drive' : speed >= 7 ? 'bike' : speed >= 1.5 ? 'walk' : 'stay',
    unreadCount: prev?.unreadCount ?? 0,
    isRealFriend: true,
    privacyMode: s.privacyMode,
    blurRadiusMeters: s.blurRadiusMeters,
    isOnline,
  };
}

interface DbLocationRow {
  room_code: string;
  user_id: string;
  display_name: string;
  emoji: string | null;
  avatar_url: string | null;
  color_from: string | null;
  color_to: string | null;
  lat: number | null;
  lng: number | null;
  speed_kmh: number | null;
  battery: number | null;
  is_charging: boolean | null;
  privacy_mode: PrivacyMode | null;
  share_status?: ShareStatus | null;
  source?: LocationSource | null;
  accuracy_m?: number | null;
  blur_radius_m: number | null;
  place_name: string | null;
  place_emoji: string | null;
  status_bubble: string | null;
  status_bubble_expires_at: string | null;
  mood_sticker?: MoodStickerId | null;
  stay_start_at: string | null;
  captured_at?: string | null;
  sent_at?: string | null;
  presence_at?: string | null;
  updated_at: string;
}

function rowToSnapshot(row: DbLocationRow): LocationSnapshot {
  const moodFromRow: MoodStickerId | undefined =
    row.mood_sticker !== undefined
      ? (row.mood_sticker ?? null)
      : row.place_emoji === '💤'
        ? 'sleep'
        : undefined;
  const updatedMs = Date.parse(row.updated_at) || Date.now();
  const hasLatLng =
    row.lat !== null &&
    row.lng !== null &&
    Number.isFinite(Number(row.lat)) &&
    Number.isFinite(Number(row.lng));
  const privacyMode = (row.privacy_mode ?? 'precise') as PrivacyMode;
  const shareStatus: ShareStatus =
    (row.share_status as ShareStatus | undefined) ?? (hasLatLng ? privacyMode : 'off');
  const source: LocationSource = (row.source as LocationSource | undefined) ?? 'gps';
  const capturedMs = row.captured_at
    ? Date.parse(row.captured_at)
    : hasLatLng
      ? updatedMs
      : null;
  const presenceMs = row.presence_at ? Date.parse(row.presence_at) : updatedMs;
  const sentMs = row.sent_at ? Date.parse(row.sent_at) : updatedMs;

  return {
    roomCode: row.room_code,
    userId: row.user_id,
    displayName: row.display_name || '好友',
    emoji: row.emoji || '🥰',
    avatarUrl: row.avatar_url ?? null,
    colorFrom: row.color_from || '#ec4899',
    colorTo: row.color_to || '#8b5cf6',
    coord: hasLatLng && shareStatus !== 'off' ? { lat: Number(row.lat), lng: Number(row.lng) } : null,
    speedKmh: Number(row.speed_kmh ?? 0),
    battery: row.battery !== null && row.battery >= 0 ? Number(row.battery) : null,
    isCharging: Boolean(row.is_charging),
    privacyMode,
    shareStatus,
    source,
    accuracyMeters:
      row.accuracy_m !== undefined && row.accuracy_m !== null ? Number(row.accuracy_m) : null,
    blurRadiusMeters: Number(row.blur_radius_m ?? 0),
    placeName: row.place_name || (shareStatus === 'off' ? '已暂停共享' : '实时在线'),
    placeEmoji: row.place_emoji || (shareStatus === 'off' ? '🙈' : '📍'),
    statusBubble: row.status_bubble || '',
    statusBubbleExpiresAt: row.status_bubble_expires_at ? Date.parse(row.status_bubble_expires_at) : 0,
    moodSticker: moodFromRow,
    stayStartMs: row.stay_start_at ? Date.parse(row.stay_start_at) : presenceMs,
    capturedAtMs: capturedMs,
    sentAtMs: sentMs,
    presenceAtMs: presenceMs,
    updatedAtMs: updatedMs,
  };
}

export function getSyncStatus(config: SyncConfig, liveState?: ConnectionState): SyncStatus {
  const transport = config.transport ?? (config.enabled ? 'supabase' : 'off');
  if (transport === 'off' || !config.enabled) {
    return {
      mode: 'local-demo',
      message: '本地单机演示（可切换「双窗口体验」或「云端互通」）',
    };
  }
  if (transport === 'local-room') {
    if (!config.roomCode.trim()) {
      return {
        mode: 'supabase-error',
        message: '请输入一个房间暗号（例如 love520）',
      };
    }
    if (liveState === 'connected') {
      return {
        mode: 'local-room',
        message: `本机双窗口已连接 · 房间「${config.roomCode.trim()}」`,
      };
    }
    return {
      mode: 'local-room',
      message: `本机双窗口准备中 · 房间「${config.roomCode.trim()}」`,
    };
  }
  if (!config.supabaseUrl.trim() || !config.supabaseAnonKey.trim() || !config.roomCode.trim()) {
    return {
      mode: 'supabase-error',
      message: '请填写完整的 Supabase URL、Anon Key 与房间暗号',
    };
  }
  if (liveState === 'connected') {
    return {
      mode: 'supabase-ready',
      message: `实时同步已连接 · 房间「${config.roomCode.trim()}」`,
    };
  }
  if (liveState === 'connecting') {
    return {
      mode: 'supabase-ready',
      message: '正在连接云端房间…',
    };
  }
  if (liveState === 'reconnecting') {
    return {
      mode: 'supabase-error',
      message: '网络波动，正在自动重连…',
    };
  }
  if (liveState === 'offline') {
    return {
      mode: 'supabase-error',
      message: '当前离线，等待恢复连接',
    };
  }
  if (liveState === 'error') {
    return {
      mode: 'supabase-error',
      message: '连接失败，请检查配置、匿名登录开关或 RLS 权限',
    };
  }
  return {
    mode: 'supabase-ready',
    message: `配置已填写，等待建立连接 · 房间「${config.roomCode.trim()}」`,
  };
}

export interface RealtimeCallbacks {
  onPeersChange: (peers: Friend[]) => void;
  onIncomingReaction: (reaction: IncomingReaction) => void;
  onIncomingChat?: (msg: ChatMessage) => void;
  onIncomingPhoto?: (moment: PhotoMoment) => void;
  onPhotoLike?: (photoId: string, fromName: string) => void;
  onPhotoDelete?: (photoId: string) => void;
  onPhotoComment?: (photoId: string, comment: PhotoComment) => void;
  onHistoryLoaded?: (messages: ChatMessage[], photos: PhotoMoment[]) => void;
  onWishlistUpsert?: (pin: WishlistPin) => void;
  onWishlistDelete?: (pinId: string) => void;
  onWishlistLoaded?: (pins: WishlistPin[]) => void;
  onRoomStateSync?: (state: CoupleRoomState) => void;
  onRequestSelfBroadcast: () => void;
  onStatusChange?: (connected: boolean, detail?: string) => void;
  onConnectionStateChange?: (state: ConnectionState, detail?: string) => void;
}

type LocalRoomMessage =
  | { type: 'hello'; fromUserId: string }
  | { type: 'location'; snapshot: LocationSnapshot }
  | { type: 'reaction'; targetUserId: string; reaction: IncomingReaction }
  | { type: 'chat'; msg: ChatMessage }
  | { type: 'photo'; moment: PhotoMoment }
  | { type: 'photo_like'; photoId: string; fromUserId: string; fromName: string }
  | { type: 'photo_delete'; photoId: string; fromUserId: string }
  | { type: 'photo_comment'; photoId: string; comment: PhotoComment; fromUserId: string }
  | { type: 'wishlist_upsert'; pin: WishlistPin; fromUserId: string }
  | { type: 'wishlist_delete'; pinId: string; fromUserId: string }
  | { type: 'room_state'; state: CoupleRoomState; fromUserId: string }
  | { type: 'bye'; fromUserId: string };

/**
 * Bidirectional real-time sync engine supporting:
 * - `local-room`: instant zero-setup multi-tab sync via BroadcastChannel
 * - `supabase`: cross-device sync via Supabase Realtime (postgres_changes + broadcast)
 */
export class RealtimeSyncClient {
  private bc: BroadcastChannel | null = null;
  private supabase: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;
  private pollTimer: number | null = null;
  private peerEmitTimer: number | null = null;
  private peers = new Map<string, Friend>();
  private myUserId: string;
  private config: SyncConfig;
  private callbacks: RealtimeCallbacks;
  private closed = false;
  private channelSubscribed = false;
  private moodColumnSupported = true;
  private trustColumnsSupported = true;
  private authUserId: string | null = null;

  constructor(config: SyncConfig, myUserId: string, callbacks: RealtimeCallbacks) {
    this.config = config;
    this.myUserId = myUserId;
    this.callbacks = callbacks;
  }

  private getEffectiveUserId(): string {
    return this.authUserId ?? this.myUserId;
  }

  private setConnState(state: ConnectionState, detail?: string): void {
    this.callbacks.onConnectionStateChange?.(state, detail);
    if (state === 'connected') {
      this.callbacks.onStatusChange?.(true, detail);
    } else if (state === 'offline' || state === 'error' || state === 'idle') {
      this.callbacks.onStatusChange?.(false, detail);
    }
  }

  private async ensureAuthSession(): Promise<void> {
    if (!this.supabase) return;
    try {
      const { data } = await this.supabase.auth.getSession();
      if (data?.session?.user?.id) {
        this.authUserId = data.session.user.id;
        return;
      }
      const { data: anonData } = await this.supabase.auth.signInAnonymously();
      if (anonData?.user?.id) {
        this.authUserId = anonData.user.id;
      }
    } catch {
      // Legacy projects without Anonymous Sign-In enabled fall back to device ID cleanly
    }
  }

  connect(): void {
    this.disconnect();
    this.closed = false;
    const room = this.config.roomCode.trim();
    if (!this.config.enabled || !room || this.config.transport === 'off') {
      this.setConnState('idle');
      return;
    }

    if (this.config.transport === 'local-room') {
      if (typeof BroadcastChannel === 'undefined') {
        this.setConnState('error', '当前浏览器不支持 BroadcastChannel');
        return;
      }
      this.bc = new BroadcastChannel(`zenpop-room-${room}`);
      this.bc.onmessage = (ev: MessageEvent<LocalRoomMessage>) => {
        if (this.closed || !ev.data) return;
        const msg = ev.data;
        const selfId = this.getEffectiveUserId();
        if (msg.type === 'hello' && msg.fromUserId !== selfId) {
          this.callbacks.onRequestSelfBroadcast();
        } else if (msg.type === 'location' && msg.snapshot.userId !== selfId) {
          this.upsertPeer(msg.snapshot);
        } else if (msg.type === 'reaction' && msg.reaction.fromUserId !== selfId) {
          if (!msg.targetUserId || msg.targetUserId === selfId) {
            this.callbacks.onIncomingReaction(msg.reaction);
          }
        } else if (msg.type === 'chat' && msg.msg.senderId !== selfId) {
          this.callbacks.onIncomingChat?.(msg.msg);
        } else if (msg.type === 'photo' && msg.moment.authorId !== selfId) {
          this.callbacks.onIncomingPhoto?.(msg.moment);
        } else if (msg.type === 'photo_like' && msg.fromUserId !== selfId) {
          this.callbacks.onPhotoLike?.(msg.photoId, msg.fromName);
        } else if (msg.type === 'photo_delete' && msg.fromUserId !== selfId) {
          this.callbacks.onPhotoDelete?.(msg.photoId);
        } else if (msg.type === 'photo_comment' && msg.fromUserId !== selfId) {
          this.callbacks.onPhotoComment?.(msg.photoId, msg.comment);
        } else if (msg.type === 'wishlist_upsert' && msg.fromUserId !== selfId) {
          this.callbacks.onWishlistUpsert?.(msg.pin);
        } else if (msg.type === 'wishlist_delete' && msg.fromUserId !== selfId) {
          this.callbacks.onWishlistDelete?.(msg.pinId);
        } else if (msg.type === 'room_state' && msg.fromUserId !== selfId) {
          this.callbacks.onRoomStateSync?.(msg.state);
        } else if (msg.type === 'bye' && msg.fromUserId !== selfId) {
          this.peers.delete(msg.fromUserId);
          this.emitPeers();
        }
      };
      this.setConnState('connected', '本机双窗口已联通');
      this.bc.postMessage({ type: 'hello', fromUserId: this.getEffectiveUserId() } satisfies LocalRoomMessage);
      return;
    }

    // Supabase Realtime bidirectional sync
    if (!this.config.supabaseUrl.trim() || !this.config.supabaseAnonKey.trim()) {
      this.setConnState('configuring', '请补全 Supabase URL 与 Key');
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.setConnState('offline', '当前离线，等待恢复网络');
      return;
    }

    this.setConnState('connecting', '正在连接云端房间…');

    try {
      this.supabase = createClient(this.config.supabaseUrl.trim(), this.config.supabaseAnonKey.trim(), {
        auth: { persistSession: true, autoRefreshToken: true },
      });

      this.ensureAuthSession()
        .catch(() => undefined)
        .finally(() => {
          if (this.closed || !this.supabase) return;
          this.fetchRoomSnapshot(room);
          this.fetchOptionalHistory(room);
        });

      const channel = this.supabase
        .channel(`zenpop-room:${room}`, {
          config: { broadcast: { self: false }, private: Boolean(this.authUserId) },
        })
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'user_locations',
            filter: `room_code=eq.${room}`,
          },
          (payload) => {
            if (this.closed) return;
            const selfId = this.getEffectiveUserId();
            if (payload.eventType === 'DELETE') {
              const oldRow = payload.old as Partial<DbLocationRow>;
              if (oldRow.user_id && oldRow.user_id !== selfId) {
                this.peers.delete(oldRow.user_id);
                this.emitPeers();
              }
              return;
            }
            const row = payload.new as DbLocationRow;
            if (row && row.user_id && row.user_id !== selfId) {
              this.upsertPeer(rowToSnapshot(row));
            }
          },
        )
        .on('broadcast', { event: 'location' }, ({ payload }) => {
          if (this.closed || !payload) return;
          const snap = payload as LocationSnapshot;
          if (snap.userId && snap.userId !== this.getEffectiveUserId()) {
            this.upsertPeer(snap);
          }
        })
        .on('broadcast', { event: 'reaction' }, ({ payload }) => {
          if (this.closed || !payload) return;
          const selfId = this.getEffectiveUserId();
          const data = payload as { targetUserId?: string; reaction?: IncomingReaction };
          if (!data.reaction || data.reaction.fromUserId === selfId) return;
          if (!data.targetUserId || data.targetUserId === selfId) {
            this.callbacks.onIncomingReaction(data.reaction);
          }
        })
        .on('broadcast', { event: 'chat_msg' }, ({ payload }) => {
          if (this.closed || !payload) return;
          const msg = payload as ChatMessage;
          if (msg.senderId && msg.senderId !== this.getEffectiveUserId()) {
            this.callbacks.onIncomingChat?.(msg);
          }
        })
        .on('broadcast', { event: 'photo_moment' }, ({ payload }) => {
          if (this.closed || !payload) return;
          const moment = payload as PhotoMoment;
          if (moment.authorId && moment.authorId !== this.getEffectiveUserId()) {
            this.callbacks.onIncomingPhoto?.(moment);
          }
        })
        .on('broadcast', { event: 'photo_like' }, ({ payload }) => {
          if (this.closed || !payload) return;
          const d = payload as { photoId?: string; fromUserId?: string; fromName?: string };
          if (d.photoId && d.fromUserId !== this.getEffectiveUserId()) {
            this.callbacks.onPhotoLike?.(d.photoId, d.fromName || '好友');
          }
        })
        .on('broadcast', { event: 'photo_delete' }, ({ payload }) => {
          if (this.closed || !payload) return;
          const d = payload as { photoId?: string; fromUserId?: string };
          if (d.photoId && d.fromUserId !== this.getEffectiveUserId()) {
            this.callbacks.onPhotoDelete?.(d.photoId);
          }
        })
        .on('broadcast', { event: 'photo_comment' }, ({ payload }) => {
          if (this.closed || !payload) return;
          const d = payload as { photoId?: string; comment?: PhotoComment; fromUserId?: string };
          if (d.photoId && d.comment && d.fromUserId !== this.getEffectiveUserId()) {
            this.callbacks.onPhotoComment?.(d.photoId, d.comment);
          }
        })
        .on('broadcast', { event: 'wishlist_upsert' }, ({ payload }) => {
          if (this.closed || !payload) return;
          const d = payload as { pin?: WishlistPin; fromUserId?: string };
          if (d.pin && d.fromUserId !== this.getEffectiveUserId()) {
            this.callbacks.onWishlistUpsert?.(d.pin);
          }
        })
        .on('broadcast', { event: 'wishlist_delete' }, ({ payload }) => {
          if (this.closed || !payload) return;
          const d = payload as { pinId?: string; fromUserId?: string };
          if (d.pinId && d.fromUserId !== this.getEffectiveUserId()) {
            this.callbacks.onWishlistDelete?.(d.pinId);
          }
        })
        .on('broadcast', { event: 'room_state' }, ({ payload }) => {
          if (this.closed || !payload) return;
          const d = payload as { state?: CoupleRoomState; fromUserId?: string };
          if (d.state && d.fromUserId !== this.getEffectiveUserId()) {
            this.callbacks.onRoomStateSync?.(d.state);
          }
        })
        .subscribe((status) => {
          if (this.closed) return;
          if (status === 'SUBSCRIBED') {
            this.channelSubscribed = true;
            this.setConnState('connected', '实时同步已连接');
            this.callbacks.onRequestSelfBroadcast();
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            this.channelSubscribed = false;
            this.setConnState('reconnecting', '云端连接波动，将自动重连');
          } else if (status === 'CLOSED') {
            this.channelSubscribed = false;
          }
        });

      this.channel = channel;
      this.pollTimer = window.setInterval(() => {
        if (!this.closed) this.fetchRoomSnapshot(room);
      }, 20_000);
    } catch {
      this.setConnState('error', 'Supabase 初始化失败，请检查地址和 Key');
    }
  }

  private async fetchRoomSnapshot(room: string): Promise<void> {
    if (!this.supabase) return;
    try {
      const { data, error } = await this.supabase
        .from('user_locations')
        .select('*')
        .eq('room_code', room);
      if (error || !data || this.closed) return;
      const now = Date.now();
      const selfId = this.getEffectiveUserId();
      for (const row of data as DbLocationRow[]) {
        if (row.user_id === selfId) continue;
        const snap = rowToSnapshot(row);
        const prev = this.peers.get(snap.userId);
        this.peers.set(snap.userId, snapshotToFriend(snap, prev, now));
      }
      this.emitPeers();
    } catch {
      // Ignore transient network errors
    }
  }

  private upsertPeer(snap: LocationSnapshot): void {
    const prev = this.peers.get(snap.userId);
    this.peers.set(snap.userId, snapshotToFriend(snap, prev, Date.now()));
    this.scheduleEmitPeers();
  }

  private scheduleEmitPeers(): void {
    if (typeof window === 'undefined') {
      this.emitPeers();
      return;
    }
    if (this.peerEmitTimer !== null) return;
    this.peerEmitTimer = window.setTimeout(() => {
      this.peerEmitTimer = null;
      if (!this.closed) this.emitPeers();
    }, 50);
  }

  private emitPeers(): void {
    const now = Date.now();
    const list = Array.from(this.peers.values()).map((p) => ({
      ...p,
      isOnline: now - (p.presenceAtMs ?? p.lastUpdatedMs) < 90_000,
    }));
    this.callbacks.onPeersChange(list);
  }

  requestPeersRefresh(): void {
    if (this.closed || !this.config.enabled) return;
    const room = this.config.roomCode.trim();
    if (!room) return;
    if (this.config.transport === 'local-room' && this.bc) {
      this.bc.postMessage({ type: 'hello', fromUserId: this.myUserId } satisfies LocalRoomMessage);
      return;
    }
    if (this.config.transport === 'supabase') {
      this.fetchRoomSnapshot(room);
    }
  }

  /**
   * Re-establishes a dropped mobile WebSocket (e.g. after iOS background suspension)
   * and pulls any missed room snapshots, chat messages, photos, and wishlist pins.
   */
  ensureConnectedAndRefresh(): void {
    if (!this.config.enabled || this.config.transport === 'off') return;
    const room = this.config.roomCode.trim();
    if (!room) return;
    if (this.config.transport === 'local-room') {
      this.requestPeersRefresh();
      return;
    }
    if (this.config.transport === 'supabase') {
      if (!this.channelSubscribed || !this.channel || this.closed) {
        this.connect();
        return;
      }
      this.fetchRoomSnapshot(room);
      this.fetchOptionalHistory(room);
    }
  }

  async publishLocation(snapshot: LocationSnapshot, persistToDb: boolean = true): Promise<void> {
    if (this.closed || !this.config.enabled) return;
    const normalized: LocationSnapshot = {
      ...snapshot,
      userId: this.getEffectiveUserId(),
    };

    if (this.config.transport === 'local-room' && this.bc) {
      this.bc.postMessage({ type: 'location', snapshot: normalized } satisfies LocalRoomMessage);
      return;
    }

    if (this.config.transport === 'supabase') {
      // Fast ephemeral broadcast for smooth real-time updates
      if (this.channel) {
        this.channel
          .send({
            type: 'broadcast',
            event: 'location',
            payload: normalized,
          })
          .catch(() => undefined);
      }

      if (persistToDb && this.supabase) {
        const basePayload: Record<string, unknown> = {
          room_code: normalized.roomCode,
          user_id: normalized.userId,
          display_name: normalized.displayName,
          emoji: normalized.emoji,
          avatar_url: normalized.avatarUrl,
          color_from: normalized.colorFrom,
          color_to: normalized.colorTo,
          lat: normalized.coord ? normalized.coord.lat : null,
          lng: normalized.coord ? normalized.coord.lng : null,
          speed_kmh: normalized.speedKmh,
          battery: normalized.battery === null ? -1 : normalized.battery,
          is_charging: normalized.isCharging,
          privacy_mode: normalized.privacyMode,
          blur_radius_m: Math.round(normalized.blurRadiusMeters),
          place_name: normalized.placeName,
          place_emoji: normalized.placeEmoji,
          status_bubble: normalized.statusBubble || null,
          status_bubble_expires_at: normalized.statusBubbleExpiresAt
            ? new Date(normalized.statusBubbleExpiresAt).toISOString()
            : null,
          stay_start_at: new Date(normalized.stayStartMs).toISOString(),
          updated_at: new Date(normalized.updatedAtMs).toISOString(),
        };
        const withMood = this.moodColumnSupported
          ? { ...basePayload, mood_sticker: normalized.moodSticker ?? null }
          : basePayload;
        const withTrust = this.trustColumnsSupported
          ? {
              ...withMood,
              share_status: normalized.shareStatus,
              source: normalized.source,
              accuracy_m: normalized.accuracyMeters,
              captured_at: normalized.capturedAtMs
                ? new Date(normalized.capturedAtMs).toISOString()
                : null,
              sent_at: new Date(normalized.sentAtMs).toISOString(),
              presence_at: new Date(normalized.presenceAtMs).toISOString(),
            }
          : withMood;

        const res = await this.supabase
          .from('user_locations')
          .upsert(withTrust, { onConflict: 'room_code,user_id' });
        if (res.error) {
          const msg = res.error.message || '';
          if (this.trustColumnsSupported && /share_status|captured_at|presence_at|sent_at|accuracy_m|source/i.test(msg)) {
            this.trustColumnsSupported = false;
            await this.supabase
              .from('user_locations')
              .upsert(withMood, { onConflict: 'room_code,user_id' })
              .then(() => undefined, () => undefined);
          } else if (this.moodColumnSupported && /mood_sticker/i.test(msg)) {
            this.moodColumnSupported = false;
            await this.supabase
              .from('user_locations')
              .upsert(basePayload, { onConflict: 'room_code,user_id' })
              .then(() => undefined, () => undefined);
          }
        }
      }
    }
  }

  /**
   * Heartbeat that updates ONLY `presenceAtMs` / `sentAtMs`, never overwriting `capturedAtMs`.
   */
  async publishPresenceHeartbeat(lastSnapshot: LocationSnapshot): Promise<void> {
    if (this.closed || !this.config.enabled) return;
    const hb = buildPresenceHeartbeat(
      { ...lastSnapshot, userId: this.getEffectiveUserId() },
      Date.now(),
    );

    if (this.config.transport === 'local-room' && this.bc) {
      this.bc.postMessage({ type: 'location', snapshot: hb } satisfies LocalRoomMessage);
      return;
    }

    if (this.config.transport === 'supabase') {
      if (this.channel) {
        this.channel
          .send({ type: 'broadcast', event: 'location', payload: hb })
          .catch(() => undefined);
      }
      if (this.supabase && this.trustColumnsSupported) {
        await this.supabase
          .from('user_locations')
          .update({
            presence_at: new Date(hb.presenceAtMs).toISOString(),
            sent_at: new Date(hb.sentAtMs).toISOString(),
          })
          .eq('room_code', hb.roomCode)
          .eq('user_id', hb.userId)
          .then(() => undefined, () => undefined);
      }
    }
  }

  /** Immediately informs the room that location sharing has been paused and clears live coord. */
  async publishStopSharing(user: UserState): Promise<void> {
    if (this.closed || !this.config.enabled) return;
    const room = this.config.roomCode.trim();
    if (!room) return;
    const now = Date.now();
    const stopSnap: LocationSnapshot = {
      roomCode: room,
      userId: this.getEffectiveUserId(),
      displayName: user.name || '我',
      emoji: user.emoji || '😎',
      avatarUrl: user.avatarUrl,
      colorFrom: user.colorFrom || '#6366f1',
      colorTo: user.colorTo || '#ec4899',
      coord: null,
      speedKmh: 0,
      battery: user.battery,
      isCharging: user.isCharging,
      privacyMode: 'precise',
      shareStatus: 'off',
      source: user.locationSource,
      accuracyMeters: null,
      blurRadiusMeters: 0,
      placeName: '已暂停共享',
      placeEmoji: '🙈',
      statusBubble: '',
      statusBubbleExpiresAt: 0,
      moodSticker: user.moodSticker ?? null,
      nowPlaying: user.nowPlaying ?? null,
      trailSkin: user.trailSkin,
      motionSkinV4: user.motionSkinV4,
      stayStartMs: user.stayStartMs || now,
      capturedAtMs: null,
      sentAtMs: now,
      presenceAtMs: now,
      updatedAtMs: now,
    };
    await this.publishLocation(stopSnap, true);
  }

  async sendReaction(
    targetUserId: string,
    reaction: IncomingReaction,
  ): Promise<void> {
    if (this.closed || !this.config.enabled) return;

    if (this.config.transport === 'local-room' && this.bc) {
      this.bc.postMessage({
        type: 'reaction',
        targetUserId,
        reaction,
      } satisfies LocalRoomMessage);
      return;
    }

    if (this.config.transport === 'supabase') {
      if (this.channel) {
        this.channel
          .send({
            type: 'broadcast',
            event: 'reaction',
            payload: { targetUserId, reaction },
          })
          .catch(() => undefined);
      }
      if (this.supabase && reaction.kind !== 'peek' && reaction.kind !== 'heartbeat') {
        await this.supabase
          .from('emoji_reactions')
          .insert({
            room_code: this.config.roomCode.trim(),
            target_user_id: targetUserId,
            sender_user_id: reaction.fromUserId,
            sender_name: reaction.fromName,
            emoji: reaction.emoji,
            combo: reaction.combo,
            kind: reaction.kind,
          })
          .then(() => undefined, () => undefined);
      }
    }
  }

  private async fetchOptionalHistory(room: string): Promise<void> {
    if (!this.supabase || !this.callbacks.onHistoryLoaded) return;
    const msgs: ChatMessage[] = [];
    const photos: PhotoMoment[] = [];
    try {
      const { data: msgRows } = await this.supabase
        .from('couple_messages')
        .select('*')
        .eq('room_code', room)
        .order('created_at', { ascending: false })
        .limit(30);
      if (Array.isArray(msgRows)) {
        for (const r of msgRows.reverse()) {
          const mediaUrl = typeof r.photo_url === 'string' ? r.photo_url : null;
          const isAudio = Boolean(mediaUrl && mediaUrl.startsWith('data:audio/'));
          msgs.push({
            id: String(r.id),
            roomCode: String(r.room_code),
            senderId: String(r.sender_id),
            senderName: String(r.sender_name || '好友'),
            senderEmoji: String(r.sender_emoji || '😎'),
            senderAvatarUrl: r.sender_avatar_url ?? null,
            text: String(r.text || ''),
            photoUrl: isAudio ? null : mediaUrl,
            audioUrl: isAudio ? mediaUrl : null,
            audioDurationSec: null,
            createdAtMs: Date.parse(r.created_at) || Date.now(),
          });
        }
      }
    } catch {
      // Optional table may not exist yet — Realtime Broadcast still works!
    }
    try {
      const { data: photoRows } = await this.supabase
        .from('photo_moments')
        .select('*')
        .eq('room_code', room)
        .order('created_at', { ascending: false })
        .limit(20);
      if (Array.isArray(photoRows)) {
        for (const r of photoRows) {
          photos.push({
            id: String(r.id),
            roomCode: String(r.room_code),
            authorId: String(r.author_id),
            authorName: String(r.author_name || '好友'),
            authorEmoji: String(r.author_emoji || '😎'),
            authorAvatarUrl: r.author_avatar_url ?? null,
            imageUrl: String(r.image_url || ''),
            caption: String(r.caption || ''),
            coord: { lat: Number(r.lat), lng: Number(r.lng) },
            placeName: String(r.place_name || ''),
            likes: Number(r.likes || 0),
            comments: Array.isArray(r.comments) ? (r.comments as PhotoComment[]) : [],
            createdAtMs: Date.parse(r.created_at) || Date.now(),
          });
        }
      }
    } catch {
      // Optional table may not exist yet
    }
    if (!this.closed && (msgs.length > 0 || photos.length > 0)) {
      this.callbacks.onHistoryLoaded(msgs, photos);
    }

    if (this.callbacks.onWishlistLoaded) {
      try {
        const { data: wishRows } = await this.supabase
          .from('couple_wishlist')
          .select('*')
          .eq('room_code', room)
          .order('created_at', { ascending: false })
          .limit(60);
        if (!this.closed && Array.isArray(wishRows) && wishRows.length > 0) {
          const pins: WishlistPin[] = wishRows.map((r) => ({
            id: String(r.id),
            roomCode: String(r.room_code),
            title: String(r.title || ''),
            category: String(r.category || 'food') as WishlistCategory,
            emoji: String(r.emoji || '🍜'),
            note: String(r.note || ''),
            coord: { lat: Number(r.lat), lng: Number(r.lng) },
            status: r.status === 'visited' ? 'visited' : 'want',
            createdBy: String(r.created_by || ''),
            createdAtMs: Date.parse(r.created_at) || Date.now(),
            visitedAtMs: r.visited_at ? Date.parse(r.visited_at) : null,
          }));
          this.callbacks.onWishlistLoaded(pins);
        }
      } catch {
        // Optional table may not exist yet
      }
    }

    if (this.callbacks.onRoomStateSync) {
      try {
        const { data: stateRow } = await this.supabase
          .from('couple_room_state')
          .select('*')
          .eq('room_code', room)
          .maybeSingle();
        if (!this.closed && stateRow) {
          this.callbacks.onRoomStateSync({
            anniversaryDate: stateRow.anniversary_date ?? null,
            countdowns: Array.isArray(stateRow.countdowns) ? stateRow.countdowns : [],
            bumpMemories: Array.isArray(stateRow.bump_memories) ? stateRow.bump_memories : [],
            hangoutHistory: Array.isArray(stateRow.hangout_history) ? stateRow.hangout_history : [],
            visitedCities: Array.isArray(stateRow.visited_cities) ? stateRow.visited_cities : [],
            deletedCountdownIds:
              stateRow.deleted_countdown_ids && typeof stateRow.deleted_countdown_ids === 'object'
                ? stateRow.deleted_countdown_ids
                : {},
            deletedBumpIds:
              stateRow.deleted_bump_ids && typeof stateRow.deleted_bump_ids === 'object'
                ? stateRow.deleted_bump_ids
                : {},
            version: Number(stateRow.state_version ?? 0),
            updatedAtMs: Date.parse(stateRow.updated_at) || Date.now(),
          });
        }
      } catch {
        // Optional table may not exist yet
      }
    }
  }

  async sendChatMessage(msg: ChatMessage): Promise<{ ok: boolean; error?: string }> {
    if (this.closed || !this.config.enabled) {
      return { ok: false, error: '当前未连接到房间' };
    }
    if (this.config.transport === 'local-room' && this.bc) {
      try {
        this.bc.postMessage({ type: 'chat', msg } satisfies LocalRoomMessage);
        return { ok: true };
      } catch {
        return { ok: false, error: '本机双窗口发送失败' };
      }
    }
    if (this.config.transport === 'supabase') {
      let broadcastOk = false;
      if (this.channel) {
        try {
          const bRes = await this.channel.send({ type: 'broadcast', event: 'chat_msg', payload: msg });
          broadcastOk = bRes === 'ok';
        } catch {
          broadcastOk = false;
        }
      }
      if (this.supabase) {
        try {
          const { error } = await this.supabase.from('couple_messages').insert({
            id: msg.id,
            room_code: msg.roomCode,
            sender_id: this.getEffectiveUserId(),
            sender_name: msg.senderName,
            sender_emoji: msg.senderEmoji,
            sender_avatar_url: msg.senderAvatarUrl,
            text: msg.text,
            photo_url: msg.audioUrl ?? msg.photoUrl ?? null,
            created_at: new Date(msg.createdAtMs).toISOString(),
          });
          if (error) {
            return broadcastOk
              ? { ok: true }
              : { ok: false, error: error.message || '消息写入失败' };
          }
          return { ok: true };
        } catch {
          return broadcastOk ? { ok: true } : { ok: false, error: '网络异常，请重试' };
        }
      }
      return broadcastOk ? { ok: true } : { ok: false, error: '云端通道尚未就绪' };
    }
    return { ok: false, error: '未启用联机' };
  }

  async publishPhotoMoment(moment: PhotoMoment): Promise<void> {
    if (this.closed || !this.config.enabled) return;
    if (this.config.transport === 'local-room' && this.bc) {
      this.bc.postMessage({ type: 'photo', moment } satisfies LocalRoomMessage);
      return;
    }
    if (this.config.transport === 'supabase') {
      if (this.channel) {
        this.channel
          .send({ type: 'broadcast', event: 'photo_moment', payload: moment })
          .catch(() => undefined);
      }
      if (this.supabase) {
        await this.supabase
          .from('photo_moments')
          .insert({
            id: moment.id,
            room_code: moment.roomCode,
            author_id: moment.authorId,
            author_name: moment.authorName,
            author_emoji: moment.authorEmoji,
            author_avatar_url: moment.authorAvatarUrl,
            image_url: moment.imageUrl,
            caption: moment.caption,
            lat: moment.coord.lat,
            lng: moment.coord.lng,
            place_name: moment.placeName,
            likes: moment.likes,
            created_at: new Date(moment.createdAtMs).toISOString(),
          })
          .then(() => undefined, () => undefined);
      }
    }
  }

  async likePhotoMoment(photoId: string, nextLikes: number, fromName: string): Promise<void> {
    if (this.closed || !this.config.enabled) return;
    if (this.config.transport === 'local-room' && this.bc) {
      this.bc.postMessage({
        type: 'photo_like',
        photoId,
        fromUserId: this.myUserId,
        fromName,
      } satisfies LocalRoomMessage);
      return;
    }
    if (this.config.transport === 'supabase') {
      if (this.channel) {
        this.channel
          .send({
            type: 'broadcast',
            event: 'photo_like',
            payload: { photoId, fromUserId: this.myUserId, fromName },
          })
          .catch(() => undefined);
      }
      if (this.supabase) {
        await this.supabase
          .from('photo_moments')
          .update({ likes: nextLikes })
          .eq('id', photoId)
          .then(() => undefined, () => undefined);
      }
    }
  }

  async deletePhotoMoment(photoId: string): Promise<void> {
    if (this.closed || !this.config.enabled) return;
    if (this.config.transport === 'local-room' && this.bc) {
      this.bc.postMessage({
        type: 'photo_delete',
        photoId,
        fromUserId: this.myUserId,
      } satisfies LocalRoomMessage);
      return;
    }
    if (this.config.transport === 'supabase') {
      if (this.channel) {
        this.channel
          .send({
            type: 'broadcast',
            event: 'photo_delete',
            payload: { photoId, fromUserId: this.myUserId },
          })
          .catch(() => undefined);
      }
      if (this.supabase) {
        await this.supabase
          .from('photo_moments')
          .delete()
          .eq('id', photoId)
          .then(() => undefined, () => undefined);
      }
    }
  }

  async commentPhotoMoment(
    photoId: string,
    nextComments: PhotoComment[],
    comment: PhotoComment,
  ): Promise<void> {
    if (this.closed || !this.config.enabled) return;
    if (this.config.transport === 'local-room' && this.bc) {
      this.bc.postMessage({
        type: 'photo_comment',
        photoId,
        comment,
        fromUserId: this.myUserId,
      } satisfies LocalRoomMessage);
      return;
    }
    if (this.config.transport === 'supabase') {
      if (this.channel) {
        this.channel
          .send({
            type: 'broadcast',
            event: 'photo_comment',
            payload: { photoId, comment, fromUserId: this.myUserId },
          })
          .catch(() => undefined);
      }
      if (this.supabase) {
        await this.supabase
          .from('photo_moments')
          .update({ comments: nextComments })
          .eq('id', photoId)
          .then(() => undefined, () => undefined);
      }
    }
  }

  async publishRoomState(state: CoupleRoomState): Promise<void> {
    if (this.closed || !this.config.enabled) return;
    const room = this.config.roomCode.trim();
    if (!room) return;
    if (this.config.transport === 'local-room' && this.bc) {
      this.bc.postMessage({
        type: 'room_state',
        state,
        fromUserId: this.getEffectiveUserId(),
      } satisfies LocalRoomMessage);
      return;
    }
    if (this.config.transport === 'supabase') {
      if (this.channel) {
        this.channel
          .send({
            type: 'broadcast',
            event: 'room_state',
            payload: { state, fromUserId: this.getEffectiveUserId() },
          })
          .catch(() => undefined);
      }
      if (this.supabase) {
        const baseState = {
          room_code: room,
          anniversary_date: state.anniversaryDate,
          countdowns: state.countdowns,
          bump_memories: state.bumpMemories.slice(0, 40),
          hangout_history: state.hangoutHistory.slice(0, 40),
          visited_cities: state.visitedCities,
          updated_at: new Date(state.updatedAtMs).toISOString(),
        };
        const withTombstones = {
          ...baseState,
          deleted_countdown_ids: state.deletedCountdownIds ?? {},
          deleted_bump_ids: state.deletedBumpIds ?? {},
          state_version: state.version ?? 1,
        };
        const res = await this.supabase
          .from('couple_room_state')
          .upsert(withTombstones, { onConflict: 'room_code' });
        if (res.error && /deleted_countdown_ids|deleted_bump_ids|state_version/i.test(res.error.message || '')) {
          await this.supabase
            .from('couple_room_state')
            .upsert(baseState, { onConflict: 'room_code' })
            .then(() => undefined, () => undefined);
        }
      }
    }
  }

  async upsertWishlistPin(pin: WishlistPin): Promise<void> {
    if (this.closed || !this.config.enabled) return;
    if (this.config.transport === 'local-room' && this.bc) {
      this.bc.postMessage({
        type: 'wishlist_upsert',
        pin,
        fromUserId: this.myUserId,
      } satisfies LocalRoomMessage);
      return;
    }
    if (this.config.transport === 'supabase') {
      if (this.channel) {
        this.channel
          .send({
            type: 'broadcast',
            event: 'wishlist_upsert',
            payload: { pin, fromUserId: this.myUserId },
          })
          .catch(() => undefined);
      }
      if (this.supabase) {
        await this.supabase
          .from('couple_wishlist')
          .upsert({
            id: pin.id,
            room_code: pin.roomCode,
            title: pin.title,
            category: pin.category,
            emoji: pin.emoji,
            note: pin.note,
            lat: pin.coord.lat,
            lng: pin.coord.lng,
            status: pin.status,
            created_by: pin.createdBy,
            created_at: new Date(pin.createdAtMs).toISOString(),
            visited_at: pin.visitedAtMs ? new Date(pin.visitedAtMs).toISOString() : null,
          })
          .then(() => undefined, () => undefined);
      }
    }
  }

  async deleteWishlistPin(pinId: string): Promise<void> {
    if (this.closed || !this.config.enabled) return;
    if (this.config.transport === 'local-room' && this.bc) {
      this.bc.postMessage({
        type: 'wishlist_delete',
        pinId,
        fromUserId: this.myUserId,
      } satisfies LocalRoomMessage);
      return;
    }
    if (this.config.transport === 'supabase') {
      if (this.channel) {
        this.channel
          .send({
            type: 'broadcast',
            event: 'wishlist_delete',
            payload: { pinId, fromUserId: this.myUserId },
          })
          .catch(() => undefined);
      }
      if (this.supabase) {
        await this.supabase
          .from('couple_wishlist')
          .delete()
          .eq('id', pinId)
          .then(() => undefined, () => undefined);
      }
    }
  }

  async removePeer(userId: string): Promise<boolean> {
    if (this.closed) return false;
    const room = this.config.roomCode.trim();
    if (this.config.transport === 'supabase' && this.supabase && room) {
      // Prefer server-side membership revocation RPC when v2 schema is installed
      let revoked = false;
      try {
        const rpcRes = await this.supabase.rpc('revoke_member', {
          p_room_code: room,
          p_target_user_id: userId,
        });
        if (!rpcRes.error) revoked = true;
      } catch {
        // Fallback to location row cleanup on legacy v1 schema
      }
      if (!revoked) {
        try {
          const { error } = await this.supabase
            .from('user_locations')
            .delete()
            .eq('room_code', room)
            .eq('user_id', userId);
          if (error) return false;
        } catch {
          return false;
        }
      }
    }
    this.peers.delete(userId);
    this.emitPeers();
    return true;
  }

  async leaveRoom(): Promise<void> {
    const room = this.config.roomCode.trim();
    if (this.config.transport === 'supabase' && this.supabase && room) {
      try {
        const rpcRes = await this.supabase.rpc('leave_room', { p_room_code: room });
        if (rpcRes.error) {
          await this.supabase
            .from('user_locations')
            .delete()
            .eq('room_code', room)
            .eq('user_id', this.getEffectiveUserId());
        }
      } catch {
        // Best-effort cleanup
      }
    }
    this.disconnect();
  }

  disconnect(): void {
    this.closed = true;
    this.channelSubscribed = false;
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.peerEmitTimer !== null) {
      window.clearTimeout(this.peerEmitTimer);
      this.peerEmitTimer = null;
    }
    if (this.bc) {
      try {
        this.bc.postMessage({ type: 'bye', fromUserId: this.myUserId } satisfies LocalRoomMessage);
      } catch {
        // Ignore close race
      }
      this.bc.close();
      this.bc = null;
    }
    if (this.channel && this.supabase) {
      this.supabase.removeChannel(this.channel).catch(() => undefined);
    }
    this.channel = null;
    this.supabase = null;
    this.peers.clear();
  }
}

export const DEFAULT_SYNC_CONFIG: SyncConfig = {
  enabled: false,
  transport: 'off',
  showDemoFriends: true,
  supabaseUrl: '',
  supabaseAnonKey: '',
  roomCode: '',
  displayName: '我',
};
