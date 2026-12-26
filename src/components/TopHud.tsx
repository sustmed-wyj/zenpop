import React from 'react';
import {
  Battery,
  BatteryCharging,
  CloudFog,
  Ghost,
  Layers,
  MapPin,
  Navigation,
  Settings,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  CityPreset,
  FogStats,
  MapStyleId,
  PrivacyMode,
  SyncConfig,
  UserState,
  WeatherInfo,
} from '../types';
import { PRIVACY_MODE_META } from '../utils/privacy';
import { formatDuration, formatSpeedLabel } from '../utils/coordTransform';

interface TopHudProps {
  city: CityPreset;
  user: UserState;
  privacyMode: PrivacyMode;
  fogEnabled: boolean;
  fogStats: FogStats;
  mapStyle: MapStyleId;
  soundMuted: boolean;
  isSimWalk: boolean;
  pitch3d: boolean;
  syncConfig: SyncConfig;
  realFriendCount: number;
  bgActive: boolean;
  weather: WeatherInfo | null;
  daysTogether: number | null;
  nearestCountdown?: { title: string; emoji: string; daysLeft: number } | null;
  activeHangout?: { friendName: string; startedAtMs: number } | null;
  nowMs?: number;
  onOpenProfile: () => void;
  onOpenPrivacy: () => void;
  onToggleFog: () => void;
  onCycleMapStyle: () => void;
  onTogglePitch3d: () => void;
  onToggleSound: () => void;
  onOpenSettings: () => void;
  onOpenTimeline: () => void;
  onWeatherTap: () => void;
}

const MAP_STYLE_LABELS: Record<MapStyleId, { name: string; emoji: string }> = {
  'amap-vivid': { name: '高德活力', emoji: '🗺️' },
  'amap-dark': { name: '高德暗夜', emoji: '🌙' },
  'amap-satellite': { name: '高德卫星', emoji: '🛰️' },
  'osm-global': { name: '全球底图', emoji: '🌍' },
};

