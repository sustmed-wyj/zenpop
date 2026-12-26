import type { MoodStickerId } from '../types';

export interface MoodStickerMeta {
  id: Exclude<MoodStickerId, null>;
  emoji: string;
  label: string;
  badgeBg: string;
  description: string;
}

export const MOOD_STICKERS: MoodStickerMeta[] = [
  {
    id: 'sleep',
    emoji: '💤',
    label: '睡觉中',
    badgeBg: 'linear-gradient(135deg, #312e81, #4f46e5)',
    description: '晚安模式 · 移动自动唤醒',
  },
  {
    id: 'music',
    emoji: '🎧',
    label: '听歌中',
    badgeBg: 'linear-gradient(135deg, #7c3aed, #ec4899)',
    description: '沉浸旋律中',
  },
  {
    id: 'game',
    emoji: '🎮',
    label: '开黑中',
    badgeBg: 'linear-gradient(135deg, #0ea5e9, #6366f1)',
    description: '激战中勿扰',
  },
  {
    id: 'tea',
    emoji: '🧋',
    label: '喝奶茶',
    badgeBg: 'linear-gradient(135deg, #f59e0b, #ea580c)',
    description: '续命快乐水',
  },
  {
    id: 'bath',
    emoji: '🛁',
    label: '洗澡中',
    badgeBg: 'linear-gradient(135deg, #06b6d4, #3b82f6)',
    description: '一会儿回你',
  },
  {
    id: 'busy',
    emoji: '💼',
    label: '忙着呢',
    badgeBg: 'linear-gradient(135deg, #475569, #334155)',
    description: '工作 / 办事中',
  },
  {
    id: 'study',
    emoji: '📚',
    label: '学习中',
    badgeBg: 'linear-gradient(135deg, #10b981, #059669)',
    description: '专注充电中',
  },
  {
    id: 'eat',
    emoji: '🍜',
    label: '干饭中',
    badgeBg: 'linear-gradient(135deg, #f43f5e, #fb923c)',
    description: '好好吃饭',
  },
];

export function getMoodMeta(id: MoodStickerId | undefined): MoodStickerMeta | null {
  if (!id) return null;
  return MOOD_STICKERS.find((m) => m.id === id) ?? null;
}
