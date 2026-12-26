import React, { useEffect, useState } from 'react';
import { CheckCircle2, MapPin, Navigation, Plus, Trash2, X } from 'lucide-react';
import type { LatLng, WishlistCategory, WishlistPin } from '../types';
import { getWishlistCategoryMeta, WISHLIST_CATEGORIES } from '../utils/wishlist';
import { formatDistance, distanceMeters, wgs84ToGcj02 } from '../utils/coordTransform';

interface WishlistModalProps {
  open: boolean;
  pins: WishlistPin[];
  myCoord: LatLng;
  initialPin: WishlistPin | null;
  pickedCoord: LatLng | null;
  onClose: () => void;
  onStartPickOnMap: () => void;
  onCreatePin: (payload: {
    title: string;
    category: WishlistCategory;
    note: string;
    coord: LatLng;
  }) => void;
  onToggleStatus: (pin: WishlistPin) => void;
  onDeletePin: (pinId: string) => void;
  onFlyToPin: (pin: WishlistPin) => void;
}

type FilterTab = 'all' | 'want' | 'visited';

export const WishlistModal: React.FC<WishlistModalProps> = ({
  open,
  pins,
  myCoord,
  initialPin,
  pickedCoord,
  onClose,
  onStartPickOnMap,
  onCreatePin,
  onToggleStatus,
  onDeletePin,
  onFlyToPin,
}) => {
  const [filter, setFilter] = useState<FilterTab>('all');
  const [mode, setMode] = useState<'list' | 'create' | 'detail'>('list');
  const [activePin, setActivePin] = useState<WishlistPin | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<WishlistCategory>('food');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    if (initialPin) {
      setActivePin(initialPin);
      setMode('detail');
    } else if (pickedCoord) {
      setMode('create');
    } else {
      setMode('list');
      setActivePin(null);
    }
  }, [open, initialPin, pickedCoord]);

  // Keep detail view synced if status toggles externally or locally
  useEffect(() => {
    if (!activePin) return;
    const latest = pins.find((p) => p.id === activePin.id);
    if (!latest) {
      setActivePin(null);
      setMode('list');
    } else if (latest.status !== activePin.status || latest.visitedAtMs !== activePin.visitedAtMs) {
      setActivePin(latest);
    }
  }, [pins, activePin]);

  if (!open) return null;

  const filtered = pins.filter((p) => (filter === 'all' ? true : p.status === filter));
  const wantCount = pins.filter((p) => p.status === 'want').length;
  const visitedCount = pins.filter((p) => p.status === 'visited').length;

  const targetCoord = pickedCoord ?? myCoord;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    onCreatePin({
      title: clean,
      category,
      note: note.trim(),
      coord: targetCoord,
    });
    setTitle('');
    setNote('');
    setCategory('food');
    setMode('list');
  };

  const openAmap = (pin: WishlistPin) => {
    const gcj = wgs84ToGcj02(pin.coord.lat, pin.coord.lng);
    const url = `https://uri.amap.com/navigation?to=${gcj.lng.toFixed(6)},${gcj.lat.toFixed(6)},${encodeURIComponent(pin.title)}&mode=walk&src=zenpop&coordinate=gaode`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:items-center">
      <div className="zen-pop-in glass-card max-h-[86vh] w-full max-w-md overflow-y-auto rounded-3xl p-5 text-white no-scrollbar">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black">📌 情侣地图心愿清单</h2>
            <p className="text-[11px] text-slate-400">
              想去 {wantCount} · 已一起打卡 {visitedCount}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20"
            aria-label="关闭心愿清单"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* LIST VIEW */}
        {mode === 'list' && (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('create')}
                className="flex items-center justify-center gap-1 rounded-2xl bg-gradient-to-r from-pink-500 to-indigo-500 py-2.5 text-xs font-black text-white shadow active:scale-[0.98]"
              >
                <Plus className="h-4 w-4" />
                <span>添加当前位置</span>
              </button>
              <button
                type="button"
                onClick={onStartPickOnMap}
                className="flex items-center justify-center gap-1 rounded-2xl border border-amber-300/40 bg-amber-500/20 py-2.5 text-xs font-bold text-amber-100 hover:bg-amber-500/30 active:scale-[0.98]"
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>在地图上选点插钉 📌</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-950/60 p-1">
              {(
                [
                  { id: 'all', label: `全部 (${pins.length})` },
                  { id: 'want', label: `想去 (${wantCount})` },
                  { id: 'visited', label: `已打卡 (${visitedCount})` },
                ] as Array<{ id: FilterTab; label: string }>
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilter(t.id)}
                  className={`rounded-xl py-1.5 text-[11px] font-bold transition ${
                    filter === t.id
                      ? 'bg-gradient-to-r from-pink-500 to-indigo-500 text-white shadow'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-2xl bg-white/5 px-4 py-8 text-center text-xs text-slate-400">
                还没有心愿地点，把想一起吃的店或想逛的公园钉在地图上吧 📌
              </div>
            ) : (
              <div className="space-y-2">
                {filtered.map((pin) => {
                  const meta = getWishlistCategoryMeta(pin.category);
                  const dist = distanceMeters(myCoord, pin.coord);
                  return (
                    <div
                      key={pin.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/5 p-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActivePin(pin);
                          setMode('detail');
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl shadow"
                          style={{ background: `${meta.color}33`, border: `1px solid ${meta.color}88` }}
                        >
                          {pin.emoji}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-black text-white">
                              {pin.title}
                            </span>
                            {pin.status === 'visited' && (
                              <span className="shrink-0 rounded-full bg-emerald-500/25 px-1.5 py-0.5 text-[9px] font-bold text-emerald-200">
                                已打卡 ✅
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 truncate text-[10px] text-slate-400">
                            {meta.label} · 距你 {formatDistance(dist)}
                            {pin.note ? ` · ${pin.note}` : ''}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleStatus(pin)}
                        className={`shrink-0 rounded-xl px-2.5 py-1.5 text-[10px] font-bold transition ${
                          pin.status === 'visited'
                            ? 'bg-emerald-500/25 text-emerald-200 hover:bg-emerald-500/35'
                            : 'bg-pink-500/25 text-pink-100 hover:bg-pink-500/40'
                        }`}
                      >
                        {pin.status === 'visited' ? '已打卡' : '打卡'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* CREATE VIEW */}
        {mode === 'create' && (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <div className="rounded-2xl border border-indigo-400/25 bg-indigo-500/10 px-3 py-2 text-[11px] text-indigo-100">
              {pickedCoord
                ? `已选用地图选点（${pickedCoord.lat.toFixed(4)}, ${pickedCoord.lng.toFixed(4)}）`
                : '将插在当前所在位置，或返回点击「在地图上选点插钉」'}
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-300">地点名称</label>
              <input
                type="text"
                maxLength={24}
                required
                placeholder="例如：街角糖水铺 / 滨江日落草坪"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-950/60 px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-bold text-slate-300">分类</label>
              <div className="grid grid-cols-5 gap-1.5">
                {WISHLIST_CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    className={`flex flex-col items-center rounded-xl border py-2 text-center transition ${
                      category === c.id
                        ? 'border-pink-400 bg-pink-500/25 text-white'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    <span className="text-lg leading-none">{c.emoji}</span>
                    <span className="mt-1 text-[10px] font-bold">{c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-300">备注（可选）</label>
              <input
                type="text"
                maxLength={40}
                placeholder="比如：周末晚上去吃招牌双皮奶"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-950/60 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setMode('list')}
                className="rounded-xl bg-white/10 py-2.5 text-xs font-bold text-slate-200 hover:bg-white/20"
              >
                返回列表
              </button>
              <button
                type="submit"
                disabled={!title.trim()}
                className="rounded-xl bg-gradient-to-r from-pink-500 to-indigo-500 py-2.5 text-xs font-black text-white shadow disabled:opacity-40"
              >
                插下心愿钉 📌
              </button>
            </div>
          </form>
        )}

        {/* DETAIL VIEW */}
        {mode === 'detail' && activePin && (() => {
          const meta = getWishlistCategoryMeta(activePin.category);
          const dist = distanceMeters(myCoord, activePin.coord);
          return (
            <div className="mt-4 space-y-3">
              <div className="rounded-2xl border border-white/15 bg-white/5 p-4">
                <div className="flex items-start gap-3">
                  <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl shadow"
                    style={{ background: `${meta.color}33`, border: `1px solid ${meta.color}88` }}
                  >
                    {activePin.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-base font-black text-white">{activePin.title}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          activePin.status === 'visited'
                            ? 'bg-emerald-500/25 text-emerald-200'
                            : 'bg-pink-500/25 text-pink-100'
                        }`}
                      >
                        {activePin.status === 'visited' ? '已一起打卡 ✅' : '想去心愿'}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-300">
                      {meta.label} · 距你 {formatDistance(dist)}
                    </div>
                    {activePin.note && (
                      <div className="mt-2 rounded-xl bg-slate-950/55 px-2.5 py-2 text-xs text-slate-200">
                        {activePin.note}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onToggleStatus(activePin)}
                className={`flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-black text-white shadow ${
                  activePin.status === 'visited'
                    ? 'bg-white/15 hover:bg-white/25'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-500'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {activePin.status === 'visited' ? '改回「想去」' : '标记为「已一起打卡 ✅」'}
                </span>
              </button>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onFlyToPin(activePin);
                    onClose();
                  }}
                  className="flex items-center justify-center gap-1 rounded-xl bg-white/10 py-2 text-[11px] font-bold text-white hover:bg-white/20"
                >
                  <MapPin className="h-3.5 w-3.5 text-pink-300" />
                  <span>定位</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAmap(activePin)}
                  className="flex items-center justify-center gap-1 rounded-xl bg-white/10 py-2 text-[11px] font-bold text-white hover:bg-white/20"
                >
                  <Navigation className="h-3.5 w-3.5 text-sky-300" />
                  <span>导航</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePin(activePin.id)}
                  className="flex items-center justify-center gap-1 rounded-xl bg-rose-500/20 py-2 text-[11px] font-bold text-rose-200 hover:bg-rose-500/35"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>删除</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setMode('list')}
                className="w-full rounded-xl bg-white/5 py-2 text-[11px] font-semibold text-slate-300 hover:bg-white/10"
              >
                返回心愿列表
              </button>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
