import React, { useEffect, useRef, useState } from 'react';
import { Camera, MessageCircleHeart, Mic, Play, Send, Square, X } from 'lucide-react';
import type { ChatMessage, DailyInteractionStats, Friend, UserState } from '../types';
import { formatTimeHm, getTopEmoji } from '../utils/couple';
import {
  type ActiveVoiceRecorder,
  isVoiceRecordingSupported,
  MAX_VOICE_SECONDS,
  startVoiceRecorder,
} from '../services/voiceService';

interface ChatDrawerProps {
  open: boolean;
  me: UserState;
  partner: Friend | null;
  messages: ChatMessage[];
  dailyStats: DailyInteractionStats;
  onClose: () => void;
  onSendMessage: (text: string) => void;
  onRetryMessage: (msg: ChatMessage) => void;
  onSendVoice: (audioUrl: string, durationSec: number) => void;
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
  onRetryMessage,
  onSendVoice,
  onOpenPhotoMoment,
  onPreviewPhoto,
}) => {
  const [text, setText] = useState('');
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recorderRef = useRef<ActiveVoiceRecorder | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  const clearRecordTimer = () => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (open) {
      window.setTimeout(() => {
        listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      recorderRef.current?.cancel();
      recorderRef.current = null;
      clearRecordTimer();
      setRecording(false);
      setRecordSec(0);
      setVoiceError(null);
      audioRef.current?.pause();
      setPlayingId(null);
    }
  }, [open, messages.length]);

  useEffect(() => {
    return () => {
      recorderRef.current?.cancel();
      clearRecordTimer();
      audioRef.current?.pause();
    };
  }, []);

  if (!open) return null;

  const handleToggleVoice = async () => {
    setVoiceError(null);
    if (recording) {
      clearRecordTimer();
      const active = recorderRef.current;
      recorderRef.current = null;
      setRecording(false);
      setRecordSec(0);
      const res = await active?.stop();
      if (res && res.audioUrl) {
        onSendVoice(res.audioUrl, res.durationSec);
      }
      return;
    }

    if (!isVoiceRecordingSupported()) {
      setVoiceError('当前浏览器暂不支持录音');
      return;
    }
    try {
      const rec = await startVoiceRecorder((autoRes) => {
        clearRecordTimer();
        recorderRef.current = null;
        setRecording(false);
        setRecordSec(0);
        if (autoRes.audioUrl) {
          onSendVoice(autoRes.audioUrl, autoRes.durationSec);
        }
      });
      recorderRef.current = rec;
      setRecording(true);
      setRecordSec(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSec((s) => Math.min(MAX_VOICE_SECONDS, s + 1));
      }, 1000);
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : '无法获取麦克风权限');
    }
  };

  const handleCancelVoice = () => {
    clearRecordTimer();
    recorderRef.current?.cancel();
    recorderRef.current = null;
    setRecording(false);
    setRecordSec(0);
  };

  const handlePlayAudio = (msg: ChatMessage) => {
    if (!msg.audioUrl) return;
    if (playingId === msg.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    audioRef.current?.pause();
    const audio = new Audio(msg.audioUrl);
    audioRef.current = audio;
    setPlayingId(msg.id);
    audio.onended = () => setPlayingId((cur) => (cur === msg.id ? null : cur));
    audio.onerror = () => setPlayingId((cur) => (cur === msg.id ? null : cur));
    audio.play().catch(() => setPlayingId(null));
  };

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
                      {m.audioUrl && (
                        <button
                          type="button"
                          onClick={() => handlePlayAudio(m)}
                          className="flex items-center gap-2 rounded-xl bg-black/25 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-black/40"
                        >
                          {playingId === m.id ? (
                            <Square className="h-3.5 w-3.5 fill-current text-pink-200" />
                          ) : (
                            <Play className="h-3.5 w-3.5 fill-current text-pink-200" />
                          )}
                          <span>
                            {playingId === m.id
                              ? '播放中…'
                              : `语音 ${m.audioDurationSec ? `${m.audioDurationSec}"` : ''}`}
                          </span>
                        </button>
                      )}
                      {m.text && !m.audioUrl && <div>{m.text}</div>}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 px-1 text-[9px] text-slate-500">
                      <span>
                        {m.senderName} · {formatTimeHm(m.createdAtMs)}
                      </span>
                      {isMe && m.deliveryStatus === 'pending' && (
                        <span className="text-amber-300">发送中…</span>
                      )}
                      {isMe && m.deliveryStatus === 'failed' && (
                        <button
                          type="button"
                          onClick={() => onRetryMessage(m)}
                          className="font-bold text-rose-300 underline hover:text-rose-200"
                        >
                          发送失败 · 点击重试
                        </button>
                      )}
                    </div>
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

        {voiceError && (
          <div className="border-t border-white/10 bg-rose-500/20 px-3 py-1 text-[10px] text-rose-200">
            {voiceError}
          </div>
        )}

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

          <button
            type="button"
            onClick={() => {
              handleToggleVoice().catch(() => undefined);
            }}
            title={recording ? '结束并发送语音' : '录制最长 15 秒语音'}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
              recording
                ? 'bg-rose-500 text-white animate-pulse shadow'
                : 'bg-white/10 text-sky-200 hover:bg-sky-500/30'
            }`}
          >
            {recording ? <Square className="h-4 w-4 fill-current" /> : <Mic className="h-4 w-4" />}
          </button>

          {recording ? (
            <div className="flex flex-1 items-center justify-between rounded-xl border border-rose-400/50 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-100">
              <span>录音中 {recordSec}s / {MAX_VOICE_SECONDS}s</span>
              <button
                type="button"
                onClick={handleCancelVoice}
                className="text-[11px] font-semibold text-slate-300 hover:text-white"
              >
                取消
              </button>
            </div>
          ) : (
            <>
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
            </>
          )}
        </div>
      </div>
    </div>
  );
};
