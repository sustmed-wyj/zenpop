import { useState } from 'react';
import type { MidpointTarget } from '../types';
import { formatDistance, formatEta } from '../utils/coordTransform';
import { openAmapAroundSearch } from '../utils/amapLinks';

interface MidpointCardProps {
  target: MidpointTarget | null;
  onClose: () => void;
}

const DATE_KEYWORDS = [
  { label: '美食', emoji: '🍜' },
  { label: '咖啡奶茶', emoji: '🥤' },
  { label: '电影', emoji: '🎬' },
  { label: '公园', emoji: '🌿' },
];

export function MidpointCard({ target, onClose }: MidpointCardProps) {
  const [selectedKeyword, setSelectedKeyword] = useState('美食');

  if (!target) return null;

  return (
    <div className="pointer-events-none fixed bottom-[136px] left-0 right-0 z-30 flex justify-center px-3">
      <div className="pointer-events-auto glass-card zen-pop-in w-full max-w-sm rounded-2xl border border-pink-400/30 p-3.5 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-indigo-500 text-base shadow">
              💑
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold">
                与「{target.friendName}」的约会中点
              </div>
              <div className="text-[11px] text-slate-300">
                地理中心已标出 · 两个人一起出发
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs text-slate-200 hover:bg-white/20"
            aria-label="关闭约会中点"
          >
            ✕
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
          <div className="rounded-xl bg-white/5 px-2.5 py-2 border border-white/10">
            <div className="text-slate-400">我到中点 · {formatDistance(target.myDistM)}</div>
            <div className="mt-0.5 font-bold text-indigo-200">{formatEta(target.myDistM)}</div>
          </div>
          <div className="rounded-xl bg-white/5 px-2.5 py-2 border border-white/10">
            <div className="text-slate-400 truncate">
              {target.friendName} · {formatDistance(target.friendDistM)}
            </div>
            <div className="mt-0.5 font-bold text-pink-200">{formatEta(target.friendDistM)}</div>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-4 gap-1.5">
          {DATE_KEYWORDS.map((kw) => {
            const active = selectedKeyword === kw.label;
            return (
              <button
                key={kw.label}
                type="button"
                onClick={() => setSelectedKeyword(kw.label)}
                className={`rounded-xl border py-1 text-[10px] font-bold transition ${
                  active
                    ? 'border-pink-400 bg-pink-500/30 text-white'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/15'
                }`}
              >
                {kw.emoji} {kw.label}
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 flex gap-2">
          <button
            type="button"
            onClick={() => openAmapAroundSearch(target.coord, selectedKeyword)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 px-3 py-2 text-xs font-bold text-white shadow-lg active:scale-95 transition-transform"
          >
            <span>高德一键搜「{selectedKeyword}」</span>
          </button>
        </div>
      </div>
    </div>
  );
}
