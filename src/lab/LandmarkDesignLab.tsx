import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import {
  ArrowLeft,
  Columns3,
  Compass,
  Maximize2,
  Moon,
  Pause,
  Play,
  RotateCw,
  Sun,
} from 'lucide-react';
import type { MapStyleId } from '../types';
import { toMapCoord } from '../utils/coordTransform';
import { MAP_LANDMARKS, renderLandmarkSvg } from '../utils/landmarks';
import { buildMapStyleSpec } from '../components/ZenMap';
import {
  ARCH_STYLE_META,
  type ArchitecturalAsset,
  type ArchLandmarkCategory,
  type ArchLodTier,
  type ArchStyleId,
  type ArchTimeOfDay,
} from '../landmarks3d/types';
import {
  ARCHITECTURAL_ASSETS,
  CITY_SKYLINE_PRESETS,
  getCategoryLabel,
  measureAssetMeshStats,
} from '../landmarks3d/registry';
import { ArchitecturalLandmarkLayer, selectArchLod } from '../landmarks3d/customLayer';

interface LandmarkDesignLabProps {
  currentStyle: ArchStyleId;
  onApplyStyle: (style: ArchStyleId) => void;
  onExit: () => void;
}

interface CameraState {
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
}

interface CameraPreset {
  id: string;
  label: string;
  zoom: number;
  pitch: number;
  bearing: number;
  forwardMeters: number;
}

function offsetAlongBearing(
  coord: { lat: number; lng: number },
  bearingDeg: number,
  forwardMeters: number,
): { lat: number; lng: number } {
  const b = (bearingDeg * Math.PI) / 180;
  const latRad = (coord.lat * Math.PI) / 180;
  const dLat = (forwardMeters * Math.cos(b)) / 111320;
  const dLng = (forwardMeters * Math.sin(b)) / (111320 * Math.cos(latRad));
  return { lat: coord.lat + dLat, lng: coord.lng + dLng };
}

const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'hero', label: '经典全景', zoom: 14.85, pitch: 56, bearing: -28, forwardMeters: 220 },
  { id: 'crown', label: '塔冠特写', zoom: 15.4, pitch: 62, bearing: -36, forwardMeters: 420 },
  { id: 'near', label: '基座近景', zoom: 16.4, pitch: 58, bearing: -34, forwardMeters: 40 },
  { id: 'mid', label: '中距天际', zoom: 13.7, pitch: 48, bearing: -22, forwardMeters: 200 },
  { id: 'far', label: '远距回退', zoom: 10.6, pitch: 35, bearing: -15, forwardMeters: 160 },
];

const TOD_OPTIONS: Array<{ id: ArchTimeOfDay; label: string }> = [
  { id: 'dawn', label: '清晨' },
  { id: 'day', label: '白天' },
  { id: 'dusk', label: '黄昏' },
  { id: 'night', label: '夜晚' },
];

type CityFilterId = 'all' | '上海' | '深圳' | '广州' | '北京' | 'other' | 'uni';

const CITY_FILTERS: Array<{ id: CityFilterId; label: string }> = [
  { id: 'all', label: '全部' },
  { id: '上海', label: '上海' },
  { id: '深圳', label: '深圳' },
  { id: '广州', label: '广州' },
  { id: '北京', label: '北京' },
  { id: 'other', label: '其他城市' },
  { id: 'uni', label: '高校' },
];

const CATEGORY_FILTERS: Array<{ id: 'all' | ArchLandmarkCategory; label: string }> = [
  { id: 'all', label: '全部类型' },
  { id: 'supertall', label: '摩天大楼' },
  { id: 'tower', label: '高塔/雕塑' },
  { id: 'cultural', label: '历史文化' },
  { id: 'civic', label: '公建地标' },
  { id: 'university', label: '高校建筑' },
];

interface SyncMapViewportProps {
  styleId: ArchStyleId;
  timeOfDay: ArchTimeOfDay;
  mapStyle: MapStyleId;
  initialCamera: CameraState;
  label: string;
  composition: string;
  selected?: boolean;
  onSelect?: () => void;
  onRegisterMap: (styleId: ArchStyleId, map: maplibregl.Map | null) => void;
  onCameraMove: (sourceStyleId: ArchStyleId, cam: CameraState) => void;
}

