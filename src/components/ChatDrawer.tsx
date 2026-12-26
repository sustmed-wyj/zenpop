import React, { useEffect, useRef, useState } from 'react';
import { Camera, MessageCircleHeart, Send, X } from 'lucide-react';
import type { ChatMessage, DailyInteractionStats, Friend, UserState } from '../types';
import { formatTimeHm, getTopEmoji } from '../utils/couple';

interface ChatDrawerProps {
  open: boolean;
  me: UserState;
  partner: Friend | null;
  messages: ChatMessage[];
  dailyStats: DailyInteractionStats;
  onClose: () => void;
  onSendMessage: (text: string) => void;
  onOpenPhotoMoment: () => void;
  onPreviewPhoto: (url: string) => void;
}

const QUICK_PHRASES = [
  '想你啦 💕',
  '到哪里啦？',
  '记得喝水哦 💧',
  '晚点一起吃饭吗 🍜',
  '爱你 ❤️',
];

export const ChatDrawer: React.FC<ChatDrawerProps> = ({
  open,
  me,
  partner,
  messages,
  dailyStats,
  onClose,
  onSendMessage,
  onOpenPhotoMoment,
  onPreviewPhoto,
}) => {
  const [text, setText] = useState('');
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => {
        listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  }, [open, messages.length]);

  if (!open) return null;

  const topEmoji = getTopEmoji(dailyStats);
  const totalEmojis = dailyStats.sentEmojis + dailyStats.receivedEmojis;
  const totalMsgs = dailyStats.sentMessages + dailyStats.receivedMessages;

  const submit = (val: string) => {
    const clean = val.trim();
    if (!clean) return;
    onSendMessage(clean);
    setText('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:items-center">
      <div className="zen-pop-in glass-card flex max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-3xl text-white">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2.5">
            {partner ? (
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full p-[2px]"
                style={{
                  background: `linear-gradient(135deg, ${partner.colorFrom}, ${partner.colorTo})`,
                }}
              >
                <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-slate-900 text-lg">
                  {partner.avatarUrl ? (
                    <img src={partner.avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    partner.emoji
                  )}
                </span>
              </span>
            ) : (
              <MessageCircleHeart className="h-5 w-5 text-pink-400" />
            )}
            <div>
              <h2 className="text-sm font-black">
                {partner ? `和 ${partner.name} 的微聊` : '情侣微聊 & 互动'}
              </h2>
              <p className="text-[10px] text-slate-400">
                实时互通 · 支持随手拍照片发进对话
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Daily Interaction Stats Pill Bar */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-indigo-500/10 px-4 py-2 text-[10px] font-bold text-indigo-100">
          <div className="flex items-center gap-3">
            <span>今日表情 {totalEmojis}</span>
            <span>微聊 {totalMsgs}</span>
            <span>碰一碰 {dailyStats.bumps}</span>
          </div>
          {topEmoji && (
            <span className="rounded-full bg-pink-500/30 px-2 py-0.5 text-pink-100">
              最爱 {topEmoji.emoji} x{topEmoji.count}
            </span>
          )}
        </div>

        {/* Message List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3 no-scrollbar">
          {messages.length === 0 ? (
            <div className="flex h-36 flex-col items-center justify-center text-center text-xs text-slate-400">
              <span className="mb-1 text-2xl">💌</span>
              <span>还没有消息，发一句「想你啦」开始吧！</span>
            </div>
          ) : (
            messages.map((m) => {
              const isMe = m.senderId === me.id;
              return (
                <div
                  key={m.id}
                  className={`flex items-end gap-2 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-800 text-sm">
                    {m.senderAvatarUrl ? (
                      <img src={m.senderAvatarUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      m.senderEmoji
                    )}
                  </span>
                  <div className={`max-w-[74%] ${isMe ? 'items-end' : 'items-start'} flex flex-col`}>
                    <div
                      className={`rounded-2xl px-3 py-2 text-xs leading-relaxed shadow ${
                        isMe
                          ? 'rounded-br-sm bg-gradient-to-r from-indigo-500 to-pink-500 text-white'
                          : 'rounded-bl-sm bg-white/12 text-slate-100'
                      }`}
                    >
                      {m.photoUrl && (
                        <img
                          src={m.photoUrl}
                          alt="随手拍"
                          onClick={() => onPreviewPhoto(m.photoUrl!)}
                          className="mb-1.5 max-h-44 cursor-pointer rounded-xl object-cover"
                        />
                      )}
                      {m.text && <div>{m.text}</div>}
                    </div>
                    <span className="mt-0.5 px-1 text-[9px] text-slate-500">
                      {m.senderName} · {formatTimeHm(m.createdAtMs)}
                    </span>
                  </div>
                </div>
              );
            })
          )}
          <div ref={listEndRef} />
        </div>

        {/* Quick phrases */}
        <div className="flex gap-1.5 overflow-x-auto border-t border-white/10 px-3 py-2 no-scrollbar">
          {QUICK_PHRASES.map((p) => (
            <button
              key={p}
              onClick={() => submit(p)}
              className="shrink-0 rounded-full border border-white/10 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-pink-500/30"
            >
              {p}
            </button>
          ))}
        </div>

        {/* Composer */}
        <div className="flex items-center gap-2 border-t border-white/10 bg-slate-950/60 px-3 py-2.5">
          <button
            onClick={() => {
              onClose();
              onOpenPhotoMoment();
            }}
            title="随手 po 照片"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-pink-200 hover:bg-pink-500/30"
          >
            <Camera className="h-4 w-4" />
          </button>
          <input
            type="text"
            maxLength={120}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit(text);
            }}
            placeholder="发一句悄悄话…"
            className="flex-1 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
          />
          <button
            onClick={() => submit(text)}
            disabled={!text.trim()}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-indigo-500 to-pink-500 text-white shadow disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
