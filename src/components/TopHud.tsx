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
  Shirt,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  CityPreset,
  ConnectionState,
  FogStats,
  MapStyleId,
  ShareStatus,
  SyncConfig,
  UserState,
  WeatherInfo,
} from '../types';
import { SHARE_STATUS_META } from '../utils/privacy';
import { formatDuration, formatSpeedLabel } from '../utils/coordTransform';

interface TopHudProps {
  city: CityPreset;
  user: UserState;
  shareStatus: ShareStatus;
  connectionState: ConnectionState;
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
  onOpenWardrobe: () => void;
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
  shareStatus,
  connectionState,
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
  onOpenWardrobe,
  onOpenSettings,
  onOpenTimeline,
  onWeatherTap,
}) => {
  const privacyMeta = SHARE_STATUS_META[shareStatus];
  const speedInfo = formatSpeedLabel(user.speedKmh);
  const styleMeta = MAP_STYLE_LABELS[mapStyle];
  const inRoom =
    syncConfig.enabled && syncConfig.transport !== 'off' && syncConfig.roomCode.trim().length > 0;
  const connDotColor =
    connectionState === 'connected'
      ? 'bg-emerald-500 animate-pulse'
      : connectionState === 'connecting' || connectionState === 'reconnecting'
        ? 'bg-amber-400 animate-pulse'
        : 'bg-rose-400';
  const connLabel =
    connectionState === 'connected'
      ? `${realFriendCount}人在线`
      : connectionState === 'connecting'
        ? '连接中'
        : connectionState === 'reconnecting'
          ? '重连中'
          : connectionState === 'offline'
            ? '离线'
            : connectionState === 'error'
              ? '连接失败'
              : '未连接';

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between gap-2 px-3 pt-safe">
      {/* Left clickable profile + live status pill */}
      <div className="pointer-events-auto flex flex-col gap-1.5">
        <button
          onClick={onOpenProfile}
          title="点击修改昵称与照片头像"
          className="aa-hud-pill flex items-center gap-2 rounded-full px-2.5 py-1.5 text-left hover:scale-[1.015] active:scale-95"
        >
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full p-[2px] shadow-sm"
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
          <div className="pr-1 leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="max-w-20 truncate text-sm font-extrabold tracking-tight">
                {user.name || 'ZenPop'}
              </span>
              <span className="aa-hud-chip-subtle rounded-full px-1.5 py-0.5 text-[10px] font-semibold">
                {city.name}
              </span>
            </div>
            <div className="aa-hud-muted flex items-center gap-1 text-[10px] tabular-nums">
              {user.gpsStatus === 'real' ? (
                <>
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  <span>真实 GPS</span>
                </>
              ) : isSimWalk ? (
                <>
                  <Navigation className="h-2.5 w-2.5 text-sky-500" />
                  <span className="font-semibold text-sky-500">漫游中</span>
                </>
              ) : (
                <>
                  <MapPin className="h-2.5 w-2.5 text-amber-500" />
                  <span>演示</span>
                </>
              )}
              <span className="opacity-45">·</span>
              <span>
                {user.placeName && user.placeName !== '实时在线'
                  ? `${user.placeEmoji} ${user.placeName}`
                  : `${speedInfo.emoji} ${user.speedKmh >= 1.2 ? `${user.speedKmh.toFixed(0)} km/h` : '静止'}`}
              </span>
              {user.battery !== null && (
                <>
                  <span className="opacity-45">·</span>
                  <span className="flex items-center gap-0.5">
                    {user.isCharging ? (
                      <BatteryCharging className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Battery
                        className={`h-3 w-3 ${user.battery <= 20 ? 'text-rose-500' : 'opacity-70'}`}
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
              className="aa-hud-pill flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums hover:scale-[1.03]"
            >
              <span>{weather.emoji}</span>
              <span>{weather.tempC}°C</span>
              <span className="aa-hud-muted text-[10px] font-medium">{weather.label}</span>
            </button>
          )}
          {daysTogether !== null && (
            <button
              onClick={onOpenTimeline}
              className="aa-hud-pill flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums hover:scale-[1.03]"
            >
              <span>💕</span>
              <span>第 {daysTogether} 天</span>
            </button>
          )}
          {nearestCountdown && (
            <button
              onClick={onOpenTimeline}
              className="aa-hud-pill flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums hover:scale-[1.03]"
            >
              <span>{nearestCountdown.emoji}</span>
              <span>
                {nearestCountdown.title}{' '}
                {nearestCountdown.daysLeft === 0 ? '就在今天' : `还有${nearestCountdown.daysLeft}天`}
              </span>
            </button>
          )}
          {activeHangout && (
            <div className="aa-hud-pill flex items-center gap-1 rounded-full border-amber-400/50 px-2.5 py-1 text-[11px] font-bold tabular-nums shadow-sm">
              <span>🔥</span>
              <span>
                与 {activeHangout.friendName} 同框{' '}
                {formatDuration((nowMs ?? Date.now()) - activeHangout.startedAtMs)}
              </span>
            </div>
          )}
          {inRoom && (
            <button
              onClick={onOpenSettings}
              className="aa-hud-pill flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums hover:scale-[1.03]"
            >
              <span className={`h-1.5 w-1.5 rounded-full ${connDotColor}`} />
              <span>
                {syncConfig.transport === 'local-room' ? '双窗' : '房间'}{' '}
                {syncConfig.roomCode.trim()} · {connLabel}
              </span>
            </button>
          )}
          {bgActive && shareStatus !== 'off' && (
            <button
              onClick={onOpenSettings}
              className="aa-hud-pill flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
            >
              <Shield className="h-3 w-3 text-sky-500" />
              <span>后台守护中</span>
            </button>
          )}
          {inRoom && shareStatus === 'off' ? (
            <button
              onClick={onOpenPrivacy}
              className="aa-hud-pill flex items-center gap-1.5 rounded-full border-slate-400/60 px-2.5 py-1 text-[11px] font-semibold hover:scale-[1.03] active:scale-95"
            >
              <span>🙈</span>
              <span>已暂停共享 · 点此开启</span>
            </button>
          ) : shareStatus !== 'precise' && shareStatus !== 'off' ? (
            <button
              onClick={onOpenPrivacy}
              className="aa-hud-pill flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold hover:scale-[1.03] active:scale-95"
              style={{ borderColor: `${privacyMeta.color}88` }}
            >
              <span>{privacyMeta.emoji}</span>
              <span>幽灵：{privacyMeta.shortLabel}</span>
            </button>
          ) : null}
          {fogEnabled && (
            <div className="aa-hud-pill aa-hud-active flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums">
              <span>🌫️</span>
              <span>
                已探索 {fogStats.areaKm2.toFixed(2)} km² ({fogStats.cityPercent}%)
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Right Circular Action Buttons */}
      <div className="pointer-events-auto flex flex-col items-end gap-1.5">
        <div className="flex items-center gap-1.5">
          <button
            onClick={onOpenPrivacy}
            title="位置共享与隐私模式"
            className="aa-hud-pill relative flex h-9 w-9 items-center justify-center rounded-full hover:scale-105 active:scale-95"
            style={{
              borderColor: shareStatus === 'precise' ? undefined : `${privacyMeta.color}aa`,
            }}
          >
            <Ghost className="h-[18px] w-[18px]" style={{ color: shareStatus === 'precise' ? undefined : privacyMeta.color }} />
            <span
              className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-slate-900"
              style={{ backgroundColor: privacyMeta.color }}
            />
          </button>

          <button
            onClick={onToggleFog}
            title="足迹迷雾"
            className={`aa-hud-pill flex h-9 w-9 items-center justify-center rounded-full hover:scale-105 active:scale-95 ${
              fogEnabled ? 'aa-hud-active' : ''
            }`}
          >
            <CloudFog className="h-[18px] w-[18px]" />
          </button>

          <button
            onClick={onOpenWardrobe}
            title="装扮、残影皮肤与 3D 地标"
            aria-label="装扮与氛围特效"
            className="aa-hud-pill flex h-9 w-9 items-center justify-center rounded-full hover:scale-105 active:scale-95"
          >
            <Shirt className="h-[18px] w-[18px]" />
          </button>

          <button
            onClick={onOpenSettings}
            title="联机、后台保活与设置"
            className="aa-hud-pill flex h-9 w-9 items-center justify-center rounded-full hover:scale-105 active:scale-95"
          >
            <Settings className="h-[18px] w-[18px]" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onCycleMapStyle}
            title="切换地图底图"
            className="aa-hud-pill flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold hover:scale-105 active:scale-95"
          >
            <Layers className="h-3.5 w-3.5 opacity-70" />
            <span>{styleMeta.emoji}</span>
            <span className="hidden sm:inline">{styleMeta.name}</span>
          </button>

          <button
            onClick={onTogglePitch3d}
            title={pitch3d ? '切换为 2D 垂直俯视（精确对照建筑）' : '切换为 3D 倾斜视角'}
            className={`aa-hud-pill flex h-8 items-center justify-center rounded-full px-2.5 text-[11px] font-bold hover:scale-105 active:scale-95 ${
              pitch3d ? '' : 'aa-hud-active'
            }`}
          >
            {pitch3d ? '3D' : '2D'}
          </button>

          <button
            onClick={onToggleSound}
            title={soundMuted ? '开启音效' : '静音'}
            className="aa-hud-pill flex h-8 w-8 items-center justify-center rounded-full hover:scale-105 active:scale-95"
          >
            {soundMuted ? (
              <VolumeX className="h-4 w-4 opacity-50" />
            ) : (
              <Volume2 className="h-4 w-4 text-emerald-500" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