const SyncMapViewport: React.FC<SyncMapViewportProps> = ({
  styleId,
  timeOfDay,
  mapStyle,
  initialCamera,
  label,
  composition,
  selected = false,
  onSelect,
  onRegisterMap,
  onCameraMove,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const layerRef = useRef<ArchitecturalLandmarkLayer | null>(null);
  const appliedMapStyleRef = useRef<MapStyleId>(mapStyle);
  const [contextLost, setContextLost] = useState(false);

  const latestRef = useRef({ styleId, timeOfDay, mapStyle, onCameraMove });
  latestRef.current = { styleId, timeOfDay, mapStyle, onCameraMove };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const map = new maplibregl.Map({
      container: el,
      style: buildMapStyleSpec(latestRef.current.mapStyle),
      center: initialCamera.center,
      zoom: initialCamera.zoom,
      pitch: initialCamera.pitch,
      bearing: initialCamera.bearing,
      maxPitch: 75,
      maxZoom: 18,
      minZoom: 9.5,
      attributionControl: false,
      canvasContextAttributes: { antialias: true },
    });
    mapRef.current = map;
    appliedMapStyleRef.current = latestRef.current.mapStyle;

    const layer = new ArchitecturalLandmarkLayer(ARCHITECTURAL_ASSETS, {
      styleId: latestRef.current.styleId,
      lightingId: latestRef.current.timeOfDay,
      mapStyle: latestRef.current.mapStyle,
      visible: true,
    });
    layerRef.current = layer;

    const attachLayer = () => {
      if (!map.getLayer(layer.id)) {
        try {
          map.addLayer(layer);
        } catch {
          // Style may still be initializing
        }
      }
      layer.updateConfig({
        styleId: latestRef.current.styleId,
        lightingId: latestRef.current.timeOfDay,
        mapStyle: latestRef.current.mapStyle,
        visible: true,
      });
    };

    map.on('load', attachLayer);
    map.on('style.load', attachLayer);
    map.on('webglcontextlost', () => setContextLost(true));
    map.on('webglcontextrestored', () => setContextLost(false));

    map.on('move', () => {
      const c = map.getCenter();
      latestRef.current.onCameraMove(latestRef.current.styleId, {
        center: [c.lng, c.lat],
        zoom: map.getZoom(),
        pitch: map.getPitch(),
        bearing: map.getBearing(),
      });
    });

    onRegisterMap(styleId, map);

    return () => {
      onRegisterMap(styleId, null);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [styleId]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.updateConfig({ styleId, lightingId: timeOfDay, mapStyle, visible: true });

    if (appliedMapStyleRef.current !== mapStyle) {
      appliedMapStyleRef.current = mapStyle;
      const curCenter = map.getCenter();
      map.setStyle(buildMapStyleSpec(mapStyle));
      map.setCenter(curCenter);
    } else {
      map.triggerRepaint();
    }
  }, [styleId, timeOfDay, mapStyle]);

  const wrapperClass =
    mapStyle === 'amap-dark'
      ? 'zen-map-dark'
      : mapStyle === 'amap-vivid'
        ? 'zen-map-vivid'
        : '';

  const atmosphereOverlay =
    timeOfDay === 'dusk'
      ? 'linear-gradient(180deg, rgba(84, 72, 126, 0.32) 0%, rgba(168, 114, 92, 0.18) 55%, rgba(28, 32, 54, 0.24) 100%)'
      : timeOfDay === 'dawn'
        ? 'linear-gradient(180deg, rgba(164, 178, 212, 0.24) 0%, rgba(242, 206, 186, 0.14) 60%, rgba(110, 120, 148, 0.12) 100%)'
        : 'none';

  return (
    <div
      onClick={onSelect}
      className={`relative h-full w-full overflow-hidden rounded-2xl border transition ${wrapperClass} ${
        selected
          ? 'border-[#d6c9b4]/90 ring-1 ring-[#d6c9b4]/50'
          : 'border-white/12 hover:border-white/25'
      }`}
    >
      <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      {atmosphereOverlay !== 'none' && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: atmosphereOverlay, mixBlendMode: 'soft-light' }}
        />
      )}
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 text-xs text-slate-300">
          WebGL 上下文恢复中…
        </div>
      )}
      <div className="pointer-events-none absolute left-2.5 top-2.5 z-[6] rounded-xl border border-white/15 bg-slate-950/80 px-2.5 py-1 text-white backdrop-blur-md">
        <div className="text-[11px] font-bold">{label}</div>
        <div className="text-[9px] text-slate-300">{composition}</div>
      </div>
    </div>
  );
};

