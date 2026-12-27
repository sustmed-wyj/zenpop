import React, { useRef, useState } from 'react';
import {
  Battery,
  Check,
  Cloud,
  Copy,
  Download,
  Link2,
  MapPin,
  Plus,
  RefreshCw,
  Shield,
  Smartphone,
  Trash2,
  Upload,
  UserCircle,
  X,
} from 'lucide-react';
import schemaSqlRaw from '../../supabase/schema.sql?raw';
import { APP_VERSION, DEFAULT_APK_URL } from '../services/updateService';
import type {
  BackgroundKeepAliveMode,
  BackgroundStatus,
  CityPreset,
  Friend,
  SavedPlace,
  SyncConfig,
  SyncTransport,
  UserState,
} from '../types';
import { CITY_PRESETS } from '../services/simulation';
import { getSyncStatus } from '../services/syncService';
import { formatDuration } from '../utils/coordTransform';
import { PLACE_PRESETS } from '../utils/places';
import { buildInviteUrl, decodeInviteCode, encodeInviteCode } from '../utils/invite';
import { buildIosShortcutGuide } from '../utils/iosShortcut';
import { getFeaturedLandmarks, type MapLandmark } from '../utils/landmarks';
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
import {
  KEEP_ALIVE_INTERVALS,
  openAndroidBatterySettings,
} from '../services/backgroundLocation';

interface SettingsModalProps {
  open: boolean;
  city: CityPreset;
  user: UserState;
  realFriends: Friend[];
  savedPlaces: SavedPlace[];
  useRealGps: boolean;
  gpsStatus: 'locating' | 'real' | 'sim' | 'denied';
  syncConfig: SyncConfig;
  bgStatus: BackgroundStatus;
  bgEnabled: boolean;
  bgMode: BackgroundKeepAliveMode;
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
  onToggleTrailEngineMode: (mode: 'v4' | 'v3' | 'v2') => void;
  onSelectTrailV3Scheme: (scheme: TrailV3SchemeId) => void;
  onSelectMotionSkinV4: (skin: MotionSkinV4Id) => void;
  onOpenGallery: () => void;
  onClose: () => void;
  onSelectCity: (city: CityPreset) => void;
  onToggleRealGps: (next: boolean) => void;
  onUpdateSyncConfig: (next: SyncConfig) => void;
  onToggleBgKeepAlive: (next: boolean) => void;
  onChangeBgMode: (mode: BackgroundKeepAliveMode) => void;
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
  onOpenTrailLab: () => void;
  onFlyToLandmark: (landmark: MapLandmark) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => void;
  onCheckUpdate: () => Promise<void>;
  checkingUpdate: boolean;
  updateStatusText: string | null;
  onRemovePeer: (userId: string) => void;
  onAddSavedPlace: (name: string, emoji: string) => void;
  onDeleteSavedPlace: (id: string) => void;
  onOpenProfile: () => void;
  onToast: (msg: string) => void;
}

