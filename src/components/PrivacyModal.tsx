import React, { useEffect } from 'react';
import { EyeOff, Ghost, ShieldCheck, Snowflake, X } from 'lucide-react';
import type { LatLng, PrivacySettings, ShareStatus } from '../types';
import { SHARE_STATUS_META } from '../utils/privacy';

interface PrivacyModalProps {
  open: boolean;
  settings: PrivacySettings;
  userCoord: LatLng;
  onClose: () => void;
  onChange: (next: PrivacySettings) => void;
  onStopSharing: () => void;
}

const FREEZE_DURATIONS: Array<{ label: string; ms: number | null }> = [
  { label: '一直冻结', ms: null },
  { label: '1 小时', ms: 60 * 60_000 },
  { label: '8 小时', ms: 8 * 60 * 60_000 },
  { label: '24 小时', ms: 24 * 60 * 60_000 },
];

const BLUR_RADII: Array<500 | 1000 | 2000> = [500, 1000, 2000];
const SHARE_OPTIONS: ShareStatus[] = ['off', 'precise', 'blurred', 'frozen'];

export const PrivacyModal: React.FC<PrivacyModalProps> = ({
  open,
  settings,
  userCoord,
  onClose,
  onChange,
  onStopSharing,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const activeStatus: ShareStatus = settings.shareStatus;
  const activeMeta = SHARE_STATUS_META[activeStatus];

  const selectStatus = (status: ShareStatus) => {
    if (status === 'off') {
      onStopSharing();
      return;
    }
    if (status === 'frozen') {
      onChange({
        ...settings,
        shareStatus: 'frozen',
        globalMode: 'frozen',
        frozenCoord: userCoord,
        frozenAtMs: Date.now(),
      });
      return;
    }
    onChange({
      ...settings,
      shareStatus: status,
      globalMode: status,
      frozenCoord: status === 'precise' ? null : settings.frozenCoord,
      frozenAtMs: status === 'precise' ? null : settings.frozenAtMs,
      frozenUntilMs: status === 'precise' ? null : settings.frozenUntilMs,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="位置共享与隐私模式"
        onClick={(e) => e.stopPropagation()}
        className="zen-pop-in glass-card max-h-[88vh] w-full max-w-md overflow-y-auto rounded-3xl p-5 text-white no-scrollbar"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-500/25 text-indigo-300">
              <Ghost className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black">位置共享与隐私模式</h2>
              <p className="text-[11px] text-slate-400">房间内统一生效 · 随时一键暂停</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="关闭"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 4-state room-level sharing selector */}
        <div className="mt-4 grid grid-cols-4 gap-1.5">
          {SHARE_OPTIONS.map((status) => {
            const meta = SHARE_STATUS_META[status];
            const active = activeStatus === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => selectStatus(status)}
                className={`flex flex-col items-center gap-1 rounded-2xl border p-2.5 text-center transition ${
                  active
                    ? 'scale-[1.02] bg-white/15 shadow-lg'
                    : 'border-white/10 bg-white/5 opacity-80 hover:opacity-100'
                }`}
                style={{
                  borderColor: active ? meta.color : undefined,
                }}
              >
                <span className="text-xl">{meta.emoji}</span>
                <span className="text-[11px] font-extrabold">{meta.shortLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 rounded-2xl bg-white/5 px-3 py-2.5 text-xs text-slate-300">
          <span className="font-bold text-white">
            {activeMeta.emoji} {activeMeta.label}：
          </span>
          {activeMeta.desc}
        </div>

        {/* Blur radius options */}
        {activeStatus === 'blurred' && (
          <div className="mt-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-amber-200">
              <ShieldCheck className="h-4 w-4" />
              <span>模糊圈半径</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {BLUR_RADII.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onChange({ ...settings, blurRadiusMeters: r })}
                  className={`rounded-xl border py-2 text-xs font-bold transition ${
                    settings.blurRadiusMeters === r
                      ? 'border-amber-400 bg-amber-400/20 text-amber-100'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {r >= 1000 ? `${r / 1000} km` : `${r} m`}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Freeze duration options */}
        {activeStatus === 'frozen' && (
          <div className="mt-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-sky-200">
              <Snowflake className="h-4 w-4" />
              <span>自动解冻时长</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {FREEZE_DURATIONS.map((opt) => {
                const isSelected =
                  opt.ms === null
                    ? settings.frozenUntilMs === null
                    : settings.frozenUntilMs !== null &&
                      Math.abs(settings.frozenUntilMs - (settings.frozenAtMs ?? Date.now()) - opt.ms) <
                        60_000;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      const base = settings.frozenAtMs ?? Date.now();
                      onChange({
                        ...settings,
                        frozenCoord: settings.frozenCoord ?? userCoord,
                        frozenAtMs: base,
                        frozenUntilMs: opt.ms === null ? null : base + opt.ms,
                      });
                    }}
                    className={`rounded-xl border py-2 text-xs font-bold transition ${
                      isSelected
                        ? 'border-sky-400 bg-sky-400/20 text-sky-100'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Explicit Stop Sharing CTA when active */}
        {activeStatus !== 'off' && (
          <button
            type="button"
            onClick={onStopSharing}
            className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-2xl border border-rose-400/40 bg-rose-500/20 py-2.5 text-xs font-black text-rose-100 transition hover:bg-rose-500/35 active:scale-[0.99]"
          >
            <EyeOff className="h-4 w-4" />
            <span>立即停止位置共享</span>
          </button>
        )}

        <p className="mt-4 rounded-2xl bg-white/5 px-3 py-2 text-[10px] leading-relaxed text-slate-400">
          说明：当前隐私模式对房间内所有成员统一生效，并同步约束实时定位、Android 后台守护与随拍照片位置。
        </p>
      </div>
    </div>
  );
};
