import React, { useRef, useState } from 'react';
import { Camera, Heart, MapPin, Send, Trash2, X } from 'lucide-react';
import type { PhotoMoment } from '../types';
import { compressPhotoMomentDataUrl } from '../utils/avatar';
import { formatMonthDayTime } from '../utils/couple';

interface PhotoMomentModalProps {
  open: boolean;
  placeLabel: string;
  cityName: string;
  onClose: () => void;
  onPost: (imageUrl: string, caption: string, includeLocation: boolean) => void;
}

const CAPTION_PRESETS = [
  '晚霞超好看 ✨',
  '今日份美食 🍜',
  '想你啦 💕',
  '打卡这个地方 📍',
];

export const PhotoMomentModal: React.FC<PhotoMomentModalProps> = ({
  open,
  placeLabel,
  cityName,
  onClose,
  onPost,
}) => {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [includeLocation, setIncludeLocation] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (open) {
      setImageUrl(null);
      setCaption('');
      setIncludeLocation(false);
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const compressed = await compressPhotoMomentDataUrl(file, 720, 0.78);
      setImageUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : '照片处理失败');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:items-center">
      <div className="zen-pop-in glass-card max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-3xl p-5 text-white no-scrollbar">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-black">📷 随手 po 照片到地图</h2>
            <p className="flex items-center gap-1 text-[11px] text-slate-400">
              <MapPin className="h-3 w-3 text-pink-400" />
              <span>
                {includeLocation
                  ? `附带位置：${placeLabel || cityName}（遵循隐私模式）`
                  : `默认仅城市级：${cityName || '未附带精确位置'}`}
              </span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFile}
        />

        {imageUrl ? (
          <div className="relative mt-4 overflow-hidden rounded-2xl border border-white/15 bg-slate-950">
            <img src={imageUrl} alt="预览" className="max-h-64 w-full object-cover" />
            <button
              onClick={() => setImageUrl(null)}
              className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/75 text-white hover:bg-rose-500"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="mt-4 flex h-44 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-pink-400/40 bg-pink-500/10 text-pink-100 transition hover:bg-pink-500/20"
          >
            <Camera className="h-8 w-8 text-pink-300" />
            <span className="text-sm font-bold">{busy ? '压缩处理中…' : '拍照或从相册选一张'}</span>
            <span className="text-[10px] text-slate-300">自动压缩至轻量清晰画质，实时同步给对方</span>
          </button>
        )}

        {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {CAPTION_PRESETS.map((p) => (
            <button
              key={p}
              onClick={() => setCaption(p)}
              className="rounded-full border border-white/10 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-pink-500/25"
            >
              {p}
            </button>
          ))}
        </div>

        <input
          type="text"
          maxLength={60}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="写一句此刻的心情（可选）…"
          className="mt-2.5 w-full rounded-xl border border-white/15 bg-slate-950/60 px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
        />

        <label className="mt-2.5 flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] text-slate-200">
          <span>附带打卡位置（默认关闭，仅显示城市）</span>
          <input
            type="checkbox"
            checked={includeLocation}
            onChange={(e) => setIncludeLocation(e.target.checked)}
            className="h-4 w-4 accent-pink-500"
          />
        </label>

        <div className="mt-4 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 rounded-2xl bg-white/10 py-2.5 text-xs font-bold text-slate-200 hover:bg-white/20"
          >
            取消
          </button>
          <button
            onClick={() => {
              if (!imageUrl) return;
              onPost(imageUrl, caption.trim(), includeLocation);
              onClose();
            }}
            disabled={!imageUrl || busy}
            className="flex flex-[2] items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 py-2.5 text-xs font-black text-white shadow-lg disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
            <span>钉在地图上并发送</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface PhotoLightboxProps {
  moment: PhotoMoment | null;
  currentUserId: string;
  onClose: () => void;
  onLike: (moment: PhotoMoment) => void;
  onDelete: (moment: PhotoMoment) => void;
  onComment: (moment: PhotoMoment, text: string) => void;
  onFlyTo?: (moment: PhotoMoment) => void;
}

export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({
  moment,
  currentUserId,
  onClose,
  onLike,
  onDelete,
  onComment,
  onFlyTo,
}) => {
  const [commentText, setCommentText] = useState('');

  React.useEffect(() => {
    setCommentText('');
  }, [moment?.id]);

  if (!moment) return null;

  const isMine = moment.authorId === currentUserId;
  const comments = moment.comments ?? [];

  const submitComment = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = commentText.trim().slice(0, 60);
    if (!clean) return;
    onComment(moment, clean);
    setCommentText('');
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="zen-pop-in relative w-full max-w-sm overflow-hidden rounded-3xl border border-white/15 bg-slate-900 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/70 text-white hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>

        <img src={moment.imageUrl} alt={moment.caption || '瞬间'} className="max-h-[58vh] w-full object-cover" />

        <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-800 text-lg">
                {moment.authorAvatarUrl ? (
                  <img src={moment.authorAvatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  moment.authorEmoji
                )}
              </span>
              <div className="leading-tight">
                <div className="text-xs font-black text-white">{moment.authorName}</div>
                <div className="text-[10px] text-slate-400">
                  {formatMonthDayTime(moment.createdAtMs)}
                  {moment.placeName ? ` · ${moment.placeName}` : ''}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {isMine && (
                <button
                  type="button"
                  onClick={() => {
                    onDelete(moment);
                    onClose();
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-500/20 text-rose-200 transition hover:bg-rose-500/40"
                  title="删除这张照片"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                onClick={() => onLike(moment)}
                className="flex items-center gap-1 rounded-full bg-pink-500/25 px-3 py-1.5 text-xs font-black text-pink-200 transition hover:scale-105 active:scale-95"
              >
                <Heart className="h-3.5 w-3.5 fill-pink-400 text-pink-400" />
                <span>{moment.likes}</span>
              </button>
            </div>
          </div>

          {moment.caption && (
            <p className="mt-2.5 text-sm font-medium text-slate-100">{moment.caption}</p>
          )}

          {/* Photo comments */}
          <div className="mt-3 space-y-1.5 border-t border-white/10 pt-2.5">
            {comments.length > 0 && (
              <div className="max-h-28 space-y-1 overflow-y-auto no-scrollbar">
                {comments.map((cm) => (
                  <div
                    key={cm.id}
                    className="rounded-xl bg-white/5 px-2.5 py-1.5 text-[11px] leading-snug text-slate-200"
                  >
                    <span className="font-bold text-pink-200">{cm.authorName}：</span>
                    <span>{cm.text}</span>
                  </div>
                ))}
              </div>
            )}
            <form onSubmit={submitComment} className="flex items-center gap-1.5">
              <input
                type="text"
                maxLength={60}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="写一句留言…"
                className="flex-1 rounded-xl border border-white/15 bg-slate-950/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!commentText.trim()}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-pink-500 to-indigo-500 text-white disabled:opacity-40"
                aria-label="发送留言"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>

          {onFlyTo && (
            <button
              onClick={() => {
                onFlyTo(moment);
                onClose();
              }}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2 text-xs font-bold text-slate-100 hover:bg-white/20"
            >
              <MapPin className="h-3.5 w-3.5 text-pink-300" />
              <span>在地图上查看拍摄地点</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
