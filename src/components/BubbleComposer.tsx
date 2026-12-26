import React, { useState } from 'react';
import { MessageCircleHeart, Send, Trash2, X } from 'lucide-react';
import type { MoodStickerId, NowPlayingInfo } from '../types';
import { MOOD_STICKERS } from '../utils/moods';

interface BubbleComposerProps {
  open: boolean;
  currentBubble: string;
  currentMoodSticker: MoodStickerId;
  nowPlaying: NowPlayingInfo | null;
  onClose: () => void;
  onPublish: (text: string, durationMinutes: number) => void;
  onClear: () => void;
  onSelectMoodSticker: (id: MoodStickerId) => void;
  onSaveNowPlaying: (next: NowPlayingInfo | null) => void;
}

const PRESETS = [
  '想你了 💕',
  '刚到家 🏠',
  '在路上 🚗',
  '干饭中 🍜',
  '快下班了 ✨',
  '出来玩吗 🎉',
];

export const BubbleComposer: React.FC<BubbleComposerProps> = ({
  open,
  currentBubble,
  currentMoodSticker,
  nowPlaying,
  onClose,
  onPublish,
  onClear,
  onSelectMoodSticker,
  onSaveNowPlaying,
}) => {
  const [text, setText] = useState(currentBubble);
  const [durationMin, setDurationMin] = useState<number>(30);
  const [songTitle, setSongTitle] = useState(nowPlaying?.title ?? '');
  const [songUrl, setSongUrl] = useState(nowPlaying?.url ?? '');

  React.useEffect(() => {
    if (open) {
      setText(currentBubble);
      setSongTitle(nowPlaying?.title ?? '');
      setSongUrl(nowPlaying?.url ?? '');
    }
  }, [open, currentBubble, nowPlaying]);

  if (!open) return null;

  const submit = (val: string) => {
    const clean = val.trim().slice(0, 24);
    if (!clean) return;
    onPublish(clean, durationMin);
    onClose();
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[134px] z-40 flex justify-center px-3">
      <div className="zen-pop-in pointer-events-auto glass-card w-full max-w-sm rounded-3xl p-4 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-sm font-black text-pink-200">
            <MessageCircleHeart className="h-4 w-4 text-pink-400" />
            <span>发个地图状态气泡</span>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* 4x2 Mood Sticker Grid (incl. Sleep Mode) */}
        <div className="mt-2.5">
          <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold text-slate-300">
            <span>此刻状态贴纸（含 🌙 晚安睡觉）</span>
            {currentMoodSticker && (
              <button
                type="button"
                onClick={() => onSelectMoodSticker(null)}
                className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-200 hover:bg-white/20"
              >
                清除贴纸
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {MOOD_STICKERS.map((m) => {
              const active = currentMoodSticker === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMoodSticker(active ? null : m.id)}
                  className={`flex flex-col items-center justify-center rounded-xl border py-1.5 text-center transition active:scale-95 ${
                    active
                      ? 'border-amber-300 bg-gradient-to-br from-indigo-500/40 to-pink-500/40 text-white shadow'
                      : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  <span className="text-base leading-none">{m.emoji}</span>
                  <span className="mt-1 text-[10px] font-bold leading-none">{m.label}</span>
                </button>
              );
            })}
          </div>

          {currentMoodSticker === 'music' && (
            <div className="mt-2.5 space-y-1.5 rounded-2xl border border-fuchsia-400/35 bg-fuchsia-500/15 p-2.5">
              <div className="flex items-center justify-between text-[10px] font-bold text-fuchsia-100">
                <span>🎵 正在听哪首歌？</span>
                {nowPlaying?.title && (
                  <button
                    type="button"
                    onClick={() => {
                      setSongTitle('');
                      setSongUrl('');
                      onSaveNowPlaying(null);
                    }}
                    className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-200 hover:bg-white/20"
                  >
                    清空
                  </button>
                )}
              </div>
              <input
                type="text"
                maxLength={28}
                value={songTitle}
                onChange={(e) => setSongTitle(e.target.value)}
                placeholder="歌名，如：晴天 - 周杰伦"
                className="w-full rounded-xl border border-white/15 bg-slate-950/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500 focus:border-fuchsia-400 focus:outline-none"
              />
              <div className="flex gap-1.5">
                <input
                  type="url"
                  value={songUrl}
                  onChange={(e) => setSongUrl(e.target.value)}
                  placeholder="可选：网易云 / QQ 音乐链接"
                  className="min-w-0 flex-1 rounded-xl border border-white/15 bg-slate-950/60 px-2.5 py-1.5 text-[10px] text-white placeholder:text-slate-500 focus:border-fuchsia-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!songTitle.trim()}
                  onClick={() => {
                    const title = songTitle.trim();
                    if (!title) return;
                    const cleanUrl = songUrl.trim();
                    onSaveNowPlaying({
                      title,
                      url: /^https?:\/\//i.test(cleanUrl) ? cleanUrl : undefined,
                    });
                  }}
                  className="shrink-0 rounded-xl bg-gradient-to-r from-fuchsia-500 to-pink-500 px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-40"
                >
                  保存
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p}
              onClick={() => submit(p)}
              className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-semibold text-white transition hover:scale-105 hover:border-pink-400/60 hover:bg-pink-500/25 active:scale-95"
            >
              {p}
            </button>
          ))}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <input
            type="text"
            maxLength={24}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit(text);
            }}
            placeholder="自定义一句话（最多24字）"
            className="flex-1 rounded-xl border border-white/15 bg-slate-950/60 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
          />
          <button
            onClick={() => submit(text)}
            disabled={!text.trim()}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-pink-500 to-indigo-500 text-white shadow disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">显示时长：</span>
            {[30, 120].map((m) => (
              <button
                key={m}
                onClick={() => setDurationMin(m)}
                className={`rounded-lg px-2 py-0.5 font-bold transition ${
                  durationMin === m
                    ? 'bg-indigo-500 text-white'
                    : 'bg-white/10 text-slate-300 hover:bg-white/20'
                }`}
              >
                {m === 30 ? '30分钟' : '2小时'}
              </button>
            ))}
          </div>

          {currentBubble && (
            <button
              onClick={() => {
                onClear();
                onClose();
              }}
              className="flex items-center gap-1 rounded-lg bg-rose-500/20 px-2 py-0.5 font-bold text-rose-200 hover:bg-rose-500/35"
            >
              <Trash2 className="h-3 w-3" />
              <span>清除</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
