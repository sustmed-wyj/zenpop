import React from 'react';
import { CheckCircle2, MapPin, Navigation, Plus, X } from 'lucide-react';
import type { MapLandmark } from '../utils/landmarks';
import { renderLandmarkSvg } from '../utils/landmarks';
import { formatDistance } from '../utils/coordTransform';
import { openAmapNavigation } from '../utils/amapLinks';

interface LandmarkModalProps {
  landmark: MapLandmark | null;
  distanceMeters: number;
  isVisited: boolean;
  onClose: () => void;
  onAddToWishlist: (landmark: MapLandmark) => void;
}

export const LandmarkModal: React.FC<LandmarkModalProps> = ({
  landmark,
  distanceMeters,
  isVisited,
  onClose,
  onAddToWishlist,
}) => {
  if (!landmark) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="zen-pop-in glass-card relative w-full max-w-sm rounded-3xl border border-white/20 p-5 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20"
          aria-label="关闭地标卡片"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-4">
          <div
            className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-white/20 p-2 shadow-xl"
            style={{
              background: `radial-gradient(circle at 30% 25%, ${landmark.accent}66, rgba(15,23,42,0.92))`,
            }}
            dangerouslySetInnerHTML={{ __html: renderLandmarkSvg(landmark.artId) }}
          />
          <div className="min-w-0 flex-1 pr-6">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-slate-100">
                {landmark.kind === 'university' ? '🎓 高校地标' : '🗼 城市地标'} · {landmark.city}
              </span>
              {isVisited && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/25 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                  <CheckCircle2 className="h-3 w-3" />
                  已实地打卡
                </span>
              )}
            </div>
            <h3 className="mt-1.5 truncate text-lg font-black text-white">{landmark.name}</h3>
            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-300">
              <MapPin className="h-3 w-3 text-pink-300" />
              <span>距你 {formatDistance(distanceMeters)}</span>
            </div>
          </div>
        </div>

        <p className="mt-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs leading-relaxed text-slate-200">
          {landmark.tagline}
        </p>

        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              onAddToWishlist(landmark);
              onClose();
            }}
            className="flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-pink-500 to-indigo-500 py-2.5 text-xs font-black text-white shadow active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            <span>加入心愿清单</span>
          </button>
          <button
            type="button"
            onClick={() => openAmapNavigation(landmark.coord, landmark.name)}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/20 bg-white/10 py-2.5 text-xs font-bold text-white hover:bg-white/20 active:scale-[0.98]"
          >
            <Navigation className="h-3.5 w-3.5 text-sky-300" />
            <span>高德直达导航</span>
          </button>
        </div>
      </div>
    </div>
  );
};
