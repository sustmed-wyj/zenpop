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
    <div className="pointer-events-none fixed left-0 right-0 top-[106px] z-50 flex justify-center px-4">
      <button
        type="button"
        onClick={onDismiss}
        className="pointer-events-auto zen-pop-in flex max-w-sm items-center gap-3 rounded-2xl border border-[#e3cfa6]/45 bg-[#141821]/92 px-4 py-2.5 text-left text-[#f4f1ea] shadow-[0_14px_38px_rgba(15,23,42,0.42)] backdrop-blur-xl transition-transform active:scale-95"
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e3cfa6]/30 bg-[#e3cfa6]/12 text-xl">
          {achievement.emoji}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.06em] text-[#e3cfa6]">
            <span>发现隐藏彩蛋</span>
          </div>
          <div className="truncate text-sm font-bold text-[#f7f4ee]">
            「{achievement.title}」
          </div>
          <div className="truncate text-[11px] text-[#aeb7c4]">
            {achievement.description}
          </div>
        </div>
      </button>
    </div>
  );
}
