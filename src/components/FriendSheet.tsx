import React, { useRef } from 'react';
import {
  Battery,
  BatteryCharging,
  Clock,
  Ghost,
  MapPin,
  MessageCircle,
  Navigation,
  Radio,
  Sparkles,
  X,
} from 'lucide-react';
import type { Friend, LatLng, ShareStatus, WeatherInfo } from '../types';
import {
  formatDistance,
  formatDuration,
  formatEta,
  formatSpeedLabel,
} from '../utils/coordTransform';
import { openAmapNavigation } from '../utils/amapLinks';
import { SHARE_STATUS_META } from '../utils/privacy';
import { getMoodMeta } from '../utils/moods';
import { getBatteryBadgeColor } from '../utils/contrast';

interface FriendSheetProps {
  friend: Friend;
  distanceMeters: number;
  roomShareStatus: ShareStatus;
  weather: WeatherInfo | null;
  unreadChatCount: number;
  isMidpointActive?: boolean;
  nowMs: number;
  onClose: () => void;
  onSendEmoji: (emoji: string, sourceEvent?: { clientX: number; clientY: number }) => void;
  onPoke: (friend: Friend) => void;
  onPeek: (friend: Friend) => void;
  onOpenChat: (friend: Friend) => void;
  onBumpTest: (friend: Friend) => void;
  onOpenMidpoint: (friend: Friend) => void;
  onOpenHeartbeat: (friend: Friend) => void;
  onOpenPrivacy: () => void;
}

const EMOJI_BAR = ['❤️', '🔥', '💩', '👻', '🎉', '🧊', '👀', '⚡'];

