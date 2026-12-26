import React, { useState } from 'react';
import { CalendarHeart, Camera, Footprints, Heart, MapPin, Play, Plus, Trash2, X } from 'lucide-react';
import type {
  BumpMemory,
  CountdownEvent,
  CoupleSettings,
  DailyInteractionStats,
  HangoutSession,
  PhotoMoment,
  TrackPoint,
  UnlockedAchievement,
  VisitedCityRecord,
} from '../types';
import { formatDistance } from '../utils/coordTransform';
import {
  computeDaysTogether,
  formatMonthDayTime,
  totalTrackDistanceMeters,
} from '../utils/couple';
import { SECRET_ACHIEVEMENTS } from '../utils/achievements';
import { CHINA_CITIES } from '../utils/cities';
import { computeCountdownDays } from '../utils/roomState';
import { WeeklyRecapPanel } from './WeeklyRecapPanel';

interface TimelineModalProps {
  open: boolean;
  meName: string;
  partnerName: string;
  coupleSettings: CoupleSettings;
  countdowns: CountdownEvent[];
  bumpMemories: BumpMemory[];
  hangoutHistory: HangoutSession[];
  todayTrack: TrackPoint[];
  photoMoments: PhotoMoment[];
  visitedCities: VisitedCityRecord[];
  dailyStats: DailyInteractionStats;
  wishlistVisitedCount: number;
  unlockedAchievements: UnlockedAchievement[];
  onClose: () => void;
  onSaveAnniversary: (date: string | null) => void;
  onAddCountdown: (ev: Omit<CountdownEvent, 'id'>) => void;
  onDeleteCountdown: (id: string) => void;
  onStartPlayback: () => void;
  onOpenPhoto: (moment: PhotoMoment) => void;
  onOpenPhotoComposer: () => void;
  onToast: (msg: string) => void;
}

type TabId = 'memories' | 'track' | 'photos' | 'cities' | 'recap' | 'eggs';

const COUNTDOWN_EMOJIS = ['🎂', '✈️', '💕', '🎬', '🎉'];

