import React from 'react';
import { Ghost, ShieldCheck, Snowflake, X } from 'lucide-react';
import type { Friend, LatLng, PrivacyMode, PrivacySettings } from '../types';
import { PRIVACY_MODE_META } from '../utils/privacy';

interface PrivacyModalProps {
  open: boolean;
  settings: PrivacySettings;
  userCoord: LatLng;
  friends: Friend[];
  onClose: () => void;
  onChange: (next: PrivacySettings) => void;
}

const FREEZE_DURATIONS: Array<{ label: string; ms: number | null }> = [
  { label: '一直冻结', ms: null },
  { label: '1 小时', ms: 60 * 60_000 },
  { label: '8 小时', ms: 8 * 60 * 60_000 },
  { label: '24 小时', ms: 24 * 60 * 60_000 },
];

const BLUR_RADII: Array<500 | 1000 | 2000> = [500, 1000, 2000];

export const PrivacyModal: React.FC<PrivacyModalProps> = ({
  open,
  settings,
  userCoord,
  friends,
  onClose,
  onChange,
}) => {
  if (!open) return null;

  const setGlobalMode = (mode: PrivacyMode) => {
    if (mode === 'frozen') {
      onChange({
        ...settings,
        globalMode: 'frozen',
        frozenCoord: userCoord,
        frozenAtMs: Date.now(),
      });
    } else {
      onChange({
        ...settings,
        globalMode: mode,
        frozenCoord: mode === 'precise' ? null : settings.frozenCoord,
        frozenAtMs: mode === 'precise' ? null : settings.frozenAtMs,
        frozenUntilMs: mode === 'precise' ? null : settings.frozenUntilMs,
      });
    }
  };

  const setFriendOverride = (friendId: string, mode: PrivacyMode | 'inherit') => {
    const nextOverrides = { ...settings.perFriendOverrides };
    if (mode === 'inherit') {
      delete nextOverrides[friendId];
    } else {
      nextOverrides[friendId] = mode;
    }
    onChange({
      ...settings,
      perFriendOverrides: nextOverrides,
      frozenCoord: mode === 'frozen' && !settings.frozenCoord ? userCoord : settings.frozenCoord,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:items-center">
      <div className="zen-pop-in glass-card max-h-[88vh] w-full max-w-md overflow-y-auto rounded-3xl p-5 text-white no-scrollbar">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-500/25 text-indigo-300">
              <Ghost className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black">隐私幽灵模式</h2>
              <p className="text-[11px] text-slate-400">随时掌控好友能看到的定位精度</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Global Mode Selector */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {(['precise', 'blurred', 'frozen'] as PrivacyMode[]).map((mode) => {
            const meta = PRIVACY_MODE_META[mode];
            const active = settings.globalMode === mode;
            return (
              <button
                key={mode}
                onClick={() => setGlobalMode(mode)}
                className={`flex flex-col items-center gap-1 rounded-2xl border p-3 text-center transition ${
                  active
                    ? 'scale-[1.02] bg-white/15 shadow-lg'
                    : 'border-white/10 bg-white/5 opacity-80 hover:opacity-100'
                }`}
                style={{
                  borderColor: active ? meta.color : undefined,
                }}
              >
                <span className="text-2xl">{meta.emoji}</span>
                <span className="text-xs font-extrabold">{meta.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 rounded-2xl bg-white/5 px-3 py-2.5 text-xs text-slate-300">
          <span className="font-bold text-white">
            {PRIVACY_MODE_META[settings.globalMode].emoji}{' '}
            {PRIVACY_MODE_META[settings.globalMode].label}：
          </span>
          {PRIVACY_MODE_META[settings.globalMode].desc}
        </div>

        {/* Blur radius options */}
        {settings.globalMode === 'blurred' && (
          <div className="mt-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-amber-200">
              <ShieldCheck className="h-4 w-4" />
              <span>模糊圈半径</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {BLUR_RADII.map((r) => (
                <button
                  key={r}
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
        {settings.globalMode === 'frozen' && (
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

        {/* Per-friend overrides */}
        <div className="mt-5">
          <div className="mb-2 text-xs font-bold text-slate-300">按好友单独设置</div>
          <div className="space-y-2">
            {friends.map((f) => {
              const current = settings.perFriendOverrides[f.id] ?? 'inherit';
              return (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-white/5 px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{f.emoji}</span>
                    <span className="text-xs font-bold text-white">{f.name}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'inherit', label: '跟随' },
                        { id: 'precise', label: '精确' },
                        { id: 'blurred', label: '模糊' },
                        { id: 'frozen', label: '冻结' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => setFriendOverride(f.id, opt.id)}
                        className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                          current === opt.id
                            ? 'bg-indigo-500 text-white'
                            : 'bg-white/10 text-slate-300 hover:bg-white/20'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
