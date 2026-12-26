import type { MidpointTarget } from '../types';
import { formatDistance, formatEta, wgs84ToGcj02 } from '../utils/coordTransform';

interface MidpointCardProps {
  target: MidpointTarget | null;
  onClose: () => void;
}

export function MidpointCard({ target, onClose }: MidpointCardProps) {
  if (!target) return null;

  const gcj = wgs84ToGcj02(target.coord.lat, target.coord.lng);
  const amapSearchUrl = `https://uri.amap.com/search?keyword=${encodeURIComponent(
    '美食|咖啡|奶茶',
  )}&center=${gcj.lng.toFixed(6)},${gcj.lat.toFixed(6)}&callnative=1`;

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

        <div className="mt-3 flex gap-2">
          <a
            href={amapSearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 px-3 py-2 text-xs font-bold text-white shadow-lg active:scale-95 transition-transform"
          >
            <span>高德搜附近吃喝玩乐</span>
          </a>
        </div>
      </div>
    </div>
  );
}
