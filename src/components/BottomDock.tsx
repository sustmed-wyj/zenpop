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
}) => {
  const showWalkButton = !useRealGps || isSimWalk;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2 px-3 pb-safe">
      {/* Quick floating action row (horizontally scrollable for compact iPhone screens) */}
      <div className="pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto px-1 no-scrollbar">
        <button
          onClick={onCenterMe}
          className="glass-pill flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:scale-105 active:scale-95"
        >
          <LocateFixed className="h-3.5 w-3.5 text-indigo-300" />
          <span>回到我</span>
        </button>

        <button
          onClick={onOpenPhotoMoment}
          className="glass-pill flex shrink-0 items-center gap-1 rounded-full border-pink-400/40 bg-pink-500/20 px-2.5 py-1.5 text-[11px] font-bold text-pink-50 transition hover:scale-105 active:scale-95"
        >
          <Camera className="h-3.5 w-3.5 text-pink-300" />
          <span>po图</span>
        </button>

        <button
          onClick={onOpenWishlist}
          className="glass-pill flex shrink-0 items-center gap-1 rounded-full border-amber-400/40 bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-bold text-amber-50 transition hover:scale-105 active:scale-95"
        >
          <Star className="h-3.5 w-3.5 text-amber-300" />
          <span>心愿</span>
        </button>

        <button
          onClick={onOpenHeartbeat}
          className="glass-pill flex shrink-0 items-center gap-1 rounded-full border-rose-400/45 bg-rose-500/20 px-2.5 py-1.5 text-[11px] font-bold text-rose-50 transition hover:scale-105 active:scale-95"
        >
          <HeartHandshake className="h-3.5 w-3.5 text-rose-300" />
          <span>心跳</span>
        </button>

        <button
          onClick={onToggleBubble}
          className={`glass-pill flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold transition hover:scale-105 active:scale-95 ${
            bubbleOpen
              ? 'border-pink-400/80 bg-pink-500/35 text-pink-100'
              : 'text-white'
          }`}
        >
          <MessageCircleHeart className="h-3.5 w-3.5 text-pink-300" />
          <span>气泡</span>
        </button>

        <button
          onClick={onOpenTimeline}
          className="glass-pill flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:scale-105 active:scale-95"
        >
          <Heart className="h-3.5 w-3.5 text-rose-300" />
          <span>回忆</span>
        </button>

        {showWalkButton && (
          <button
            onClick={onToggleSimWalk}
            className={`glass-pill flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold transition hover:scale-105 active:scale-95 ${
              isSimWalk
                ? 'border-sky-400/80 bg-sky-500/35 text-sky-100'
                : 'text-white'
            }`}
          >
            <Footprints className="h-3.5 w-3.5 text-sky-300" />
            <span>{isSimWalk ? '停止' : '漫步'}</span>
          </button>
        )}

        <button
          onClick={onTriggerDemoBump}
          className="glass-pill flex shrink-0 items-center gap-1 rounded-full border-pink-400/40 bg-gradient-to-r from-pink-500/30 to-amber-500/30 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:scale-105 active:scale-95"
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          <span>碰一碰</span>
        </button>
      </div>

      {/* Friend Avatar Carousel */}
      <div className="pointer-events-auto glass-pill flex max-w-full items-center gap-2.5 overflow-x-auto rounded-full px-3 py-2 no-scrollbar">
        {friends.length === 0 ? (
          <div className="px-3 py-2 text-xs font-semibold text-slate-300">
            等待另一半或好友加入房间…
          </div>
        ) : (
          friends.map((f) => {
            const isSelected = f.id === selectedFriendId;
            const batteryColor =
              f.battery === null
                ? '#64748b'
                : f.battery <= 20
                  ? '#f43f5e'
                  : f.isCharging
                    ? '#22c55e'
                    : '#38bdf8';

            return (
              <button
                key={f.id}
                onClick={() => onSelectFriend(f.id)}
                className={`relative flex shrink-0 flex-col items-center gap-0.5 transition duration-200 ${
                  isSelected
                    ? 'scale-110 -translate-y-0.5'
                    : 'opacity-90 hover:opacity-100 hover:scale-105'
                }`}
              >
                <div
                  className="relative h-11 w-11 rounded-full p-[2.5px] shadow-md"
                  style={{
                    background: `linear-gradient(135deg, ${f.colorFrom}, ${f.colorTo})`,
                    boxShadow: isSelected
                      ? `0 0 0 2.5px rgba(255,255,255,0.9), 0 6px 16px ${f.colorTo}88`
                      : undefined,
                  }}
                >
                  <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-slate-900 text-xl leading-none">
                    {f.avatarUrl ? (
                      <img src={f.avatarUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      f.emoji
                    )}
                  </div>

                  {/* Online dot for real friends or moving dot for demo friends */}
                  {f.isRealFriend ? (
                    <span
                      className={`absolute -left-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-slate-900 ${
                        f.isOnline === false ? 'bg-slate-400' : 'bg-emerald-400'
                      }`}
                      title={f.isOnline === false ? '离线' : '真人在线'}
                    />
                  ) : f.isMoving ? (
                    <span
                      className="absolute -left-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-slate-900 bg-emerald-400"
                      title="正在移动"
                    />
                  ) : null}

                  {/* Unread bubble */}
                  {f.unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-extrabold text-white shadow">
                      {f.unreadCount}
                    </span>
                  )}

                  {/* Battery dot (hidden when unavailable, e.g. iOS Safari) */}
                  {f.battery !== null && (
                    <span
                      className="absolute -bottom-0.5 -right-0.5 rounded-full border border-slate-950 px-1 text-[8px] font-extrabold leading-tight text-white"
                      style={{ backgroundColor: batteryColor }}
                    >
                      {f.battery}
                    </span>
                  )}
                </div>
                <span className="max-w-12 truncate text-[10px] font-semibold text-slate-100">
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
