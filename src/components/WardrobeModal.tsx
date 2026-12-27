import React, { useEffect, useState } from 'react';
import { ChevronDown, Shirt, X } from 'lucide-react';
import type { MapLandmark } from '../utils/landmarks';
import type { UserState } from '../types';
import { usePrefersReducedMotion } from '../utils/reducedMotion';
import { WardrobeMotionPreview } from './WardrobeMotionPreview';
import { TRAIL_SKIN_META, type TrailSkinId } from '../trails/types';
import { TRAIL_V3_ASSETS, type TrailV3SchemeId } from '../trailsV3/types';
import { MOTION_SKIN_V4_META, type MotionSkinV4Id } from '../motionV4/types';
import {
  ARCH_LIGHTING_META,
  ARCH_STYLE_META,
  type ArchLightingId,
  type ArchStyleId,
} from '../landmarks3d/types';
import { PING_AN_ASSET } from '../landmarks3d/pingAnTower';
import { CITY_SKYLINE_PRESETS } from '../landmarks3d/registry';

interface WardrobeModalProps {
  open: boolean;
  user?: Pick<UserState, 'emoji' | 'avatarUrl' | 'colorFrom' | 'colorTo'>;
  shakeEnabled: boolean;
  weatherFxEnabled: boolean;
  geofenceAlertsEnabled: boolean;
  autoDayNightMap: boolean;
  showLandmarks: boolean;
  archStyle: ArchStyleId;
  archLighting: ArchLightingId;
  rainbowTrailsEnabled: boolean;
  trailSkin: TrailSkinId;
  trailEngineMode: 'v4' | 'v3' | 'v2';
  trailV3Scheme: TrailV3SchemeId;
  motionSkinV4: MotionSkinV4Id;
  onClose: () => void;
  onToggleShake: (next: boolean) => void;
  onSimulateShake: () => void;
  onToggleWeatherFx: (next: boolean) => void;
  onToggleGeofenceAlerts: (next: boolean) => void;
  onToggleAutoDayNightMap: (next: boolean) => void;
  onToggleShowLandmarks: (next: boolean) => void;
  onSelectArchStyle: (style: ArchStyleId) => void;
  onSelectArchLighting: (lighting: ArchLightingId) => void;
  onOpenLandmarkLab: () => void;
  onToggleRainbowTrails: (next: boolean) => void;
  onSelectTrailSkin: (skin: TrailSkinId) => void;
  onToggleTrailEngineMode: (mode: 'v4' | 'v3' | 'v2') => void;
  onSelectTrailV3Scheme: (scheme: TrailV3SchemeId) => void;
  onSelectMotionSkinV4: (skin: MotionSkinV4Id) => void;
  onOpenTrailLab: () => void;
  onOpenGallery: () => void;
  onFlyToLandmark: (landmark: MapLandmark) => void;
}

