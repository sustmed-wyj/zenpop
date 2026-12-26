import React from 'react';
import { Sparkles, X } from 'lucide-react';
import type { BumpEvent, UserState } from '../types';
import { formatDistance } from '../utils/coordTransform';

interface BumpModalProps {
  bump: BumpEvent | null;
  me: UserState;
  onClose: () => void;
  onSendCelebrate: (friendId: string) => void;
}

export const BumpModal: React.FC<BumpModalProps> = ({ bump, me, onClose, onSendCelebrate }) => {
  if (!bump) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/65 p-5 backdrop-blur-sm">
      <div className="zen-bump-burst relative w-full max-w-xs overflow-hidden rounded-3xl border border-pink-400/40 bg-gradient-to-b from-fuchsia-600/90 via-indigo-700/95 to-slate-900 p-6 text-center shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white/90 hover:bg-white/25"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-2 inline-flex items-center gap-1 rounded-full bg-amber-300/20 px-3 py-1 text-xs font-extrabold tracking-widest text-amber-200">
          <Sparkles className="h-3.5 w-3.5" />
          BUMP!
        </div>

        <div className="my-4 flex items-center justify-center gap-3">
          <div
            className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-4 border-white text-3xl shadow-xl"
            style={{
              background: `linear-gradient(135deg, ${me.colorFrom}, ${me.colorTo})`,
            }}
          >
            {me.avatarUrl ? (
              <img src={me.avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              me.emoji
            )}
          </div>
          <span className="text-3xl animate-bounce">💥</span>
          <div
            className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-4 border-white text-3xl shadow-xl"
            style={{
              background: `linear-gradient(135deg, ${bump.friend.colorFrom}, ${bump.friend.colorTo})`,
            }}
          >
            {bump.friend.avatarUrl ? (
              <img src={bump.friend.avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              bump.friend.emoji
            )}
          </div>
        </div>

        <h2 className="text-xl font-black text-white">
          {me.name} 和 {bump.friend.name} 碰一碰啦！
        </h2>
        <p className="mt-1 text-sm text-indigo-100/85">
          距离仅 <span className="font-bold text-amber-300">{formatDistance(bump.distanceMeters)}</span>
          ，一起打个卡吧 🎉
        </p>

        <div className="mt-5 flex flex-col gap-2">
          <button
            onClick={() => {
              onSendCelebrate(bump.friend.id);
              onClose();
            }}
            className="w-full rounded-2xl bg-gradient-to-r from-amber-400 via-pink-500 to-purple-500 py-3 text-sm font-black text-white shadow-lg transition hover:scale-[1.02] active:scale-95"
          >
            发射庆祝彩带 🎉
          </button>
          <button
            onClick={onClose}
            className="w-full rounded-2xl bg-white/10 py-2.5 text-xs font-semibold text-white/80 hover:bg-white/20"
          >
            先回地图
          </button>
        </div>
      </div>
    </div>
  );
};
