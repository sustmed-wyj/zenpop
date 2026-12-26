import React, { useRef, useState } from 'react';
import { Camera, Trash2, X } from 'lucide-react';
import type { UserProfile } from '../types';
import { AVATAR_EMOJIS, AVATAR_GRADIENTS, compressImageToAvatarDataUrl } from '../utils/avatar';

interface ProfileModalProps {
  open: boolean;
  profile: UserProfile;
  onClose: () => void;
  onSave: (next: UserProfile) => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  profile,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const wasOpenRef = useRef(false);
  React.useEffect(() => {
    if (open && !wasOpenRef.current) {
      setDraft(profile);
      setError(null);
    }
    wasOpenRef.current = open;
  }, [open, profile]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const dataUrl = await compressImageToAvatarDataUrl(file, 128, 0.78);
      setDraft((prev) => ({ ...prev, avatarUrl: dataUrl }));
    } catch (err) {
      setError(err instanceof Error ? err.message : '图片处理失败');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:items-center">
      <div className="zen-pop-in glass-card max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl p-5 text-white no-scrollbar">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-black">我的头像与昵称</h2>
            <p className="text-[11px] text-slate-400">对方地图上会实时同步你的新形象</p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live marker preview */}
        <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-slate-950/50 py-5">
          <div className="relative flex flex-col items-center">
            <div className="mb-1.5 rounded-full border border-white/20 bg-slate-900/90 px-2.5 py-0.5 text-[11px] font-bold text-pink-100 shadow">
              想你了 💕
            </div>
            <div
              className="flex h-20 w-20 items-center justify-center rounded-full p-1 shadow-2xl"
              style={{
                background: `linear-gradient(135deg, ${draft.colorFrom}, ${draft.colorTo})`,
              }}
            >
              <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-slate-900 text-4xl">
                {draft.avatarUrl ? (
                  <img
                    src={draft.avatarUrl}
                    alt="头像预览"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  draft.emoji
                )}
              </div>
            </div>
            <div
              className="mt-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-black text-white shadow"
              style={{
                background: `linear-gradient(135deg, ${draft.colorFrom}, ${draft.colorTo})`,
              }}
            >
              {draft.name.trim() || '我'}
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-white/25"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>{uploading ? '处理中…' : '上传照片头像'}</span>
            </button>
            {draft.avatarUrl && (
              <button
                onClick={() => setDraft((prev) => ({ ...prev, avatarUrl: null }))}
                className="flex items-center gap-1 rounded-full bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/35"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>移除照片</span>
              </button>
            )}
          </div>
          {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
        </div>

        {/* Nickname */}
        <div className="mt-4">
          <label className="mb-1.5 block text-xs font-bold text-slate-300">地图显示昵称</label>
          <input
            type="text"
            maxLength={12}
            value={draft.name}
            onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
            placeholder="例如：小宝 / 阿明"
            className="w-full rounded-xl border border-white/15 bg-slate-950/60 px-3 py-2.5 text-sm font-semibold text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
          />
        </div>

        {/* Gradient Ring Theme */}
        <div className="mt-4">
          <label className="mb-1.5 block text-xs font-bold text-slate-300">头像光环配色</label>
          <div className="grid grid-cols-3 gap-2">
            {AVATAR_GRADIENTS.map((g) => {
              const active = draft.colorFrom === g.from && draft.colorTo === g.to;
              return (
                <button
                  key={g.id}
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, colorFrom: g.from, colorTo: g.to }))
                  }
                  className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-[11px] font-bold transition ${
                    active
                      ? 'border-white/70 bg-white/15 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <span
                    className="h-4 w-4 shrink-0 rounded-full"
                    style={{ background: `linear-gradient(135deg, ${g.from}, ${g.to})` }}
                  />
                  <span className="truncate">{g.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Fallback Emoji */}
        <div className="mt-4">
          <label className="mb-1.5 block text-xs font-bold text-slate-300">
            备用表情头像（未上传照片时显示）
          </label>
          <div className="grid grid-cols-8 gap-1.5 rounded-2xl bg-slate-950/50 p-2">
            {AVATAR_EMOJIS.map((em) => (
              <button
                key={em}
                onClick={() => setDraft((prev) => ({ ...prev, emoji: em, avatarUrl: null }))}
                className={`flex h-9 w-full items-center justify-center rounded-xl text-xl transition hover:scale-110 ${
                  !draft.avatarUrl && draft.emoji === em
                    ? 'bg-indigo-500/45 ring-2 ring-white/70'
                    : 'hover:bg-white/10'
                }`}
              >
                {em}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 rounded-2xl bg-white/10 py-2.5 text-xs font-bold text-slate-200 hover:bg-white/20"
          >
            取消
          </button>
          <button
            onClick={() => {
              onSave({
                ...draft,
                name: draft.name.trim() || '我',
              });
              onClose();
            }}
            className="flex-[2] rounded-2xl bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 py-2.5 text-xs font-black text-white shadow-lg transition hover:scale-[1.01] active:scale-95"
          >
            保存并同步到地图
          </button>
        </div>
      </div>
    </div>
  );
};
