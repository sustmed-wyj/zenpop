import type { UnlockedAchievement } from '../types';

export interface SecretAchievementDef {
  id: string;
  emoji: string;
  title: string;
  description: string;
}

/**
 * All 10 ZenPop secret achievements are 100% hidden (`🔒 ？？？`) until unlocked.
 * Never expose title or description for locked entries in the UI.
 */
export const SECRET_ACHIEVEMENTS: SecretAchievementDef[] = [
  {
    id: 'first_bump',
    emoji: '✨',
    title: '心电感应',
    description: '完成了第一次碰一碰',
  },
  {
    id: 'night_owl',
    emoji: '🦉',
    title: '熬夜小猫',
    description: '在凌晨 00:00–05:00 悄悄上线互动',
  },
  {
    id: 'emoji_storm',
    emoji: '💥',
    title: '表情包轰炸',
    description: '单次连续轰炸表情达到 10 连击',
  },
  {
    id: 'first_photo',
    emoji: '📷',
    title: '专属胶片',
    description: '在地图上贴下了第一张随手拍照片',
  },
  {
    id: 'goodnight',
    emoji: '🌙',
    title: '晚安守护者',
    description: '开启了晚安睡觉贴纸模式',
  },
  {
    id: 'explorer',
    emoji: '🗺️',
    title: '迷雾探险家',
    description: '累计点亮至少 10 个地图迷雾格',
  },
  {
    id: 'anniversary_set',
    emoji: '💕',
    title: '专属纪念',
    description: '记下了属于你们的重要纪念日',
  },
  {
    id: 'shake_miss',
    emoji: '💌',
    title: '隔空拥抱',
    description: '用摇一摇发出了隔空想你信号',
  },
  {
    id: 'midpoint_date',
    emoji: '💑',
    title: '双向奔赴',
    description: '为两个人找到了约会中点',
  },
  {
    id: 'home_sweet_home',
    emoji: '🏠',
    title: '家的灯火',
    description: '标记了属于你们的常去地点',
  },
];

export function getAchievementDef(id: string): SecretAchievementDef | null {
  return SECRET_ACHIEVEMENTS.find((a) => a.id === id) ?? null;
}

/**
 * Pure helper to unlock a secret achievement if it exists and is not yet unlocked.
 */
export function unlockAchievementIfNew(
  unlocked: UnlockedAchievement[],
  id: string,
  nowMs: number = Date.now(),
): { next: UnlockedAchievement[]; newlyUnlocked: SecretAchievementDef | null } {
  const def = getAchievementDef(id);
  if (!def) return { next: unlocked, newlyUnlocked: null };
  if (unlocked.some((item) => item.id === id)) {
    return { next: unlocked, newlyUnlocked: null };
  }
  return {
    next: [...unlocked, { id, unlockedAtMs: nowMs }],
    newlyUnlocked: def,
  };
}