export const WardrobeModal: React.FC<WardrobeModalProps> = ({
  open,
  user,
  shakeEnabled,
  weatherFxEnabled,
  geofenceAlertsEnabled,
  autoDayNightMap,
  showLandmarks,
  archStyle,
  archLighting,
  rainbowTrailsEnabled,
  trailSkin,
  trailEngineMode,
  trailV3Scheme,
  motionSkinV4,
  onClose,
  onToggleShake,
  onSimulateShake,
  onToggleWeatherFx,
  onToggleGeofenceAlerts,
  onToggleAutoDayNightMap,
  onToggleShowLandmarks,
  onSelectArchStyle,
  onSelectArchLighting,
  onOpenLandmarkLab,
  onToggleRainbowTrails,
  onSelectTrailSkin,
  onToggleTrailEngineMode,
  onSelectTrailV3Scheme,
  onSelectMotionSkinV4,
  onOpenTrailLab,
  onOpenGallery,
  onFlyToLandmark,
}) => {
  const [showLabs, setShowLabs] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="装扮与氛围特效"
        className="glass-card zen-pop-in flex max-h-[86vh] w-full max-w-md flex-col overflow-hidden rounded-3xl p-4 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500/40 to-indigo-500/40 text-pink-200">
              <Shirt className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-black tracking-tight">装扮与氛围特效</h2>
              <p className="text-[10px] text-slate-300/80">移动残影皮肤 · 33 座 3D 地标 · 互动氛围</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-200 hover:bg-white/20"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto pr-0.5">
          {/* 1. 移动残影个性皮肤（简洁正式版视图） */}
          <div className="space-y-2 rounded-2xl border border-indigo-400/25 bg-indigo-500/10 p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-black text-indigo-100">✨ 移动残影个性皮肤</div>
                <div className="text-[10px] text-slate-300/90">
                  联机时双方可互看各自选择的残影皮肤
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={rainbowTrailsEnabled}
                aria-label="开关移动残影个性皮肤"
                onClick={() => onToggleRainbowTrails(!rainbowTrailsEnabled)}
                className={`h-7 w-12 shrink-0 rounded-full p-1 transition ${
                  rainbowTrailsEnabled ? 'bg-[#8f84d6]' : 'bg-white/20'
                }`}
              >
                <div
                  className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    rainbowTrailsEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <WardrobeMotionPreview
              skin={motionSkinV4}
              avatarEmoji={user?.emoji ?? '😎'}
              avatarUrl={user?.avatarUrl ?? null}
              colorFrom={user?.colorFrom ?? '#6366f1'}
              colorTo={user?.colorTo ?? '#ec4899'}
              reducedMotion={reducedMotion}
            />

            <div className="grid grid-cols-2 gap-1.5">
              {MOTION_SKIN_V4_META.map((m) => {
                const active = trailEngineMode === 'v4' && motionSkinV4 === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMotionSkinV4(m.id)}
                    className={`rounded-xl border p-2 text-left transition ${
                      active
                        ? 'border-[#dfd3be] bg-white/15 text-[#f7f4ee]'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    } ${m.id === 'auto' ? 'col-span-2' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 truncate text-[11px] font-bold">
                        <span>{m.previewGlyph}</span>
                        <span className="truncate">
                          {m.code === 'AUTO' ? m.name : `${m.code}. ${m.name}`}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        {m.swatches.map((hex) => (
                          <span
                            key={hex}
                            className="h-2 w-2 rounded-full border border-white/30"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="mt-0.5 truncate text-[9px] text-slate-400">
                      {m.referenceNote}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. 3D 建筑印象地标（全国 33 座） */}
          <div className="space-y-2 rounded-2xl border border-[#dfd3be]/25 bg-[#dfd3be]/10 p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-black text-[#f7f4ee]">🏛️ 3D 建筑印象地标（全国 33 座）</div>
                <div className="text-[10px] text-slate-300/90">
                  微缩结构 × 北欧极简 × 四时印象光影
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={showLandmarks}
                aria-label="开关 3D 建筑印象地标"
                onClick={() => onToggleShowLandmarks(!showLandmarks)}
                className={`h-7 w-12 shrink-0 rounded-full p-1 transition ${
                  showLandmarks ? 'bg-[#a59985]' : 'bg-white/20'
                }`}
              >
                <div
                  className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    showLandmarks ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {ARCH_STYLE_META.map((m) => {
                const active = archStyle === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectArchStyle(m.id)}
                    className={`rounded-xl border px-2 py-1.5 text-left transition ${
                      active
                        ? 'border-[#dfd3be] bg-white/15 text-[#f7f4ee]'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full border border-white/30"
                        style={{ background: m.swatch }}
                      />
                      <span className="truncate text-[10px] font-bold">
                        {m.code}. {m.name}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1">
              {ARCH_LIGHTING_META.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectArchLighting(opt.id)}
                  className={`flex-1 rounded-lg border py-1 text-[10px] font-semibold transition ${
                    archLighting === opt.id
                      ? 'border-[#dfd3be]/80 bg-[#dfd3be]/20 text-[#f7f4ee]'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1 pt-0.5">
              {CITY_SKYLINE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onFlyToLandmark({
                      id: `skyline-${p.id}`,
                      name: p.label,
                      city: p.city,
                      kind: 'landmark',
                      artId:
                        p.city === '上海'
                          ? 'oriental_pearl'
                          : p.city === '广州'
                            ? 'canton_tower'
                            : p.city === '北京'
                              ? 'cctv_hq'
                              : 'pingan_fc',
                      coord: p.coord,
                      tagline: `${p.city} 3D 天际线全景`,
                      accent: '#8ea4bc',
                    });
                  }}
                  className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[9px] font-semibold text-slate-300 hover:bg-white/12"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3. 互动与氛围特效 */}
          <div className="space-y-2 rounded-2xl border border-pink-400/25 bg-pink-500/10 p-3">
            <div className="text-xs font-black text-pink-100">✨ 互动与氛围特效</div>

            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-white">📱 摇一摇感应（碰一碰 / 隔空想你）</div>
                <div className="text-[10px] text-slate-300/90">
                  在 100m 内触发见面碰一碰，异地发送隔空想你
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={shakeEnabled}
                aria-label="开关摇一摇感应"
                onClick={() => onToggleShake(!shakeEnabled)}
                className={`h-7 w-12 shrink-0 rounded-full p-1 transition ${
                  shakeEnabled ? 'bg-pink-500' : 'bg-white/20'
                }`}
              >
                <div
                  className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    shakeEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={onSimulateShake}
              className="w-full rounded-xl bg-gradient-to-r from-pink-500/80 to-indigo-500/80 py-2 text-[11px] font-bold text-white shadow hover:brightness-110 active:scale-[0.98]"
            >
              点此模拟摇一摇 💕
            </button>

            <div className="flex items-center justify-between gap-2 pt-1">
              <div>
                <div className="text-xs font-bold text-white">🌧️ 天气动态氛围特效（雨雪/星空）</div>
                <div className="text-[10px] text-slate-300/90">
                  随当前实时天气在地图上呈现雨丝、雪花或星空
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={weatherFxEnabled}
                aria-label="开关天气动态氛围特效"
                onClick={() => onToggleWeatherFx(!weatherFxEnabled)}
                className={`h-7 w-12 shrink-0 rounded-full p-1 transition ${
                  weatherFxEnabled ? 'bg-sky-500' : 'bg-white/20'
                }`}
              >
                <div
                  className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    weatherFxEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <div>
                <div className="text-xs font-bold text-white">🔔 安全到家 / 离开 / 靠近提醒</div>
                <div className="text-[10px] text-slate-300/90">
                  对方到达常用地点或靠近 500m 时弹出提示
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={geofenceAlertsEnabled}
                aria-label="开关安全到达与靠近提醒"
                onClick={() => onToggleGeofenceAlerts(!geofenceAlertsEnabled)}
                className={`h-7 w-12 shrink-0 rounded-full p-1 transition ${
                  geofenceAlertsEnabled ? 'bg-emerald-500' : 'bg-white/20'
                }`}
              >
                <div
                  className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    geofenceAlertsEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <div>
                <div className="text-xs font-bold text-white">🌇 随真实昼夜自动切地图</div>
                <div className="text-[10px] text-slate-300/90">
                  白天高德活力地图，天黑自动切换高德暗夜霓虹
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={autoDayNightMap}
                aria-label="开关昼夜自动切换地图"
                onClick={() => onToggleAutoDayNightMap(!autoDayNightMap)}
                className={`h-7 w-12 shrink-0 rounded-full p-1 transition ${
                  autoDayNightMap ? 'bg-indigo-500' : 'bg-white/20'
                }`}
              >
                <div
                  className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    autoDayNightMap ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* 4. 折叠收纳：设计实验室与旧版对照（保持主面板清爽） */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.04]">
            <button
              type="button"
              onClick={() => setShowLabs((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-[11px] font-bold text-slate-300 transition hover:text-white"
              aria-expanded={showLabs}
            >
              <span>🧪 设计实验室与旧版对照</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-200 ${
                  showLabs ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showLabs && (
              <div className="space-y-2 border-t border-white/10 p-3 pt-2.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenLandmarkLab();
                    }}
                    className="rounded-xl border border-[#dfd3be]/45 bg-[#dfd3be]/15 py-2 text-[10px] font-bold text-[#f4f1ea] hover:bg-[#dfd3be]/25"
                  >
                    3D 地标展览馆（33 座）→
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenTrailLab();
                    }}
                    className="rounded-xl border border-white/15 bg-white/8 py-2 text-[10px] font-bold text-[#f4f1ea] hover:bg-white/15"
                  >
                    离散运动实验场 →
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenGallery();
                    }}
                    className="rounded-xl border border-white/15 bg-white/8 py-2 text-[10px] font-bold text-[#f4f1ea] hover:bg-white/15"
                  >
                    全局视觉对比画廊 →
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onFlyToLandmark({
                        id: PING_AN_ASSET.landmarkId,
                        name: PING_AN_ASSET.name,
                        city: PING_AN_ASSET.city,
                        kind: 'landmark',
                        artId: 'pingan_fc',
                        coord: PING_AN_ASSET.coord,
                        tagline: '599.1m · KPF 建筑微缩三维基准',
                        accent: '#8ea4bc',
                      });
                    }}
                    className="rounded-xl border border-white/15 bg-white/8 py-2 text-[10px] font-bold text-slate-200 hover:bg-white/15"
                  >
                    飞往平安金融中心
                  </button>
                </div>

                <div className="pt-1">
                  <div className="mb-1 text-[10px] font-semibold text-slate-400">
                    残影引擎版本切换（调试/回滚对照）
                  </div>
                  <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
                    {(
                      [
                        { id: 'v4', label: 'V4 离散残影' },
                        { id: 'v3', label: 'V3 丝带 (旧)' },
                        { id: 'v2', label: 'V2 薄膜 (旧)' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onToggleTrailEngineMode(opt.id)}
                        className={`rounded-lg py-1 text-[10px] font-bold transition ${
                          trailEngineMode === opt.id
                            ? 'bg-[#dfd3be]/25 text-[#f7f4ee] shadow-sm'
                            : 'text-slate-300 hover:bg-white/8'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {trailEngineMode === 'v3' && (
                  <div className="grid grid-cols-2 gap-1.5">
                    {TRAIL_V3_ASSETS.map((m) => {
                      const active = trailV3Scheme === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onSelectTrailV3Scheme(m.id)}
                          className={`rounded-xl border p-2 text-left transition ${
                            active
                              ? 'border-[#dfd3be] bg-white/15 text-[#f7f4ee]'
                              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <div className="truncate text-[11px] font-bold">
                            {m.code}. {m.name}
                          </div>
                          <div className="truncate text-[9px] text-slate-400">{m.referenceNote}</div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {trailEngineMode === 'v2' && (
                  <div className="grid grid-cols-2 gap-1.5">
                    {TRAIL_SKIN_META.map((m) => {
                      const active = trailSkin === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onSelectTrailSkin(m.id)}
                          className={`flex items-center gap-2 rounded-xl border p-2 text-left transition ${
                            active
                              ? 'border-fuchsia-300 bg-white/15 text-white'
                              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <span
                            className="h-6 w-6 shrink-0 rounded-lg border border-white/40 shadow"
                            style={{ background: m.swatchGradient }}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-[11px] font-black">
                              {m.code}. {m.name}
                            </div>
                            <div className="truncate text-[9px] text-slate-400">{m.enName}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