export const FriendSheet: React.FC<FriendSheetProps> = ({
  friend,
  distanceMeters,
  roomShareStatus,
  weather,
  unreadChatCount,
  isMidpointActive,
  nowMs,
  onClose,
  onSendEmoji,
  onPoke,
  onPeek,
  onOpenChat,
  onBumpTest,
  onOpenMidpoint,
  onOpenHeartbeat,
  onOpenPrivacy,
}) => {
  const holdTimerRef = useRef<number | null>(null);
  const speedInfo = formatSpeedLabel(friend.speedKmh);
  const privacyMeta = SHARE_STATUS_META[roomShareStatus];
  const moodMeta = getMoodMeta(friend.moodSticker);
  const isRealNoLocation =
    Boolean(friend.isRealFriend) &&
    (friend.shareStatus === 'off' || friend.capturedAtMs == null);
  const locAgeMs =
    friend.capturedAtMs != null ? Math.max(0, nowMs - friend.capturedAtMs) : null;
  const presenceAgeMs = Math.max(
    0,
    nowMs - (friend.presenceAtMs ?? friend.lastUpdatedMs),
  );

  const stopHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const startHold = (emoji: string, e: React.PointerEvent<HTMLButtonElement>) => {
    const pt = { clientX: e.clientX, clientY: e.clientY };
    onSendEmoji(emoji, pt);
    stopHold();
    holdTimerRef.current = window.setInterval(() => {
      onSendEmoji(emoji, pt);
    }, 130);
  };

  const openAmapNav = (coord: LatLng, name: string) => {
    openAmapNavigation(coord, name);
  };

  const batteryColor =
    friend.battery === null
      ? '#94a3b8'
      : friend.battery <= 20
        ? '#fb7185'
        : friend.isCharging
          ? '#4ade80'
          : '#38bdf8';
  const batteryBadgeBg = getBatteryBadgeColor(friend.battery, friend.isCharging);

  const bubbleActive =
    Boolean(friend.statusBubble) &&
    (!friend.statusBubbleExpiresAt || friend.statusBubbleExpiresAt > nowMs);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[132px] z-40 flex justify-center px-3">
      <div className="zen-pop-in pointer-events-auto glass-card w-full max-w-md rounded-3xl p-4 text-white">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full p-[3px] shadow-xl"
              style={{
                background: `linear-gradient(135deg, ${friend.colorFrom}, ${friend.colorTo})`,
              }}
            >
              <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-slate-900 text-3xl leading-none">
                {friend.avatarUrl ? (
                  <img src={friend.avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  friend.emoji
                )}
              </div>
              {friend.isRealFriend ? (
                <span
                  className={`absolute -bottom-0.5 -right-0.5 rounded-full border-2 border-slate-900 px-1 text-[9px] font-black text-slate-950 ${
                    friend.isOnline === false ? 'bg-slate-400' : 'bg-emerald-400'
                  }`}
                >
                  {friend.isOnline === false ? '离' : '真'}
                </span>
              ) : friend.isMoving ? (
                <span className="absolute -bottom-0.5 -right-0.5 rounded-full border-2 border-slate-900 bg-emerald-400 px-1 text-[9px] font-black text-slate-950">
                  动
                </span>
              ) : null}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="truncate text-lg font-black tracking-tight">{friend.name}</h3>
                {friend.isRealFriend && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                      friend.isOnline === false
                        ? 'bg-slate-600/60 text-slate-200'
                        : 'bg-emerald-500/25 text-emerald-200'
                    }`}
                  >
                    {friend.isOnline === false
                      ? `设备离线 · ${formatDuration(presenceAgeMs)}前`
                      : '设备在线'}
                  </span>
                )}
                <button
                  type="button"
                  onClick={onOpenPrivacy}
                  className="flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-100 hover:bg-white/20"
                  title="查看或修改房间统一共享状态"
                >
                  <Ghost className="h-3 w-3" style={{ color: privacyMeta.color }} />
                  <span>我：{privacyMeta.shortLabel}</span>
                </button>
              </div>

              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-300">
                <span className="font-semibold text-white">
                  {isRealNoLocation ? '🙈 对方已暂停共享位置' : `${friend.placeEmoji} ${friend.placeName}`}
                </span>
                {!isRealNoLocation && (
                  <span className="flex items-center gap-1 text-slate-400">
                    <Clock className="h-3 w-3" />
                    {friend.isRealFriend && locAgeMs !== null
                      ? `位置更新于 ${locAgeMs < 60_000 ? '1 分钟内' : `${formatDuration(locAgeMs)}前`}`
                      : friend.isMoving
                        ? `${speedInfo.emoji} ${speedInfo.label} ${friend.speedKmh.toFixed(0)} km/h`
                        : `已停留 ${formatDuration(nowMs - friend.stayStartMs)}`}
                  </span>
                )}
                {weather && (
                  <span className="rounded-full bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-100">
                    {weather.emoji} {weather.tempC}°C {weather.label}
                  </span>
                )}
              </div>

              {(moodMeta || bubbleActive || friend.nowPlaying?.title) && (
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  {moodMeta && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold text-white shadow"
                      style={{ background: moodMeta.badgeBg }}
                    >
                      <span>{moodMeta.emoji}</span>
                      <span>{moodMeta.label}</span>
                    </span>
                  )}
                  {friend.nowPlaying?.title &&
                    (friend.nowPlaying.url && /^https?:\/\//i.test(friend.nowPlaying.url) ? (
                      <a
                        href={friend.nowPlaying.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-fuchsia-300/40 bg-gradient-to-r from-fuchsia-600/45 to-pink-600/45 px-2 py-0.5 text-[10px] font-bold text-fuchsia-100 hover:brightness-110"
                      >
                        <span className="zen-vinyl-spin">💿</span>
                        <span>正在听《{friend.nowPlaying.title}》</span>
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-fuchsia-300/40 bg-gradient-to-r from-fuchsia-600/45 to-pink-600/45 px-2 py-0.5 text-[10px] font-bold text-fuchsia-100">
                        <span className="zen-vinyl-spin">💿</span>
                        <span>正在听《{friend.nowPlaying.title}》</span>
                      </span>
                    ))}
                  {bubbleActive && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-pink-500/25 px-2 py-0.5 text-[11px] font-semibold text-pink-100">
                      <span>“{friend.statusBubble}”</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-slate-300 transition hover:bg-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Metrics Row */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-white/5 px-3 py-2">
            <div className="text-[10px] text-slate-400">直线距离</div>
            {isRealNoLocation ? (
              <>
                <div className="text-sm font-black text-slate-300">未共享</div>
                <div className="truncate text-[10px] text-slate-500">等待对方开启</div>
              </>
            ) : (
              <>
                <div className="text-sm font-black text-white">{formatDistance(distanceMeters)}</div>
                <div className="truncate text-[10px] text-slate-400">{formatEta(distanceMeters)}</div>
              </>
            )}
          </div>

          <div className="rounded-2xl bg-white/5 px-3 py-2">
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>手机电量</span>
              {friend.battery === null ? (
                <span>🍎</span>
              ) : friend.isCharging ? (
                <BatteryCharging className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Battery className="h-3.5 w-3.5" style={{ color: batteryColor }} />
              )}
            </div>
            {friend.battery === null ? (
              <>
                <div className="text-sm font-black text-slate-200">iOS 网页</div>
                <div className="truncate text-[10px] text-slate-400">系统限制读取电量</div>
              </>
            ) : (
              <>
                <div className="text-sm font-black" style={{ color: batteryColor }}>
                  {friend.battery}%
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${friend.battery}%`, backgroundColor: batteryBadgeBg }}
                  />
                </div>
              </>
            )}
          </div>

          <div className="rounded-2xl bg-white/5 px-3 py-2">
            <div className="text-[10px] text-slate-400">当前速度</div>
            <div className="text-sm font-black text-white">
              {friend.speedKmh < 1.2 ? '0' : friend.speedKmh.toFixed(1)}{' '}
              <span className="text-[10px] font-semibold text-slate-400">km/h</span>
            </div>
            <div className="text-[10px] text-slate-300">
              {speedInfo.emoji} {speedInfo.label}
            </div>
          </div>
        </div>

        {/* Emoji Bomb Strip */}
        <div className="mt-3">
          <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold text-slate-400">
            <span>表情轰炸（对方屏幕会实时炸开连击）</span>
            <span className="text-pink-300">COMBO ⚡</span>
          </div>
          <div className="flex items-center justify-between gap-1 rounded-2xl border border-white/10 bg-slate-950/55 px-2 py-1.5">
            {EMOJI_BAR.map((emoji) => (
              <button
                key={emoji}
                onPointerDown={(e) => startHold(emoji, e)}
                onPointerUp={stopHold}
                onPointerLeave={stopHold}
                onPointerCancel={stopHold}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-2xl transition hover:scale-125 hover:bg-white/10 active:scale-90"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-3 grid grid-cols-4 gap-1.5">
          <button
            onClick={() => onOpenChat(friend)}
            className="relative flex items-center justify-center gap-1 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 py-2.5 text-[11px] font-bold text-white shadow-md transition hover:scale-[1.02] active:scale-95"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>微聊</span>
            {unreadChatCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-300 px-1 text-[9px] font-black text-slate-900">
                {unreadChatCount}
              </span>
            )}
          </button>

          <button
            onClick={() => onPoke(friend)}
            className="flex items-center justify-center gap-1 rounded-2xl bg-gradient-to-r from-indigo-500 to-purple-500 py-2.5 text-[11px] font-bold text-white shadow-md transition hover:scale-[1.02] active:scale-95"
          >
            <Radio className="h-3.5 w-3.5" />
            <span>戳戳</span>
          </button>

          <button
            onClick={() => onBumpTest(friend)}
            className="flex items-center justify-center gap-1 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 py-2.5 text-[11px] font-bold text-white shadow-md transition hover:scale-[1.02] active:scale-95"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>碰碰</span>
          </button>

          <button
            onClick={() => openAmapNav(friend.coord, friend.name)}
            disabled={isRealNoLocation}
            className="flex items-center justify-center gap-1 rounded-2xl border border-white/15 bg-white/10 py-2.5 text-[11px] font-bold text-white transition hover:bg-white/20 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Navigation className="h-3.5 w-3.5 text-sky-300" />
            <span>导航</span>
          </button>
        </div>

        <div className="mt-2 grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => onOpenMidpoint(friend)}
            disabled={isRealNoLocation}
            className={`flex items-center justify-center gap-1 rounded-2xl border py-2 text-[11px] font-bold transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 ${
              isMidpointActive
                ? 'border-pink-400 bg-gradient-to-r from-pink-500/35 to-indigo-500/35 text-white'
                : 'border-white/15 bg-white/5 text-pink-100 hover:bg-white/15'
            }`}
          >
            <MapPin className="h-3.5 w-3.5 text-pink-300" />
            <span>{isMidpointActive ? '已标中点' : '约会中点'}</span>
          </button>

          <button
            type="button"
            onClick={() => onPeek(friend)}
            className="flex items-center justify-center gap-1 rounded-2xl border border-indigo-400/35 bg-indigo-500/20 py-2 text-[11px] font-bold text-indigo-100 transition hover:bg-indigo-500/35 active:scale-[0.99]"
          >
            <span>👀 打招呼</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenHeartbeat(friend)}
            className="flex items-center justify-center gap-1 rounded-2xl border border-rose-400/35 bg-rose-500/20 py-2 text-[11px] font-bold text-rose-100 transition hover:bg-rose-500/35 active:scale-[0.99]"
          >
            <span>💓 传心跳</span>
          </button>
        </div>
      </div>
    </div>
  );
};
