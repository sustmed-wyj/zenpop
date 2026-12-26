import React from 'react';
import { Pause, Play, X } from 'lucide-react';
import type { TrackPoint } from '../types';
import { formatDistance } from '../utils/coordTransform';
import { formatTimeHm, totalTrackDistanceMeters } from '../utils/couple';

interface TrackPlaybackBarProps {
  points: TrackPoint[];
  index: number;
  playing: boolean;
  onChangeIndex: (idx: number) => void;
  onTogglePlay: () => void;
  onClose: () => void;
}

export const TrackPlaybackBar: React.FC<TrackPlaybackBarProps> = ({
  points,
  index,
  playing,
  onChangeIndex,
  onTogglePlay,
  onClose,
}) => {
  if (points.length < 2) return null;
  const cur = points[Math.min(index, points.length - 1)];
  const totalM = totalTrackDistanceMeters(points);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[134px] z-40 flex justify-center px-3">
      <div className="zen-pop-in pointer-events-auto glass-card w-full max-w-md rounded-3xl px-4 py-3 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-black text-sky-200">
            👣 今日轨迹回放 · {formatTimeHm(cur.timestampMs)}
          </div>
          <div className="flex items-center gap-2 text-[10px] text-slate-300">
            <span>总计 {formatDistance(totalM)}</span>
            <button
              onClick={onClose}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-2.5 flex items-center gap-3">
          <button
            onClick={onTogglePlay}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-sky-500 to-pink-500 text-white shadow"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
          </button>
          <input
            type="range"
            min={0}
            max={points.length - 1}
            value={Math.min(index, points.length - 1)}
            onChange={(e) => onChangeIndex(Number(e.target.value))}
            className="flex-1 accent-pink-500"
          />
          <span className="w-12 text-right text-[10px] font-bold text-slate-200">
            {Math.min(index, points.length - 1) + 1}/{points.length}
          </span>
        </div>
      </div>
    </div>
  );
};