export const TopHud: React.FC<TopHudProps> = ({
  city,
  user,
  privacyMode,
  fogEnabled,
  fogStats,
  mapStyle,
  soundMuted,
  isSimWalk,
  pitch3d,
  syncConfig,
  realFriendCount,
  bgActive,
  weather,
  daysTogether,
  nearestCountdown,
  activeHangout,
  nowMs,
  onOpenProfile,
  onOpenPrivacy,
  onToggleFog,
  onCycleMapStyle,
  onTogglePitch3d,
  onToggleSound,
  onOpenSettings,
  onOpenTimeline,
  onWeatherTap,
}) => {
  const privacyMeta = PRIVACY_MODE_META[privacyMode];
  const speedInfo = formatSpeedLabel(user.speedKmh);
  const styleMeta = MAP_STYLE_LABELS[mapStyle];

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between gap-2 px-3 pt-safe">
      {/* Left clickable profile + live status pill */}
      <div className="pointer-events-auto flex flex-col gap-2">
        <button
          onClick={onOpenProfile}
          title="点击修改昵称与照片头像"
          className="glass-pill flex items-center gap-2 rounded-full px-2.5 py-1.5 text-left transition hover:scale-[1.02] active:scale-95"
        >
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full p-[2px] shadow-md"
            style={{
              background: `linear-gradient(135deg, ${user.colorFrom}, ${user.colorTo})`,
            }}
          >
            <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-slate-900 text-sm">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                user.emoji
              )}
            </span>
          </span>
          <div className="leading-tight pr-1">
            <div className="flex items-center gap-1.5">
              <span className="max-w-20 truncate text-sm font-extrabold tracking-tight text-white">
                {user.name || 'ZenPop'}
              </span>
              <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-100">
                {city.name}
              </span>
            </div>
            <div className="flex items-center gap-1 text-[10px] text-slate-300">
              {user.gpsStatus === 'real' ? (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>真实 GPS</span>
                </>
              ) : isSimWalk ? (
                <>
                  <Navigation className="h-2.5 w-2.5 text-sky-400" />
                  <span className="text-sky-300">漫游中</span>
                </>
              ) : (
                <>
                  <MapPin className="h-2.5 w-2.5 text-amber-300" />
                  <span>演示</span>
                </>
              )}
              <span className="text-slate-500">·</span>
              <span>
                {user.placeName && user.placeName !== '实时在线'
                  ? `${user.placeEmoji} ${user.placeName}`
                  : `${speedInfo.emoji} ${user.speedKmh >= 1.2 ? `${user.speedKmh.toFixed(0)} km/h` : '静止'}`}
              </span>
              {user.battery !== null && (
                <>
                  <span className="text-slate-500">·</span>
                  <span className="flex items-center gap-0.5">
                    {user.isCharging ? (
                      <BatteryCharging className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Battery
                        className={`h-3 w-3 ${user.battery <= 20 ? 'text-rose-400' : 'text-slate-300'}`}
                      />
                    )}
                    {user.battery}%
                  </span>
                </>
              )}
            </div>
          </div>
        </button>

        {/* Active Room / Days / Weather / Background / Ghost / Fog chips */}
        <div className="flex flex-wrap gap-1.5">
          {weather && (
            <button
              onClick={onWeatherTap}
              className="glass-pill flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-white transition hover:scale-105"
            >
              <span>{weather.emoji}</span>
              <span>{weather.tempC}°C</span>
              <span className="text-[10px] font-medium text-slate-300">{weather.label}</span>
            </button>
          )}
          {daysTogether !== null && (
            <button
              onClick={onOpenTimeline}
              className="glass-pill flex items-center gap-1 rounded-full border-pink-400/50 bg-pink-500/20 px-2.5 py-1 text-[11px] font-bold text-pink-100 transition hover:scale-105"
            >
              <span>💕</span>
              <span>第 {daysTogether} 天</span>
            </button>
          )}
          {nearestCountdown && (
            <button
              onClick={onOpenTimeline}
              className="glass-pill flex items-center gap-1 rounded-full border-amber-400/50 bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-100 transition hover:scale-105"
            >
              <span>{nearestCountdown.emoji}</span>
              <span>
                {nearestCountdown.title}{' '}
                {nearestCountdown.daysLeft === 0 ? '就在今天' : `还有${nearestCountdown.daysLeft}天`}
              </span>
            </button>
          )}
          {activeHangout && (
            <div className="glass-pill flex items-center gap-1 rounded-full border-orange-400/70 bg-gradient-to-r from-orange-500/35 to-rose-500/35 px-2.5 py-1 text-[11px] font-black text-amber-100 shadow-lg">
              <span>🔥</span>
              <span>
                与 {activeHangout.friendName} 同框{' '}
                {formatDuration((nowMs ?? Date.now()) - activeHangout.startedAtMs)}
              </span>
            </div>
          )}
          {syncConfig.enabled && syncConfig.transport !== 'off' && syncConfig.roomCode.trim() && (
            <button
              onClick={onOpenSettings}
              className="glass-pill flex items-center gap-1.5 rounded-full border-emerald-400/50 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 transition hover:scale-105"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>
                {syncConfig.transport === 'local-room' ? '双窗联机' : '云端房间'}{' '}
                {syncConfig.roomCode.trim()} · {realFriendCount}人在线
              </span>
            </button>
          )}
          {bgActive && (
            <button
              onClick={onOpenSettings}
              className="glass-pill flex items-center gap-1 rounded-full border-sky-400/50 bg-sky-500/20 px-2.5 py-1 text-[11px] font-semibold text-sky-100"
            >
              <Shield className="h-3 w-3 text-sky-300" />
              <span>后台守护中</span>
            </button>
          )}
          {privacyMode !== 'precise' && (
            <button
              onClick={onOpenPrivacy}
              className="glass-pill flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white transition hover:scale-105 active:scale-95"
              style={{ borderColor: `${privacyMeta.color}88` }}
            >
              <span>{privacyMeta.emoji}</span>
              <span>幽灵：{privacyMeta.shortLabel}</span>
            </button>
          )}
          {fogEnabled && (
            <div className="glass-pill flex items-center gap-1.5 rounded-full border-indigo-400/50 px-2.5 py-1 text-[11px] font-semibold text-indigo-100">
              <span>🌫️</span>
              <span>
                已探索 {fogStats.areaKm2.toFixed(2)} km² ({fogStats.cityPercent}%)
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Right Circular Action Buttons */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        <div className="flex items-center gap-1.5">
          <button
            onClick={onOpenPrivacy}
            title="隐私幽灵模式"
            className="glass-pill relative flex h-10 w-10 items-center justify-center rounded-full text-white transition hover:scale-105 active:scale-95"
            style={{
              borderColor: privacyMode === 'precise' ? undefined : `${privacyMeta.color}aa`,
              background:
                privacyMode === 'precise'
                  ? undefined
                  : `${privacyMeta.color}30`,
            }}
          >
            <Ghost className="h-5 w-5" style={{ color: privacyMode === 'precise' ? '#e2e8f0' : privacyMeta.color }} />
            <span
              className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-slate-900"
              style={{ backgroundColor: privacyMeta.color }}
            />
          </button>

          <button
            onClick={onToggleFog}
            title="足迹迷雾"
            className={`glass-pill flex h-10 w-10 items-center justify-center rounded-full transition hover:scale-105 active:scale-95 ${
              fogEnabled
                ? 'border-indigo-400/80 bg-indigo-500/40 text-indigo-100'
                : 'text-slate-100'
            }`}
          >
            <CloudFog className="h-5 w-5" />
          </button>

          <button
            onClick={onOpenSettings}
            title="联机、后台保活与设置"
            className="glass-pill flex h-10 w-10 items-center justify-center rounded-full text-slate-100 transition hover:scale-105 active:scale-95"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onCycleMapStyle}
            title="切换地图底图"
            className="glass-pill flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:scale-105 active:scale-95"
          >
            <Layers className="h-3.5 w-3.5 text-indigo-300" />
            <span>{styleMeta.emoji}</span>
            <span className="hidden sm:inline">{styleMeta.name}</span>
          </button>

          <button
            onClick={onTogglePitch3d}
            title={pitch3d ? '切换为 2D 垂直俯视（精确对照建筑）' : '切换为 3D 倾斜视角'}
            className={`glass-pill flex h-8 items-center justify-center rounded-full px-2.5 text-[11px] font-black transition hover:scale-105 active:scale-95 ${
              pitch3d ? 'text-indigo-200' : 'border-emerald-400/70 bg-emerald-500/30 text-emerald-100'
            }`}
          >
            {pitch3d ? '3D' : '2D'}
          </button>

          <button
            onClick={onToggleSound}
            title={soundMuted ? '开启音效' : '静音'}
            className="glass-pill flex h-8 w-8 items-center justify-center rounded-full text-slate-100 transition hover:scale-105 active:scale-95"
          >
            {soundMuted ? (
              <VolumeX className="h-4 w-4 text-slate-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-emerald-300" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