export const TimelineModal: React.FC<TimelineModalProps> = ({
  open,
  meName,
  partnerName,
  coupleSettings,
  countdowns,
  bumpMemories,
  hangoutHistory,
  todayTrack,
  photoMoments,
  visitedCities,
  dailyStats,
  wishlistVisitedCount,
  unlockedAchievements,
  onClose,
  onSaveAnniversary,
  onAddCountdown,
  onDeleteCountdown,
  onStartPlayback,
  onOpenPhoto,
  onOpenPhotoComposer,
  onToast,
}) => {
  const [tab, setTab] = useState<TabId>('memories');
  const [cdTitle, setCdTitle] = useState('');
  const [cdDate, setCdDate] = useState('');
  const [cdEmoji, setCdEmoji] = useState('🎂');
  const [cdAnnual, setCdAnnual] = useState(false);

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

        {/* Scrollable 6-Tab Row */}
        <div className="mt-4 flex gap-1 overflow-x-auto rounded-2xl bg-slate-950/60 p-1 no-scrollbar">
          {(
            [
              { id: 'memories', label: '💕 回忆' },
              { id: 'track', label: '👣 轨迹' },
              { id: 'photos', label: '📷 照片' },
              { id: 'cities', label: '🗺️ 城市' },
              { id: 'recap', label: '🖼️ 周报' },
              { id: 'eggs', label: '🏆 彩蛋' },
            ] as Array<{ id: TabId; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded-xl px-2.5 py-2 text-[11px] font-bold transition ${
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

            {/* Multiple Countdown Events */}
            <div className="rounded-2xl border border-amber-300/25 bg-amber-500/10 p-3">
              <div className="mb-2 text-xs font-black text-amber-100">
                🎂 重要倒数日（双端云端同步）
              </div>
              {countdowns.length > 0 && (
                <div className="mb-2.5 space-y-1.5">
                  {countdowns.map((ev) => {
                    const left = computeCountdownDays(ev);
                    return (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/55 px-2.5 py-2"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="text-lg">{ev.emoji}</span>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-white">
                              {ev.title}
                              {ev.annual ? ' · 每年' : ''}
                            </div>
                            <div className="text-[10px] text-slate-400">{ev.date}</div>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-black text-amber-200">
                            {left === null ? '已过期' : left === 0 ? '就是今天 🎉' : `还有 ${left} 天`}
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteCountdown(ev.id)}
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200"
                            title="删除倒数日"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center gap-1">
                  {COUNTDOWN_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setCdEmoji(em)}
                      className={`h-7 w-7 rounded-lg text-sm transition ${
                        cdEmoji === em ? 'bg-amber-500/40 ring-1 ring-amber-300' : 'bg-white/10 hover:bg-white/20'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                  <label className="ml-auto flex items-center gap-1 text-[10px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={cdAnnual}
                      onChange={(e) => setCdAnnual(e.target.checked)}
                      className="rounded accent-pink-500"
                    />
                    每年重复
                  </label>
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    maxLength={14}
                    placeholder="如：下次见面 / 生日"
                    value={cdTitle}
                    onChange={(e) => setCdTitle(e.target.value)}
                    className="min-w-0 flex-1 rounded-xl border border-white/15 bg-slate-950/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500 focus:border-amber-300 focus:outline-none"
                  />
                  <input
                    type="date"
                    value={cdDate}
                    onChange={(e) => setCdDate(e.target.value)}
                    className="rounded-xl border border-white/15 bg-slate-950/60 px-2 py-1.5 text-[11px] text-white focus:border-amber-300 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!cdTitle.trim() || !cdDate}
                    onClick={() => {
                      onAddCountdown({
                        title: cdTitle.trim(),
                        date: cdDate,
                        emoji: cdEmoji,
                        annual: cdAnnual,
                      });
                      setCdTitle('');
                      setCdDate('');
                      setCdAnnual(false);
                    }}
                    className="flex shrink-0 items-center justify-center rounded-xl bg-amber-500 px-2.5 py-1.5 text-[11px] font-black text-slate-950 disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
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

        {/* Tab 4: Visited Cities Atlas */}
        {tab === 'cities' && (
          <div className="mt-4 space-y-3">
            {(() => {
              const visitedMap = new Map(visitedCities.map((c) => [c.cityId, c]));
              const litCount = visitedCities.length;
              const sharedCount = visitedCities.filter(
                (c) => c.visitedByMe && c.visitedByPartner,
              ).length;
              const pct = Math.round((litCount / CHINA_CITIES.length) * 100);
              return (
                <>
                  <div className="rounded-2xl border border-indigo-400/30 bg-gradient-to-r from-indigo-500/20 via-purple-500/15 to-pink-500/20 p-3">
                    <div className="flex items-center justify-between text-xs font-black text-indigo-100">
                      <span>🗺️ 跨城点亮图鉴</span>
                      <span>
                        已点亮 {litCount} / {CHINA_CITIES.length} 个城市
                      </span>
                    </div>
                    <div className="mt-1 text-[10px] text-pink-200">
                      💕 共同去过 {sharedCount} 座城市
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-950/60">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 transition-all duration-500"
                        style={{ width: `${Math.max(pct, litCount > 0 ? 4 : 0)}%` }}
                      />
                    </div>
                  </div>

                  {visitedCities.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      {visitedCities.map((vc) => {
                        const shared = vc.visitedByMe && vc.visitedByPartner;
                        return (
                          <div
                            key={vc.cityId}
                            className={`rounded-2xl border p-2.5 ${
                              shared
                                ? 'border-pink-400/60 bg-gradient-to-br from-pink-500/25 to-indigo-500/25'
                                : 'border-indigo-400/35 bg-white/8'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-black text-white">
                                {vc.emoji} {vc.cityName}
                              </span>
                              {shared && (
                                <span className="rounded-full bg-pink-500/40 px-1.5 py-0.5 text-[9px] font-bold text-pink-100">
                                  💕 共同
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 text-[10px] text-slate-300">
                              {vc.province} ·{' '}
                              {shared ? '💕 共同去过' : vc.visitedByMe ? '我去过' : 'TA 去过'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {CHINA_CITIES.filter((c) => !visitedMap.has(c.id)).map((c) => (
                      <span
                        key={c.id}
                        className="rounded-full border border-white/10 bg-slate-950/45 px-2.5 py-1 text-[10px] font-semibold text-slate-500"
                      >
                        {c.name}
                      </span>
                    ))}
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* Tab 5: Weekly Recap Poster */}
        {tab === 'recap' && (
          <WeeklyRecapPanel
            meName={meName}
            partnerName={partnerName}
            daysTogether={daysTogether}
            trackDistanceMeters={trackDistM}
            bumpsCount={bumpMemories.length}
            hangoutsCount={hangoutHistory.length}
            dailyStats={dailyStats}
            citiesCount={visitedCities.length}
            sharedCitiesCount={
              visitedCities.filter((c) => c.visitedByMe && c.visitedByPartner).length
            }
            photosCount={photoMoments.length}
            wishlistVisitedCount={wishlistVisitedCount}
            onToast={onToast}
          />
        )}

        {/* Tab 6: 100% Hidden Secret Achievements */}
        {tab === 'eggs' && (
          <div className="mt-4 space-y-3">
            {(() => {
              const unlockedMap = new Map(
                unlockedAchievements.map((u) => [u.id, u.unlockedAtMs]),
              );
              const count = SECRET_ACHIEVEMENTS.filter((a) => unlockedMap.has(a.id)).length;
              const pct = Math.round((count / SECRET_ACHIEVEMENTS.length) * 100);
              return (
                <>
                  <div className="rounded-2xl border border-amber-300/30 bg-gradient-to-r from-amber-500/20 via-rose-500/15 to-fuchsia-500/20 p-3">
                    <div className="flex items-center justify-between text-xs font-black text-amber-100">
                      <span>🏆 隐藏彩蛋收集</span>
                      <span>
                        已发现 {count} / {SECRET_ACHIEVEMENTS.length} 个隐藏彩蛋
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-950/60">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 via-pink-400 to-fuchsia-400 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {SECRET_ACHIEVEMENTS.map((ach) => {
                      const unlockedAt = unlockedMap.get(ach.id);
                      if (unlockedAt === undefined) {
                        // Strictly locked: ZERO hints, titles, or spoilers
                        return (
                          <div
                            key={ach.id}
                            className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-slate-950/55 px-2 py-4 text-center"
                          >
                            <div className="text-sm font-black text-slate-400">🔒 ？？？</div>
                            <div className="mt-1 text-[10px] text-slate-500">
                              隐藏彩蛋 · 等待触发
                            </div>
                          </div>
                        );
                      }
                      return (
                        <div
                          key={ach.id}
                          className="rounded-2xl border border-amber-300/45 bg-gradient-to-br from-amber-500/20 via-rose-500/20 to-indigo-500/20 p-3"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="text-xl">{ach.emoji}</span>
                            <span className="truncate text-xs font-black text-amber-100">
                              {ach.title}
                            </span>
                          </div>
                          <div className="mt-1 text-[10px] leading-snug text-white/90">
                            {ach.description}
                          </div>
                          <div className="mt-1.5 text-[9px] text-amber-200/80">
                            {formatMonthDayTime(unlockedAt)} 解锁
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
};
