import React from 'react';
import {
  Camera,
  Footprints,
  Heart,
  HeartHandshake,
  LocateFixed,
  MessageCircleHeart,
  Sparkles,
  Star,
} from 'lucide-react';
import type { Friend } from '../types';

interface BottomDockProps {
  friends: Friend[];
  selectedFriendId: string | null;
  isSimWalk: boolean;
  useRealGps: boolean;
  bubbleOpen: boolean;
  onSelectFriend: (friendId: string) => void;
  onCenterMe: () => void;
  onToggleSimWalk: () => void;
  onToggleBubble: () => void;
  onOpenPhotoMoment: () => void;
  onOpenWishlist: () => void;
  onOpenHeartbeat: () => void;
  onOpenTimeline: () => void;
  onTriggerDemoBump: () => void;
  onOpenInvite?: () => void;
}

export const BottomDock: React.FC<BottomDockProps> = ({
  friends,
  selectedFriendId,
  isSimWalk,
  useRealGps,
  bubbleOpen,
  onSelectFriend,
  onCenterMe,
  onToggleSimWalk,
  onToggleBubble,
  onOpenPhotoMoment,
  onOpenWishlist,
  onOpenHeartbeat,
  onOpenTimeline,
  onTriggerDemoBump,
  onOpenInvite,
}) => {
  const showWalkButton = !useRealGps || isSimWalk;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2 px-3 pb-safe">
      {/* Unified Atelier Atlas quick action rail (edge-fade mask hints horizontal scroll on compact phones) */}
      <div className="pointer-events-auto aa-dock-fade flex max-w-full items-center overflow-x-auto px-2 py-0.5 no-scrollbar">
        <div className="aa-hud-pill flex items-center gap-0.5 rounded-full p-1 pr-3">
          <button
            onClick={onCenterMe}
            className="flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:bg-black/5 active:scale-95"
          >
            <LocateFixed className="h-3.5 w-3.5 opacity-75" />
            <span>回到我</span>
          </button>

          <button
            onClick={onOpenPhotoMoment}
            className="flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:bg-black/5 active:scale-95"
          >
            <Camera className="h-3.5 w-3.5 text-rose-500" />
            <span>随拍</span>
          </button>

          <button
            onClick={onOpenWishlist}
            className="flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:bg-black/5 active:scale-95"
          >
            <Star className="h-3.5 w-3.5 text-amber-500" />
            <span>心愿</span>
          </button>

          <button
            onClick={onOpenHeartbeat}
            className="flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:bg-black/5 active:scale-95"
          >
            <HeartHandshake className="h-3.5 w-3.5 text-pink-500" />
            <span>心跳</span>
          </button>

          <button
            onClick={onToggleBubble}
            className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition active:scale-95 ${
              bubbleOpen ? 'aa-hud-active' : 'hover:bg-black/5'
            }`}
          >
            <MessageCircleHeart className="h-3.5 w-3.5 text-violet-500" />
            <span>气泡</span>
          </button>

          <button
            onClick={onOpenTimeline}
            className="flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:bg-black/5 active:scale-95"
          >
            <Heart className="h-3.5 w-3.5 text-rose-500" />
            <span>回忆</span>
          </button>

          {showWalkButton && (
            <button
              onClick={onToggleSimWalk}
              className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition active:scale-95 ${
                isSimWalk ? 'aa-hud-active' : 'hover:bg-black/5'
              }`}
            >
              <Footprints className="h-3.5 w-3.5 text-sky-500" />
              <span>{isSimWalk ? '停止' : '漫步'}</span>
            </button>
          )}

          <button
            onClick={onTriggerDemoBump}
            className="flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:bg-black/5 active:scale-95"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            <span>碰一碰</span>
          </button>
        </div>
      </div>

      {/* Friend Avatar Carousel */}
      <div className="pointer-events-auto aa-hud-pill flex max-w-full items-center gap-2.5 overflow-x-auto rounded-full px-3.5 py-2 no-scrollbar">
        {friends.length === 0 ? (
          <div className="flex items-center gap-2.5 px-2 py-1">
            <span className="aa-hud-muted text-xs font-semibold">
              等待另一半加入房间
            </span>
            {onOpenInvite && (
              <button
                type="button"
                onClick={onOpenInvite}
                className="rounded-full bg-gradient-to-r from-indigo-500 to-pink-500 px-3 py-1.5 text-[11px] font-black text-white shadow hover:brightness-110 active:scale-95"
              >
                💌 邀请加入
              </button>
            )}
          </div>
        ) : (
          friends.map((f) => {
            const isSelected = f.id === selectedFriendId;
            const batteryColor =
              f.battery === null
                ? '#64748b'
                : f.battery <= 20
                  ? '#e11d48'
                  : f.isCharging
                    ? '#16a34a'
                    : '#0284c7';

            return (
              <button
                key={f.id}
                onClick={() => onSelectFriend(f.id)}
                className={`relative flex shrink-0 flex-col items-center gap-0.5 transition duration-200 ${
                  isSelected
                    ? '-translate-y-0.5 scale-108'
                    : 'opacity-92 hover:scale-105 hover:opacity-100'
                }`}
              >
                <div
                  className="relative h-10 w-10 rounded-full p-[2px] shadow-sm"
                  style={{
                    background: `linear-gradient(135deg, ${f.colorFrom}, ${f.colorTo})`,
                    boxShadow: isSelected
                      ? `0 0 0 2.5px rgba(255,255,255,0.95), 0 6px 14px ${f.colorTo}66`
                      : undefined,
                  }}
                >
                  <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-slate-900 text-lg leading-none">
                    {f.avatarUrl ? (
                      <img src={f.avatarUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      f.emoji
                    )}
                  </div>

                  {/* Online dot for real friends or moving dot for demo friends */}
                  {f.isRealFriend ? (
                    <span
                      className={`absolute -left-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${
                        f.isOnline === false ? 'bg-slate-400' : 'bg-emerald-500'
                      }`}
                      title={f.isOnline === false ? '离线' : '真人在线'}
                    />
                  ) : f.isMoving ? (
                    <span
                      className="absolute -left-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500"
                      title="正在移动"
                    />
                  ) : null}

                  {/* Unread bubble */}
                  {f.unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold tabular-nums text-white shadow-sm">
                      {f.unreadCount}
                    </span>
                  )}

                  {/* Battery badge */}
                  {f.battery !== null && (
                    <span
                      className="absolute -bottom-0.5 -right-0.5 rounded-full border border-white/90 px-1 text-[8px] font-bold leading-tight tabular-nums text-white"
                      style={{ backgroundColor: batteryColor }}
                    >
                      {f.battery}
                    </span>
                  )}
                </div>
                <span className="max-w-12 truncate text-[10px] font-semibold">
                  {f.name}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
