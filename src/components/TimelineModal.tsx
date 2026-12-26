import React, { useState } from 'react';
import { CalendarHeart, Camera, Footprints, Heart, MapPin, Play, X } from 'lucide-react';
import type {
  BumpMemory,
  CoupleSettings,
  PhotoMoment,
  TrackPoint,
} from '../types';
import { formatDistance } from '../utils/coordTransform';
import {
  computeDaysTogether,
  formatMonthDayTime,
  totalTrackDistanceMeters,
} from '../utils/couple';

interface TimelineModalProps {
  open: boolean;
  coupleSettings: CoupleSettings;
  bumpMemories: BumpMemory[];
  todayTrack: TrackPoint[];
  photoMoments: PhotoMoment[];
  onClose: () => void;
  onSaveAnniversary: (date: string | null) => void;
  onStartPlayback: () => void;
  onOpenPhoto: (moment: PhotoMoment) => void;
  onOpenPhotoComposer: () => void;
}

type TabId = 'memories' | 'track' | 'photos';

export const TimelineModal: React.FC<TimelineModalProps> = ({
  open,
  coupleSettings,
  bumpMemories,
  todayTrack,
  photoMoments,
  onClose,
  onSaveAnniversary,
  onStartPlayback,
  onOpenPhoto,
  onOpenPhotoComposer,
}) => {
  const [tab, setTab] = useState<TabId>('memories');

  if (!open) return null;

  const daysTogether = computeDaysTogether(coupleSettings.anniversaryDate);
  const trackDistM = totalTrackDistanceMeters(todayTrack);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:items-center">
      <div className="zen-pop-in glass-card max-h-[88vh] w-full max-w-md overflow-y-auto rounded-3xl p-5 text-white no-scrollbar">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-black">💕 恋爱回忆 · 轨迹 · 照片墙</h2>
            <p className="text-[11px] text-slate-400">记录你们每一次见面、足迹与随手拍</p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="mt-4 grid grid-cols-3 gap-1 rounded-2xl bg-slate-950/60 p-1">
          {(
            [
              { id: 'memories', label: '💕 回忆录' },
              { id: 'track', label: '👣 今日轨迹' },
              { id: 'photos', label: `📷 照片墙 (${photoMoments.length})` },
            ] as Array<{ id: TabId; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-xl py-2 text-[11px] font-bold transition ${
                tab === t.id
                  ? 'bg-gradient-to-r from-pink-500 to-indigo-500 text-white shadow'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Anniversary & Bump Memories */}
        {tab === 'memories' && (
          <div className="mt-4 space-y-3">
            <div className="rounded-3xl border border-pink-400/35 bg-gradient-to-br from-pink-500/25 via-purple-500/20 to-indigo-500/25 p-4 text-center">
              <div className="inline-flex items-center gap-1 text-xs font-bold text-pink-200">
                <CalendarHeart className="h-4 w-4" />
                <span>恋爱纪念日</span>
              </div>
              {daysTogether !== null ? (
                <div className="mt-2">
                  <span className="text-xs text-slate-200">我们已经在一起</span>
                  <div className="my-1 text-4xl font-black tracking-tight text-white">
                    {daysTogether}{' '}
                    <span className="text-base font-bold text-pink-200">天</span>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-300">选一个日期，首页就会一直显示你们的恋爱天数 💕</p>
              )}
              <div className="mt-3 flex items-center justify-center gap-2">
                <input
                  type="date"
                  value={coupleSettings.anniversaryDate ?? ''}
                  onChange={(e) => onSaveAnniversary(e.target.value || null)}
                  className="rounded-xl border border-white/20 bg-slate-950/60 px-3 py-1.5 text-xs font-semibold text-white focus:border-pink-400 focus:outline-none"
                />
                {coupleSettings.anniversaryDate && (
                  <button
                    onClick={() => onSaveAnniversary(null)}
                    className="rounded-xl bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:bg-white/20"
                  >
                    清除
                  </button>
                )}
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-bold text-slate-200">
                碰一碰回忆录（{bumpMemories.length} 次）
              </div>
              {bumpMemories.length === 0 ? (
                <div className="rounded-2xl bg-white/5 px-4 py-6 text-center text-xs text-slate-400">
                  点底部「碰一碰」或两人走到 75 米内，就会自动记录下见面的时间与地点 ✨
                </div>
              ) : (
                <div className="space-y-2">
                  {bumpMemories.slice(0, 20).map((bm) => (
                    <div
                      key={bm.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-white/5 px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-pink-500/25 text-lg">
                          {bm.friendAvatarUrl ? (
                            <img src={bm.friendAvatarUrl} alt="" className="h-full w-full object-cover" />
                          ) : (
                            bm.friendEmoji
                          )}
                        </span>
                        <div>
                          <div className="text-xs font-bold text-white">
                            和 {bm.friendName} 碰一碰啦 🎉
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {formatMonthDayTime(bm.timestampMs)}
                            {bm.placeName ? ` · ${bm.placeName}` : ''}
                          </div>
                        </div>
                      </div>
                      <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                        {formatDistance(bm.distanceMeters)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Today's Track Playback */}
        {tab === 'track' && (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-white/5 p-3">
                <div className="flex items-center gap-1 text-[10px] text-slate-400">
                  <Footprints className="h-3.5 w-3.5 text-sky-300" />
                  <span>今日记录里程</span>
                </div>
                <div className="mt-1 text-xl font-black text-white">
                  {formatDistance(trackDistM)}
                </div>
              </div>
              <div className="rounded-2xl bg-white/5 p-3">
                <div className="flex items-center gap-1 text-[10px] text-slate-400">
                  <MapPin className="h-3.5 w-3.5 text-pink-300" />
                  <span>轨迹节点数</span>
                </div>
                <div className="mt-1 text-xl font-black text-white">{todayTrack.length}</div>
              </div>
            </div>

            <div className="rounded-2xl bg-white/5 p-3 text-xs leading-relaxed text-slate-300">
              开启真实 GPS 或使用「模拟漫步」移动时，ZenPop 会自动记录你今天的路线。点击下方按钮可在地图上动态回放！
            </div>

            <button
              onClick={() => {
                onClose();
                onStartPlayback();
              }}
              disabled={todayTrack.length < 2}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-sky-500 via-indigo-500 to-pink-500 py-3 text-xs font-black text-white shadow-lg disabled:opacity-40"
            >
              <Play className="h-4 w-4" />
              <span>
                {todayTrack.length < 2
                  ? '再走动一下即可开启轨迹回放'
                  : '在地图上回放今日轨迹'}
              </span>
            </button>
          </div>
        )}

        {/* Tab 3: Photo Wall */}
        {tab === 'photos' && (
          <div className="mt-4 space-y-3">
            <button
              onClick={() => {
                onClose();
                onOpenPhotoComposer();
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-pink-500 to-purple-500 py-2.5 text-xs font-black text-white shadow"
            >
              <Camera className="h-4 w-4" />
              <span>随手 po 一张新照片到地图</span>
            </button>

            {photoMoments.length === 0 ? (
              <div className="rounded-2xl bg-white/5 px-4 py-8 text-center text-xs text-slate-400">
                还没有照片打卡，拍一张天空、美食或自拍钉在地图上吧 ✨
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {photoMoments.map((pm) => (
                  <button
                    key={pm.id}
                    onClick={() => {
                      onClose();
                      onOpenPhoto(pm);
                    }}
                    className="group overflow-hidden rounded-2xl border border-white/15 bg-slate-950/60 text-left transition hover:scale-[1.02]"
                  >
                    <div className="relative h-28 w-full overflow-hidden">
                      <img src={pm.imageUrl} alt={pm.caption} className="h-full w-full object-cover" />
                      <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full bg-slate-950/70 px-1.5 py-0.5 text-[9px] font-bold text-pink-200">
                        <Heart className="h-2.5 w-2.5 fill-pink-400 text-pink-400" />
                        {pm.likes}
                      </span>
                    </div>
                    <div className="p-2">
                      <div className="truncate text-[11px] font-bold text-white">
                        {pm.caption || '此刻瞬间'}
                      </div>
                      <div className="mt-0.5 truncate text-[9px] text-slate-400">
                        {pm.authorName} · {formatMonthDayTime(pm.createdAtMs)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
