import React from 'react';
import { CloudFog, Compass, RotateCcw, X } from 'lucide-react';
import type { FogStats } from '../types';

interface FogStatsSheetProps {
  visible: boolean;
  stats: FogStats;
  autoExplore: boolean;
  onToggleAutoExplore: () => void;
  onResetFog: () => void;
  onClose: () => void;
}

export const FogStatsSheet: React.FC<FogStatsSheetProps> = ({
  visible,
  stats,
  autoExplore,
  onToggleAutoExplore,
  onResetFog,
  onClose,
}) => {
  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed left-3 top-[108px] z-30 w-64">
      <div className="zen-pop-in pointer-events-auto glass-card rounded-3xl p-3.5 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-black text-indigo-200">
            <CloudFog className="h-4 w-4" />
            <span>足迹迷雾 · {stats.cityName}</span>
          </div>
          <button
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-white/5 px-2.5 py-2">
            <div className="text-[10px] text-slate-400">已点亮面积</div>
            <div className="text-base font-black text-white">
              {stats.areaKm2.toFixed(2)}{' '}
              <span className="text-[10px] font-semibold text-slate-400">km²</span>
            </div>
          </div>
          <div className="rounded-2xl bg-white/5 px-2.5 py-2">
            <div className="text-[10px] text-slate-400">城市探索率</div>
            <div className="text-base font-black text-indigo-300">{stats.cityPercent}%</div>
          </div>
        </div>

        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(4, stats.cityPercent * 8))}%` }}
          />
        </div>
        <div className="mt-1 text-[10px] text-slate-400">
          已解锁 {stats.unlockedCells} 个地块 · 移动或点击地图漫步即可擦开迷雾
        </div>

        <div className="mt-2.5 flex gap-1.5">
          <button
            onClick={onToggleAutoExplore}
            className={`flex flex-1 items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-bold transition ${
              autoExplore
                ? 'bg-sky-500 text-white shadow'
                : 'bg-white/10 text-slate-100 hover:bg-white/20'
            }`}
          >
            <Compass className={`h-3.5 w-3.5 ${autoExplore ? 'animate-spin' : ''}`} />
            <span>{autoExplore ? '停止探索' : '自动绕圈'}</span>
          </button>

          <button
            onClick={onResetFog}
            title="重置足迹迷雾"
            className="flex items-center justify-center rounded-xl bg-white/10 px-2.5 py-2 text-slate-300 hover:bg-rose-500/30 hover:text-rose-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