type TabId = 'sync' | 'keepalive' | 'map';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  city,
  user,
  realFriends,
  savedPlaces,
  useRealGps,
  gpsStatus,
  syncConfig,
  bgStatus,
  bgEnabled,
  bgMode,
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
  onToggleTrailEngineMode,
  onSelectTrailV3Scheme,
  onSelectMotionSkinV4,
  onOpenGallery,
  onClose,
  onSelectCity,
  onToggleRealGps,
  onUpdateSyncConfig,
  onToggleBgKeepAlive,
  onChangeBgMode,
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
  onOpenTrailLab,
  onFlyToLandmark,
  onExportBackup,
  onImportBackup,
  onCheckUpdate,
  checkingUpdate,
  updateStatusText,
  onRemovePeer,
  onAddSavedPlace,
  onDeleteSavedPlace,
  onOpenProfile,
  onToast,
}) => {
  const [tab, setTab] = useState<TabId>('sync');
  const [joinInput, setJoinInput] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [customPlaceName, setCustomPlaceName] = useState('');
  const [customPlaceEmoji, setCustomPlaceEmoji] = useState('📍');
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const syncStatus = getSyncStatus(syncConfig);
  const iosGuide = buildIosShortcutGuide(syncConfig, user);
  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  const canGenerateInvite =
    syncConfig.enabled &&
    syncConfig.transport !== 'off' &&
    syncConfig.roomCode.trim().length > 0 &&
    (syncConfig.transport === 'local-room' ||
      (syncConfig.supabaseUrl.trim().length > 0 &&
        syncConfig.supabaseAnonKey.trim().length > 0));

  const setTransport = (transport: SyncTransport) => {
    const enabled = transport !== 'off';
    onUpdateSyncConfig({
      ...syncConfig,
      transport,
      enabled,
      showDemoFriends:
        enabled && syncConfig.transport === 'off'
          ? false
          : syncConfig.showDemoFriends,
      roomCode:
        enabled && !syncConfig.roomCode.trim()
          ? 'love520'
          : syncConfig.roomCode,
    });
  };

  const copyText = async (key: string, text: string, toastMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onToast(toastMsg);
      window.setTimeout(() => {
        setCopiedKey((cur) => (cur === key ? null : cur));
      }, 2000);
    } catch {
      onToast('复制失败，请手动选中复制');
    }
  };

  const handleCopyInviteCode = () => {
    if (!canGenerateInvite || syncConfig.transport === 'off') return;
    const code = encodeInviteCode({
      transport: syncConfig.transport,
      roomCode: syncConfig.roomCode.trim(),
      supabaseUrl: syncConfig.supabaseUrl.trim(),
      supabaseAnonKey: syncConfig.supabaseAnonKey.trim(),
    });
    copyText('code', code, '已复制情侣口令！发给另一半粘贴到「加入」框即可 💕');
  };

  const handleCopyInviteUrl = () => {
    if (!canGenerateInvite || syncConfig.transport === 'off') return;
    const url = buildInviteUrl({
      transport: syncConfig.transport,
      roomCode: syncConfig.roomCode.trim(),
      supabaseUrl: syncConfig.supabaseUrl.trim(),
      supabaseAnonKey: syncConfig.supabaseAnonKey.trim(),
    });
    copyText('url', url, '已复制邀请链接！发给对方打开即可加入 💕');
  };

  const handleJoinByInvite = () => {
    const decoded = decodeInviteCode(joinInput);
    if (!decoded) {
      onToast('口令或链接格式无效，请检查后重试');
      return;
    }
    onUpdateSyncConfig({
      ...syncConfig,
      enabled: true,
      transport: decoded.transport,
      roomCode: decoded.roomCode,
      supabaseUrl: decoded.supabaseUrl ?? syncConfig.supabaseUrl,
      supabaseAnonKey: decoded.supabaseAnonKey ?? syncConfig.supabaseAnonKey,
      showDemoFriends: false,
    });
    setJoinInput('');
    onToast(`已加入房间「${decoded.roomCode}」🎉`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:items-center">
      <div className="zen-pop-in glass-card max-h-[88vh] w-full max-w-md overflow-y-auto rounded-3xl p-5 text-white no-scrollbar">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-black">设置 · 联机与后台保活</h2>
            <p className="text-[11px] text-slate-400">情侣实时互通 · 息屏守护 · 城市定位</p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="mt-4 grid grid-cols-3 gap-1 rounded-2xl bg-slate-950/60 p-1">
          {(
            [
              { id: 'sync', label: '💑 情侣联机' },
              { id: 'keepalive', label: '🔋 后台保活' },
              { id: 'map', label: '📍 城市定位' },
            ] as Array<{ id: TabId; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-gradient-to-r from-indigo-500 to-pink-500 text-white shadow'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: Real-Time Bidirectional Sync */}
        {tab === 'sync' && (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'off', label: '关闭联机', sub: '单机演示' },
                  { id: 'local-room', label: '双窗口体验', sub: '免注册秒测' },
                  { id: 'supabase', label: '云端互通', sub: '双手机真机' },
                ] as Array<{ id: SyncTransport; label: string; sub: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setTransport(opt.id)}
                  className={`rounded-2xl border p-2.5 text-center transition ${
                    syncConfig.transport === opt.id
                      ? 'border-pink-400 bg-pink-500/20 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <div className="text-xs font-black">{opt.label}</div>
                  <div className="mt-0.5 text-[10px] opacity-75">{opt.sub}</div>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 rounded-2xl bg-white/5 px-3 py-2 text-[11px] text-slate-200">
              <Cloud className="h-4 w-4 shrink-0 text-sky-300" />
              <span>{syncStatus.message}</span>
            </div>

            {syncConfig.transport !== 'off' && (
              <div className="space-y-2.5 rounded-2xl border border-white/10 bg-white/5 p-3">
                <div>
                  <label className="mb-1 block text-[10px] font-bold text-slate-400">
                    你们的专属房间暗号
                  </label>
                  <input
                    type="text"
                    placeholder="例如：love520"
                    value={syncConfig.roomCode}
                    onChange={(e) =>
                      onUpdateSyncConfig({ ...syncConfig, roomCode: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-xs font-bold text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
                  />
                </div>

                {syncConfig.transport === 'supabase' && (
                  <>
                    <input
                      type="text"
                      placeholder="Supabase Project URL (https://xxx.supabase.co)"
                      value={syncConfig.supabaseUrl}
                      onChange={(e) =>
                        onUpdateSyncConfig({ ...syncConfig, supabaseUrl: e.target.value })
                      }
                      className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                    />
                    <input
                      type="password"
                      placeholder="Supabase Anon Public Key"
                      value={syncConfig.supabaseAnonKey}
                      onChange={(e) =>
                        onUpdateSyncConfig({ ...syncConfig, supabaseAnonKey: e.target.value })
                      }
                      className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                    />
                    <p className="text-[10px] text-slate-400">
                      建表脚本见项目 <code className="text-indigo-300">supabase/schema.sql</code>（免费档 0 元，两人用绰绰有余）。
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          'schema',
                          schemaSqlRaw,
                          '已复制最新建表 SQL！粘到 Supabase SQL Editor 点 Run 即可升级离线历史表',
                        )
                      }
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-400/35 bg-indigo-500/20 py-2 text-[11px] font-bold text-indigo-100 hover:bg-indigo-500/35"
                    >
                      {copiedKey === 'schema' ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedKey === 'schema' ? '已复制最新建表 SQL' : '复制最新建表 SQL'}</span>
                    </button>
                  </>
                )}

                {syncConfig.transport === 'local-room' && (
                  <p className="text-[10px] text-sky-200/90">
                    💡 复制下方链接到<strong>另一个浏览器标签页</strong>打开，两边就能立刻互相看见移动、头像、气泡和表情轰炸，无需注册任何账号！
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleCopyInviteCode}
                    disabled={!canGenerateInvite}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-purple-500 py-2.5 text-xs font-black text-white shadow disabled:opacity-40"
                  >
                    {copiedKey === 'code' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedKey === 'code' ? '已复制口令' : '复制情侣口令'}</span>
                  </button>
                  <button
                    onClick={handleCopyInviteUrl}
                    disabled={!canGenerateInvite}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 py-2.5 text-xs font-bold text-white hover:bg-white/20 disabled:opacity-40"
                  >
                    {copiedKey === 'url' ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                    <span>{copiedKey === 'url' ? '已复制链接' : '复制邀请链接'}</span>
                  </button>
                </div>

                {isLocalhost && syncConfig.transport === 'supabase' && (
                  <p className="text-[10px] text-amber-200/90">
                    ⚠️ 当前为本机地址，跨手机请发<strong>「复制情侣口令」</strong>（对方在已部署的 HTTPS 网址或安卓 APK 里粘贴加入）。
                  </p>
                )}
              </div>
            )}

            {/* Toggle Demo Friends */}
            <div className="flex items-center justify-between rounded-2xl bg-white/5 px-3 py-2.5">
              <div>
                <div className="text-xs font-bold text-white">显示演示假人好友</div>
                <div className="text-[10px] text-slate-400">
                  和女朋友联机时可关闭，地图上只留你们俩 💕
                </div>
              </div>
              <button
                onClick={() =>
                  onUpdateSyncConfig({
                    ...syncConfig,
                    showDemoFriends: !syncConfig.showDemoFriends,
                  })
                }
                className={`h-7 w-12 shrink-0 rounded-full p-1 transition ${
                  syncConfig.showDemoFriends ? 'bg-indigo-500' : 'bg-white/20'
                }`}
              >
                <div
                  className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    syncConfig.showDemoFriends ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Room Member Cleanup */}
            {syncConfig.enabled && syncConfig.transport !== 'off' && (
              <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-slate-200">
                  <span>房间成员管理（一键清理残余设备）</span>
                  <span className="text-[10px] font-semibold text-slate-400">
                    {realFriends.length} 个其他设备
                  </span>
                </div>
                {realFriends.length === 0 ? (
                  <p className="text-[10px] text-slate-400">暂无其他设备记录</p>
                ) : (
                  <div className="space-y-1.5">
                    {realFriends.map((rf) => (
                      <div
                        key={rf.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/60 px-2.5 py-2"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-800 text-base">
                            {rf.avatarUrl ? (
                              <img src={rf.avatarUrl} alt="" className="h-full w-full object-cover" />
                            ) : (
                              rf.emoji
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-white">{rf.name}</div>
                            <div className="truncate text-[10px] text-slate-400">
                              {rf.isOnline === false
                                ? `离线 · ${formatDuration(Date.now() - rf.lastUpdatedMs)}前`
                                : '在线'}
                              {' · '}
                              {rf.battery === null ? '🍎 iOS' : `${rf.battery}%`}
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => onRemovePeer(rf.id)}
                          className="flex shrink-0 items-center gap-1 rounded-lg bg-rose-500/20 px-2 py-1 text-[10px] font-bold text-rose-200 hover:bg-rose-500/35"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>移除</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Paste Invite Box */}
            <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-slate-200">
                <Link2 className="h-3.5 w-3.5 text-pink-300" />
                <span>收到对方的邀请链接/口令？</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="粘贴链接或 ZENPOP:... 口令"
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value)}
                  className="flex-1 rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
                />
                <button
                  onClick={handleJoinByInvite}
                  disabled={!joinInput.trim()}
                  className="rounded-xl bg-white/15 px-3 py-2 text-xs font-bold text-white hover:bg-white/25 disabled:opacity-40"
                >
                  加入
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Android Background Keep-Alive */}
        {tab === 'keepalive' && (
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl border border-sky-400/25 bg-sky-500/10 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-sky-300" />
                  <div>
                    <div className="text-xs font-black text-white">
                      后台息屏持续定位守护
                    </div>
                    <div className="text-[10px] text-sky-200/80">
                      {bgStatus.supportedNative
                        ? bgEnabled
                          ? '原生 Android 前台定位服务已开启（免 GMS）'
                          : '点击开启以在锁屏后继续上报位置'
                        : bgEnabled
                          ? bgStatus.wakeLockActive
                            ? '网页防休眠常亮已开启（装 APK 后支持真息屏后台）'
                            : '已开启守护状态（浏览器锁屏后会暂停定位）'
                          : '网页预览模式支持屏幕常亮；Android APK 支持息屏常驻定位'}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => onToggleBgKeepAlive(!bgEnabled)}
                  className={`h-7 w-12 shrink-0 rounded-full p-1 transition ${
                    bgEnabled ? 'bg-sky-500' : 'bg-white/20'
                  }`}
                >
                  <div
                    className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      bgEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-bold text-slate-200">定位上报频率</div>
              <div className="grid grid-cols-3 gap-2">
                {(['saver', 'balanced', 'precise'] as BackgroundKeepAliveMode[]).map((m) => {
                  const info = KEEP_ALIVE_INTERVALS[m];
                  return (
                    <button
                      key={m}
                      onClick={() => onChangeBgMode(m)}
                      className={`rounded-2xl border p-2.5 text-center transition ${
                        bgMode === m
                          ? 'border-sky-400 bg-sky-500/20 text-white'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <div className="text-xs font-black">{info.label}</div>
                      <div className="mt-0.5 text-[10px] text-slate-300">{info.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {bgStatus.supportedNative && (
              <button
                onClick={openAndroidBatterySettings}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-amber-400/40 bg-amber-500/20 py-2.5 text-xs font-bold text-amber-100 hover:bg-amber-500/30"
              >
                <Battery className="h-4 w-4" />
                <span>
                  {bgStatus.ignoringBatteryOptimizations
                    ? '已加入电池优化白名单 ✓'
                    : '打开电池白名单设置（防止杀后台）'}
                </span>
              </button>
            )}

            <div className="rounded-2xl bg-white/5 p-3 text-[11px] leading-relaxed text-slate-300">
              <div className="mb-1 flex items-center gap-1.5 font-bold text-white">
                <Smartphone className="h-3.5 w-3.5 text-indigo-300" />
                <span>国产安卓手机防杀后台小贴士</span>
              </div>
              <ul className="list-disc space-y-1 pl-4 text-[10px] text-slate-300/90">
                <li><strong>权限选择：</strong>定位权限务必选「始终允许」，否则锁屏后系统会切断定位。</li>
                <li><strong>小米 / Redmi：</strong>应用详情 → 省电策略 → 选「无限制」，并打开「自启动」。</li>
                <li><strong>华为 / 荣耀：</strong>设置 → 应用启动管理 → 关闭自动管理，全开三项开关。</li>
                <li><strong>OPPO / vivo：</strong>在最近任务界面下拉锁定 ZenPop 卡片，耗电管理选「允许后台高耗电」。</li>
              </ul>
            </div>

            {/* iPhone Shortcuts Background Upload Card */}
            <div className="rounded-2xl border border-pink-400/30 bg-pink-500/10 p-3 text-[11px] text-slate-200">
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-black text-pink-100">
                  <span>🍎</span>
                  <span>苹果 iPhone 后台自动上报（快捷指令）</span>
                </div>
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-bold text-pink-100">
                  免越狱 · 0 元
                </span>
              </div>
              <ol className="list-decimal space-y-1 pl-4 text-[10px] leading-relaxed text-slate-200/90">
                <li>iPhone Safari 打开已部署网址 → 分享 → <strong>「添加到主屏幕」</strong>。</li>
                <li>打开自带 <strong>「快捷指令 → 自动化」</strong>，选“到达/离开某地”或“充电时”触发。</li>
                <li>添加动作：<code>获取当前位置</code> → <code>获取电池状态</code> → <code>获取 URL 内容（POST / JSON）</code>。</li>
              </ol>

              {iosGuide.ready ? (
                <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() => copyText('ios-url', iosGuide.endpointUrl, '已复制上报 URL ✅')}
                    className="flex items-center justify-center gap-1 rounded-xl bg-white/15 py-2 text-[10px] font-bold text-white hover:bg-white/25"
                  >
                    {copiedKey === 'ios-url' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>复制 URL</span>
                  </button>
                  <button
                    onClick={() => copyText('ios-key', iosGuide.headers.apikey, '已复制 Anon Key ✅')}
                    className="flex items-center justify-center gap-1 rounded-xl bg-white/15 py-2 text-[10px] font-bold text-white hover:bg-white/25"
                  >
                    {copiedKey === 'ios-key' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>复制 Key</span>
                  </button>
                  <button
                    onClick={() => copyText('ios-json', iosGuide.jsonTemplate, '已复制 JSON 模板 ✅')}
                    className="flex items-center justify-center gap-1 rounded-xl bg-pink-500/35 py-2 text-[10px] font-bold text-white hover:bg-pink-500/50"
                  >
                    {copiedKey === 'ios-json' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>JSON 模板</span>
                  </button>
                </div>
              ) : (
                <p className="mt-2 rounded-xl bg-slate-950/50 px-2.5 py-2 text-[10px] text-amber-200/90">
                  先在「💑 情侣联机 → 云端互通」填好 Supabase URL、Anon Key 和房间暗号，这里会自动生成专属快捷指令参数。
                </p>
              )}
            </div>

            {/* Backup & Version Check Card */}
            <div className="space-y-2.5 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-[11px] text-slate-200">
              <div className="flex items-center justify-between">
                <div className="font-black text-emerald-100">
                  💾 回忆数据备份与版本更新
                </div>
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-emerald-100">
                  v{APP_VERSION}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onExportBackup}
                  className="flex items-center justify-center gap-1 rounded-xl bg-white/15 py-2 text-[11px] font-bold text-white hover:bg-white/25"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-300" />
                  <span>导出回忆备份</span>
                </button>
                <button
                  type="button"
                  onClick={() => backupFileInputRef.current?.click()}
                  className="flex items-center justify-center gap-1 rounded-xl bg-white/15 py-2 text-[11px] font-bold text-white hover:bg-white/25"
                >
                  <Upload className="h-3.5 w-3.5 text-sky-300" />
                  <span>导入恢复备份</span>
                </button>
                <input
                  ref={backupFileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        onImportBackup(reader.result);
                      }
                    };
                    reader.readAsText(file);
                    e.target.value = '';
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={checkingUpdate}
                  onClick={() => {
                    onCheckUpdate().catch(() => undefined);
                  }}
                  className="flex items-center justify-center gap-1 rounded-xl bg-emerald-500/35 py-2 text-[11px] font-bold text-white hover:bg-emerald-500/50 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
                  <span>{checkingUpdate ? '检查中…' : '检查新版本'}</span>
                </button>
                <a
                  href={DEFAULT_APK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1 rounded-xl border border-white/20 bg-white/10 py-2 text-[11px] font-bold text-white hover:bg-white/20"
                >
                  <Download className="h-3.5 w-3.5 text-pink-300" />
                  <span>下载最新 APK</span>
                </a>
              </div>

              {updateStatusText && (
                <div className="rounded-xl bg-slate-950/55 px-2.5 py-1.5 text-[10px] text-emerald-100">
                  {updateStatusText}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: City, GPS & Profile */}
        {tab === 'map' && (
          <div className="mt-4 space-y-3">
            <button
              onClick={() => {
                onClose();
                onOpenProfile();
              }}
              className="flex w-full items-center justify-between rounded-2xl border border-pink-400/30 bg-pink-500/15 px-3 py-2.5 text-left hover:bg-pink-500/25"
            >
              <div className="flex items-center gap-2">
                <UserCircle className="h-5 w-5 text-pink-300" />
                <div>
                  <div className="text-xs font-bold text-white">修改我的头像、昵称与光环</div>
                  <div className="text-[10px] text-pink-100/80">支持上传照片自动裁剪压缩</div>
                </div>
              </div>
              <span className="text-xs font-bold text-pink-200">去编辑 →</span>
            </button>

            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-200">
                <MapPin className="h-4 w-4 text-indigo-400" />
                <span>切换体验城市（未开真实 GPS 时使用）</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {CITY_PRESETS.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => onSelectCity(c)}
                    className={`rounded-xl border py-2 text-xs font-bold transition ${
                      c.id === city.id
                        ? 'border-indigo-400 bg-indigo-500/30 text-white'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Featured Universities & Iconic Landmarks Quick Fly-To */}
            <div className="rounded-2xl border border-fuchsia-400/25 bg-fuchsia-500/10 p-3">
              <div className="mb-1.5 text-xs font-black text-fuchsia-100">
                🎓 专属高校 & 经典地标直达
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {getFeaturedLandmarks().map((lm) => (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => {
                      onFlyToLandmark(lm);
                      onClose();
                    }}
                    className="flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-2.5 py-2 text-left text-[11px] font-bold text-white hover:bg-fuchsia-500/30"
                  >
                    <span>{lm.kind === 'university' ? '🎓' : '🗼'}</span>
                    <span className="truncate">{lm.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white/5 p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-white">使用设备真实 GPS 定位</div>
                  <div className="text-[10px] text-slate-400">
                    {gpsStatus === 'real'
                      ? '已获取真实 GPS 坐标，并自动进行国内 GCJ-02 纠偏'
                      : gpsStatus === 'denied'
                        ? '未授予位置权限，已自动回退到模拟演示坐标'
                        : '关闭时使用模拟坐标，便于电脑上体验漫步与联机'}
                  </div>
                </div>
                <button
                  onClick={() => onToggleRealGps(!useRealGps)}
                  className={`h-7 w-12 shrink-0 rounded-full p-1 transition ${
                    useRealGps ? 'bg-emerald-500' : 'bg-white/20'
                  }`}
                >
                  <div
                    className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      useRealGps ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Saved Places Naming */}
            <div className="rounded-2xl border border-indigo-400/25 bg-indigo-500/10 p-3">
              <div className="mb-1 text-xs font-black text-indigo-100">
                🏷️ 常用地点命名（自动识别在家 / 公司）
              </div>
              <p className="mb-2 text-[10px] text-slate-300/90">
                将当前位置设为常用地点（范围 120 米），到达时对方地图会自动显示「🏠 家」与真实停留时长。
              </p>

              <div className="flex flex-wrap gap-1.5">
                {PLACE_PRESETS.slice(0, 3).map((p) => (
                  <button
                    key={p.name}
                    onClick={() => onAddSavedPlace(p.name, p.emoji)}
                    className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-500/35"
                  >
                    设当前为 {p.emoji} {p.name}
                  </button>
                ))}
              </div>

              <div className="mt-2.5 flex gap-1.5">
                <select
                  value={customPlaceEmoji}
                  onChange={(e) => setCustomPlaceEmoji(e.target.value)}
                  className="rounded-xl border border-white/10 bg-slate-950/60 px-2 py-1.5 text-sm text-white focus:outline-none"
                >
                  {['📍', '🏠', '💼', '🏫', '☕', '🏋️', '❤️'].map((em) => (
                    <option key={em} value={em}>
                      {em}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  maxLength={10}
                  placeholder="自定义地点名"
                  value={customPlaceName}
                  onChange={(e) => setCustomPlaceName(e.target.value)}
                  className="flex-1 rounded-xl border border-white/10 bg-slate-950/60 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
                <button
                  onClick={() => {
                    const clean = customPlaceName.trim();
                    if (!clean) return;
                    onAddSavedPlace(clean, customPlaceEmoji);
                    setCustomPlaceName('');
                  }}
                  disabled={!customPlaceName.trim()}
                  className="flex items-center gap-1 rounded-xl bg-indigo-500 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>添加</span>
                </button>
              </div>

              {savedPlaces.length > 0 && (
                <div className="mt-2.5 space-y-1.5">
                  {savedPlaces.map((sp) => (
                    <div
                      key={sp.id}
                      className="flex items-center justify-between rounded-xl bg-slate-950/55 px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-semibold text-white">
                        {sp.emoji} {sp.name}
                      </span>
                      <button
                        onClick={() => onDeleteSavedPlace(sp.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200"
                        title="删除地点"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Interactive & Atmosphere Features */}
            <div className="space-y-2 rounded-2xl border border-pink-400/25 bg-pink-500/10 p-3">
              <div className="text-xs font-black text-pink-100">
                ✨ 互动与氛围特效
              </div>

              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-white">📱 摇一摇感应（碰一碰 / 隔空想你）</div>
                  <div className="text-[10px] text-slate-300/90">
                    在 100m 内触发见面碰一碰，异地发送隔空想你
                  </div>
                </div>
                <button
                  type="button"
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

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white">🏛️ 3D 建筑印象地标（全国 33 座全升级）</div>
                    <div className="text-[10px] text-slate-300/90">
                      微缩结构 × 北欧极简 × 四时印象光影 · 远距自动回退 2D 图标
                    </div>
                  </div>
                  <button
                    type="button"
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

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenLandmarkLab();
                    }}
                    className="rounded-xl border border-[#dfd3be]/45 bg-[#dfd3be]/18 py-2 text-[10px] font-bold text-[#f4f1ea] hover:bg-[#dfd3be]/28"
                  >
                    3D 地标展览馆（33 座）→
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
                          artId: p.city === '上海' ? 'oriental_pearl' : p.city === '广州' ? 'canton_tower' : p.city === '北京' ? 'cctv_hq' : 'pingan_fc',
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

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white">✨ 移动残影个性皮肤</div>
                    <div className="text-[10px] text-slate-300/90">
                      {trailEngineMode === 'v4'
                        ? 'V4 离散残影 · 短小、散乱、灵动、无连线'
                        : trailEngineMode === 'v3'
                          ? 'V3.0 旧版连续丝带（对照模式）'
                          : 'V2.0 旧版薄膜干涉（对照模式）'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleRainbowTrails(!rainbowTrailsEnabled)}
                    className={`h-7 w-12 shrink-0 rounded-full p-1 transition ${
                      rainbowTrailsEnabled
                        ? 'bg-[#8f84d6]'
                        : 'bg-white/20'
                    }`}
                  >
                    <div
                      className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        rainbowTrailsEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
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

                {trailEngineMode === 'v4' ? (
                  <div className="grid grid-cols-2 gap-1.5">
                    {MOTION_SKIN_V4_META.map((m) => {
                      const active = motionSkinV4 === m.id;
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
                ) : trailEngineMode === 'v3' ? (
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
                ) : (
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

                <div className="grid grid-cols-2 gap-1.5">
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
                    className="rounded-xl border border-[#dfd3be]/45 bg-[#dfd3be]/18 py-2 text-[10px] font-bold text-[#f4f1ea] hover:bg-[#dfd3be]/28"
                  >
                    全局视觉对比画廊 →
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