export const LandmarkDesignLab: React.FC<LandmarkDesignLabProps> = ({
  currentStyle,
  onApplyStyle,
  onExit,
}) => {
  const [selectedStyle, setSelectedStyle] = useState<ArchStyleId>(currentStyle);
  const [compareMode, setCompareMode] = useState(false); // Default to crisp 1-WebGL gallery view
  const [timeOfDay, setTimeOfDay] = useState<ArchTimeOfDay>('day');
  const [mapStyleOverride, setMapStyleOverride] = useState<MapStyleId | null>(null);
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [cityFilter, setCityFilter] = useState<CityFilterId>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ArchLandmarkCategory>('all');
  const [activeLandmarkId, setActiveLandmarkId] = useState<string>('lm-oriental-pearl');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const effectiveMapStyle: MapStyleId =
    mapStyleOverride ?? (timeOfDay === 'night' ? 'amap-dark' : 'amap-vivid');

  const activeAsset: ArchitecturalAsset = useMemo(
    () =>
      ARCHITECTURAL_ASSETS.find((a) => a.landmarkId === activeLandmarkId) ??
      ARCHITECTURAL_ASSETS[0],
    [activeLandmarkId],
  );

  const activeMeta = useMemo(
    () => MAP_LANDMARKS.find((l) => l.id === activeAsset.landmarkId),
    [activeAsset.landmarkId],
  );

  const activeStats = useMemo(() => measureAssetMeshStats(activeAsset), [activeAsset]);

  const filteredAssets = useMemo(() => {
    return ARCHITECTURAL_ASSETS.filter((a) => {
      if (cityFilter === 'uni' && a.category !== 'university') return false;
      if (
        cityFilter === 'other' &&
        (['上海', '深圳', '广州', '北京'].includes(a.city) || a.category === 'university')
      ) {
        return false;
      }
      if (
        ['上海', '深圳', '广州', '北京'].includes(cityFilter) &&
        a.city !== cityFilter
      ) {
        return false;
      }
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      return true;
    });
  }, [cityFilter, categoryFilter]);

  const initialAnchored = toMapCoord(
    offsetAlongBearing(activeAsset.coord, -28, 220),
    effectiveMapStyle,
  );
  const [hudCam, setHudCam] = useState<CameraState>({
    center: [initialAnchored.lng, initialAnchored.lat],
    zoom: 14.85,
    pitch: 56,
    bearing: -28,
  });

  const mapsRef = useRef<Partial<Record<ArchStyleId, maplibregl.Map>>>({});
  const syncingRef = useRef(false);
  const latestCamRef = useRef<CameraState>(hudCam);

  const jumpAllMaps = useCallback((cam: CameraState) => {
    latestCamRef.current = cam;
    setHudCam(cam);
    syncingRef.current = true;
    Object.values(mapsRef.current).forEach((m) => {
      m?.jumpTo({
        center: cam.center,
        zoom: cam.zoom,
        pitch: cam.pitch,
        bearing: cam.bearing,
      });
    });
    syncingRef.current = false;
  }, []);

  const focusAsset = useCallback(
    (asset: ArchitecturalAsset, preset?: CameraPreset) => {
      setActiveLandmarkId(asset.landmarkId);
      const isShort = asset.realHeightMeters < 120;
      const baseZoom = preset ? preset.zoom : isShort ? 15.65 : 14.85;
      const basePitch = preset ? preset.pitch : 56;
      const baseBearing = preset ? preset.bearing : -28;
      const fwd = preset
        ? preset.forwardMeters
        : isShort
          ? 70
          : asset.realHeightMeters * 0.36;
      const target = toMapCoord(
        offsetAlongBearing(asset.coord, baseBearing, fwd),
        effectiveMapStyle,
      );
      jumpAllMaps({
        center: [target.lng, target.lat],
        zoom: baseZoom,
        pitch: basePitch,
        bearing: baseBearing,
      });
    },
    [effectiveMapStyle, jumpAllMaps],
  );

  const handleRegisterMap = useCallback((styleId: ArchStyleId, map: maplibregl.Map | null) => {
    if (map) {
      mapsRef.current[styleId] = map;
      const cam = latestCamRef.current;
      map.jumpTo({ center: cam.center, zoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing });
    } else {
      delete mapsRef.current[styleId];
    }
  }, []);

  const handleCameraMove = useCallback((sourceStyleId: ArchStyleId, cam: CameraState) => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    latestCamRef.current = cam;
    setHudCam(cam);
    (Object.entries(mapsRef.current) as Array<[ArchStyleId, maplibregl.Map]>).forEach(
      ([id, map]) => {
        if (id === sourceStyleId) return;
        map.jumpTo({
          center: cam.center,
          zoom: cam.zoom,
          pitch: cam.pitch,
          bearing: cam.bearing,
        });
      },
    );
    syncingRef.current = false;
  }, []);

  useEffect(() => {
    if (!autoOrbit) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const cur = latestCamRef.current;
      const nextBearing = ((cur.bearing + dt * 16 + 180) % 360) - 180;
      const nextCam = { ...cur, bearing: nextBearing };
      jumpAllMaps(nextCam);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [autoOrbit, jumpAllMaps]);

  const activeLod: ArchLodTier = selectArchLod(hudCam.zoom);
  const isDarkUi = effectiveMapStyle === 'amap-dark';

  return (
    <div
      className={`fixed inset-0 z-[90] flex flex-col overflow-hidden ${
        isDarkUi ? 'bg-[#090d16] text-[#f4f1ea]' : 'bg-[#f4f1ea] text-[#141923]'
      }`}
    >
      {/* Top Toolbar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 backdrop-blur-xl ${
          isDarkUi
            ? 'border-white/12 bg-slate-950/92 text-white'
            : 'border-slate-900/12 bg-white/92 text-slate-900'
        }`}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExit}
            className={`flex h-8 items-center gap-1 rounded-full border px-2.5 text-xs font-bold ${
              isDarkUi
                ? 'border-white/15 bg-white/10 hover:bg-white/20'
                : 'border-slate-900/15 bg-slate-900/5 hover:bg-slate-900/10'
            }`}
          >
            <ArrowLeft size={14} /> 返回地图
          </button>
          <div>
            <div className="flex items-center gap-1.5 text-xs font-black tracking-tight sm:text-sm">
              <span>3D 地标建筑展览馆</span>
              <span className="rounded-full bg-[#dfd3be]/25 px-2 py-0.5 text-[10px] font-bold">
                {ARCHITECTURAL_ASSETS.length} 座 100% 3D
              </span>
            </div>
            <div className="hidden text-[10px] opacity-65 sm:block">
              建筑微缩主义 × 北欧极简主义 × 印象主义光影 · 统一基准：深圳平安金融中心 (599.1m)
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className={`h-8 rounded-full border px-2.5 text-[11px] font-bold ${
              isDarkUi ? 'border-white/15 bg-white/8' : 'border-slate-900/12 bg-slate-900/5'
            }`}
          >
            {sidebarOpen ? '隐藏列表' : '资产清单'}
          </button>

          <button
            type="button"
            onClick={() => setCompareMode((v) => !v)}
            className={`flex h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold ${
              compareMode
                ? 'border-[#d6c9b4] bg-[#d6c9b4]/25'
                : isDarkUi
                  ? 'border-white/15 bg-white/8'
                  : 'border-slate-900/12 bg-slate-900/5'
            }`}
          >
            {compareMode ? <Columns3 size={13} /> : <Maximize2 size={13} />}
            <span>{compareMode ? 'A/B/C 三栏' : '单体精览'}</span>
          </button>

          <div
            className={`flex items-center rounded-full border p-0.5 text-[10px] font-bold ${
              isDarkUi ? 'border-white/12 bg-white/5' : 'border-slate-900/12 bg-slate-900/5'
            }`}
          >
            {TOD_OPTIONS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTimeOfDay(t.id)}
                className={`rounded-full px-2 py-1 transition ${
                  timeOfDay === t.id
                    ? isDarkUi
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-900 text-white'
                    : 'opacity-70 hover:opacity-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setMapStyleOverride((cur) =>
                (cur ?? (timeOfDay === 'night' ? 'amap-dark' : 'amap-vivid')) === 'amap-dark'
                  ? 'amap-vivid'
                  : 'amap-dark',
              )
            }
            className={`flex h-8 w-8 items-center justify-center rounded-full border ${
              isDarkUi ? 'border-white/15 bg-white/10 text-amber-300' : 'border-slate-900/12 bg-slate-900/5 text-indigo-600'
            }`}
            title="切换深/浅底图"
          >
            {isDarkUi ? <Sun size={14} /> : <Moon size={14} />}
          </button>

          <button
            type="button"
            onClick={() => setAutoOrbit((v) => !v)}
            className={`flex h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold ${
              autoOrbit
                ? 'border-emerald-500 bg-emerald-500/20 text-emerald-500'
                : isDarkUi
                  ? 'border-white/15 bg-white/8'
                  : 'border-slate-900/12 bg-slate-900/5'
            }`}
          >
            {autoOrbit ? <Pause size={12} /> : <Play size={12} />}
            <RotateCw size={12} className={autoOrbit ? 'animate-spin' : ''} />
          </button>

          <button
            type="button"
            onClick={() => {
              onApplyStyle(selectedStyle);
              onExit();
            }}
            className="h-8 rounded-full bg-indigo-600 px-3 text-[11px] font-extrabold text-white shadow hover:bg-indigo-500"
          >
            应用风格
          </button>
        </div>
      </div>

      {/* Quick Skyline Panorama Bar + Camera Presets */}
      <div
        className={`flex flex-wrap items-center gap-1.5 border-b px-3 py-1.5 text-[10px] ${
          isDarkUi ? 'border-white/10 bg-slate-950/75' : 'border-slate-900/10 bg-white/82'
        }`}
      >
        <span className="flex items-center gap-1 font-bold opacity-70">
          <Compass size={12} /> 城市天际线：
        </span>
        {CITY_SKYLINE_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              const firstInCity = ARCHITECTURAL_ASSETS.find((a) => a.city === p.city);
              if (firstInCity) setActiveLandmarkId(firstInCity.landmarkId);
              const t = toMapCoord(p.coord, effectiveMapStyle);
              jumpAllMaps({
                center: [t.lng, t.lat],
                zoom: p.zoom,
                pitch: p.pitch,
                bearing: p.bearing,
              });
            }}
            className={`rounded-full border px-2.5 py-0.5 font-bold transition ${
              isDarkUi
                ? 'border-[#dfd3be]/35 bg-[#dfd3be]/12 text-[#f4f1ea] hover:bg-[#dfd3be]/22'
                : 'border-slate-900/15 bg-slate-900/5 text-slate-800 hover:bg-slate-900/12'
            }`}
          >
            {p.label}
          </button>
        ))}

        <div className="ml-auto flex flex-wrap items-center gap-1">
          {CAMERA_PRESETS.map((pr) => (
            <button
              key={pr.id}
              type="button"
              onClick={() => focusAsset(activeAsset, pr)}
              className={`rounded-full border px-2 py-0.5 font-bold transition ${
                isDarkUi
                  ? 'border-white/12 bg-white/5 text-slate-200 hover:bg-white/15'
                  : 'border-slate-900/12 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {pr.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area: Sidebar Asset Browser + 3D Stage */}
      <div className="relative flex flex-1 overflow-hidden">
        {sidebarOpen && (
          <aside
            className={`flex w-64 shrink-0 flex-col border-r ${
              isDarkUi
                ? 'border-white/10 bg-slate-950/90 text-slate-100'
                : 'border-slate-900/10 bg-white/95 text-slate-900'
            }`}
          >
            {/* City Filter Chips */}
            <div className="flex flex-wrap gap-1 border-b border-current/10 p-2">
              {CITY_FILTERS.map((cf) => (
                <button
                  key={cf.id}
                  type="button"
                  onClick={() => setCityFilter(cf.id)}
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold transition ${
                    cityFilter === cf.id
                      ? isDarkUi
                        ? 'border-[#dfd3be] bg-[#dfd3be]/22 text-white'
                        : 'border-slate-900 bg-slate-900 text-white'
                      : isDarkUi
                        ? 'border-white/12 bg-white/5 text-slate-300'
                        : 'border-slate-900/10 bg-slate-100 text-slate-600'
                  }`}
                >
                  {cf.label}
                </button>
              ))}
            </div>

            {/* Category Filter Chips */}
            <div className="flex flex-wrap gap-1 border-b border-current/10 px-2 py-1.5">
              {CATEGORY_FILTERS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`rounded-md px-1.5 py-0.5 text-[9px] font-semibold transition ${
                    categoryFilter === cat.id
                      ? 'bg-indigo-600 text-white'
                      : isDarkUi
                        ? 'bg-white/8 text-slate-300 hover:bg-white/15'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Scrollable Landmark List */}
            <div className="flex-1 space-y-1 overflow-y-auto p-2">
              {filteredAssets.map((asset) => {
                const isSel = asset.landmarkId === activeAsset.landmarkId;
                const lm = MAP_LANDMARKS.find((l) => l.id === asset.landmarkId);
                return (
                  <button
                    key={asset.landmarkId}
                    type="button"
                    onClick={() => focusAsset(asset)}
                    className={`flex w-full items-center gap-2 rounded-xl border p-1.5 text-left transition ${
                      isSel
                        ? isDarkUi
                          ? 'border-[#dfd3be] bg-[#dfd3be]/18'
                          : 'border-indigo-500 bg-indigo-50'
                        : isDarkUi
                          ? 'border-white/8 bg-white/5 hover:bg-white/10'
                          : 'border-slate-900/8 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className="h-9 w-9 shrink-0 rounded-lg bg-slate-900/10 p-1"
                      dangerouslySetInnerHTML={{
                        __html: lm ? renderLandmarkSvg(lm.artId) : '',
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[11px] font-bold">{asset.name}</span>
                        <span className="shrink-0 rounded bg-emerald-500/20 px-1 py-0 text-[8px] font-bold text-emerald-500">
                          3D
                        </span>
                      </div>
                      <div className="truncate text-[9px] opacity-65">
                        {asset.city} · {asset.realHeightMeters}m · {getCategoryLabel(asset.category)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* 3D Viewport(s) */}
        <div className="relative flex-1 p-2">
          {compareMode ? (
            <div className="grid h-full w-full grid-cols-1 gap-2 lg:grid-cols-3">
              {ARCH_STYLE_META.map((m) => (
                <SyncMapViewport
                  key={m.id}
                  styleId={m.id}
                  timeOfDay={timeOfDay}
                  mapStyle={effectiveMapStyle}
                  initialCamera={hudCam}
                  label={`${m.code}. ${m.name}`}
                  composition={m.composition}
                  selected={selectedStyle === m.id}
                  onSelect={() => setSelectedStyle(m.id)}
                  onRegisterMap={handleRegisterMap}
                  onCameraMove={handleCameraMove}
                />
              ))}
            </div>
          ) : (
            <SyncMapViewport
              key="gallery-single"
              styleId={selectedStyle}
              timeOfDay={timeOfDay}
              mapStyle={effectiveMapStyle}
              initialCamera={hudCam}
              label={`${activeAsset.city} · ${activeAsset.name} (${activeAsset.realHeightMeters}m)`}
              composition={activeAsset.architectNote ?? '真实三维微缩建筑'}
              selected
              onRegisterMap={handleRegisterMap}
              onCameraMove={handleCameraMove}
            />
          )}

          {/* Floating Old 2D SVG vs New 3D Spec & Telemetry Card */}
          <div
            className={`pointer-events-auto absolute bottom-4 right-4 z-[10] w-64 rounded-2xl border p-2.5 shadow-2xl backdrop-blur-xl ${
              isDarkUi
                ? 'border-white/15 bg-slate-950/90 text-slate-100'
                : 'border-slate-900/15 bg-white/94 text-slate-900'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <div className="flex flex-col items-center">
                <div
                  className="h-12 w-12 rounded-xl border border-current/15 bg-slate-900/10 p-1"
                  dangerouslySetInnerHTML={{
                    __html: activeMeta ? renderLandmarkSvg(activeMeta.artId) : '',
                  }}
                />
                <span className="mt-0.5 text-[8px] font-bold opacity-60">旧 2D SVG</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-black">{activeAsset.name}</span>
                  <span className="rounded bg-emerald-500/20 px-1 text-[8px] font-bold text-emerald-500">
                    已升级 3D
                  </span>
                </div>
                <div className="mt-0.5 text-[10px] leading-snug opacity-75">
                  {activeAsset.architectNote ?? activeMeta?.tagline}
                </div>
                <div className="mt-1 font-mono text-[9px] font-bold opacity-80">
                  {activeAsset.city} · {activeAsset.realHeightMeters}m · LOD:{activeLod.toUpperCase()}
                </div>
              </div>
            </div>

            <div className="mt-2 grid grid-cols-3 gap-1 border-t border-current/10 pt-1.5 text-center font-mono text-[9px]">
              <div className="rounded bg-current/5 py-0.5">
                <div className="opacity-60">FAR</div>
                <div className="font-bold">{activeStats.far.tris}Δ</div>
              </div>
              <div className="rounded bg-current/5 py-0.5">
                <div className="opacity-60">MID</div>
                <div className="font-bold">{activeStats.mid.tris}Δ</div>
              </div>
              <div className="rounded bg-current/5 py-0.5">
                <div className="opacity-60">NEAR</div>
                <div className="font-bold">{activeStats.near.tris}Δ</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
