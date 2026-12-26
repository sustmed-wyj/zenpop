import { useEffect, useRef } from 'react';
import type { SecretAchievementDef } from '../utils/achievements';

interface AchievementBannerProps {
  achievement: SecretAchievementDef | null;
  onDismiss: () => void;
}

export function AchievementBanner({ achievement, onDismiss }: AchievementBannerProps) {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (!achievement) return;
    const timer = window.setTimeout(() => onDismissRef.current(), 4200);
    return () => window.clearTimeout(timer);
  }, [achievement]);

  if (!achievement) return null;

  return (
    <div className="pointer-events-none fixed left-0 right-0 top-[112px] z-50 flex justify-center px-4">
      <button
        type="button"
        onClick={onDismiss}
        className="pointer-events-auto zen-pop-in flex max-w-sm items-center gap-3 rounded-2xl border border-amber-200/70 bg-gradient-to-r from-amber-500/95 via-rose-500/95 to-fuchsia-600/95 px-4 py-3 text-left text-white shadow-[0_14px_40px_rgba(244,63,94,0.45)] backdrop-blur-md active:scale-95 transition-transform"
      >
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20 text-2xl shadow-inner">
          {achievement.emoji}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-amber-100">
            <span>🏆 发现隐藏彩蛋！</span>
          </div>
          <div className="truncate text-sm font-black text-white">
            「{achievement.title}」
          </div>
          <div className="truncate text-[11px] text-white/90">
            {achievement.description}
          </div>
        </div>
      </button>
    </div>
  );
}
