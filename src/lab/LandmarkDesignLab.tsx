import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { buildMapStyleSpec } from '../components/ZenMap';
import {
  ARCH_STYLE_META,
  type ArchLodTier,
  type ArchStyleId,
  type ArchTimeOfDay,
} from '../landmarks3d/types';
import { ARCHITECTURAL_ASSETS, PING_AN_ASSET } from '../landmarks3d/pingAnTower';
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
  { id: 'hero', label: '经典全景', zoom: 14.85, pitch: 54, bearing: -28, forwardMeters: 260 },
  { id: 'crown', label: '塔冠特写', zoom: 15.35, pitch: 60, bearing: -34, forwardMeters: 740 },
  { id: 'near', label: '裙楼基座', zoom: 16.5, pitch: 58, bearing: -36, forwardMeters: 40 },
  { id: 'mid', label: '中距天际线', zoom: 13.7, pitch: 48, bearing: -22, forwardMeters: 220 },
  { id: 'far', label: '远距地标', zoom: 11.4, pitch: 38, bearing: -15, forwardMeters: 300 },
];

const TOD_OPTIONS: Array<{ id: ArchTimeOfDay; label: string }> = [
  { id: 'dawn', label: '清晨' },
  { id: 'day', label: '白天' },
  { id: 'dusk', label: '黄昏' },
  { id: 'night', label: '夜晚' },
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

    const anchored = toMapCoord(PING_AN_ASSET.coord, latestRef.current.mapStyle);
    const map = new maplibregl.Map({
      container: el,
      style: buildMapStyleSpec(latestRef.current.mapStyle),
      center: [anchored.lng, anchored.lat],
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

    const emitMove = () => {
      const c = map.getCenter();
      latestRef.current.onCameraMove(latestRef.current.styleId, {
        center: [c.lng, c.lat],
        zoom: map.getZoom(),
        pitch: map.getPitch(),
        bearing: map.getBearing(),
      });
    };
    map.on('move', emitMove);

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
      ? 'linear-gradient(180deg, rgba(84, 72, 126, 0.36) 0%, rgba(168, 114, 92, 0.22) 55%, rgba(28, 32, 54, 0.28) 100%)'
      : timeOfDay === 'dawn'
        ? 'linear-gradient(180deg, rgba(164, 178, 212, 0.26) 0%, rgba(242, 206, 186, 0.16) 60%, rgba(110, 120, 148, 0.14) 100%)'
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

      {/* Real atmospheric tint veil unifying basemap & 3D tower for Dawn / Dusk moods */}
      {atmosphereOverlay !== 'none' && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: atmosphereOverlay, mixBlendMode: 'multiply' }}
        />
      )}

      {/* Quiet museum-style caption chip (only in 3-column comparison to eliminate redundant noise in single view) */}
      {onSelect && (
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col gap-0.5 rounded-xl border border-white/15 bg-[#12161f]/78 px-2.5 py-1.5 backdrop-blur-md">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold tracking-wide text-[#f4f1ea]">{label}</span>
          </div>
          <span className="text-[9px] tracking-wide text-[#cbd5e1]/90">{composition}</span>
        </div>
      )}

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 p-4 text-center text-xs text-slate-200">
          WebGL 上下文暂时释放，请刷新页面或切换单视口查看
        </div>
      )}
    </div>
  );
};

export const LandmarkDesignLab: React.FC<LandmarkDesignLabProps> = ({
  currentStyle,
  onApplyStyle,
  onExit,
}) => {
  const [selectedStyle, setSelectedStyle] = useState<ArchStyleId>(currentStyle);
  const [compareMode, setCompareMode] = useState(true);
  const [timeOfDay, setTimeOfDay] = useState<ArchTimeOfDay>('day');
  const [mapStyleOverride, setMapStyleOverride] = useState<MapStyleId | null>(null);
  const [autoOrbit, setAutoOrbit] = useState(false);

  const effectiveMapStyle: MapStyleId =
    mapStyleOverride ?? (timeOfDay === 'night' ? 'amap-dark' : 'amap-vivid');

  const initialAnchored = toMapCoord(
    offsetAlongBearing(PING_AN_ASSET.coord, -28, 260),
    effectiveMapStyle,
  );
  const [hudCam, setHudCam] = useState<CameraState>({
    center: [initialAnchored.lng, initialAnchored.lat],
    zoom: 14.85,
    pitch: 54,
    bearing: -28,
  });

  const mapsRef = useRef<Partial<Record<ArchStyleId, maplibregl.Map>>>({});
  const syncingRef = useRef(false);
  const latestCamRef = useRef<CameraState>(hudCam);

  const handleRegisterMap = useCallback((styleId: ArchStyleId, map: maplibregl.Map | null) => {
    if (map) {
      mapsRef.current[styleId] = map;
      // Snap freshly mounted viewport to current shared camera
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

  const applyCameraPreset = (preset: CameraPreset) => {
    const anchored = toMapCoord(
      offsetAlongBearing(PING_AN_ASSET.coord, preset.bearing, preset.forwardMeters),
      effectiveMapStyle,
    );
    const nextCam: CameraState = {
      center: [anchored.lng, anchored.lat],
      zoom: preset.zoom,
      pitch: preset.pitch,
      bearing: preset.bearing,
    };
    latestCamRef.current = nextCam;
    setHudCam(nextCam);
    syncingRef.current = true;
    Object.values(mapsRef.current).forEach((m) => {
      m?.easeTo({
        center: nextCam.center,
        zoom: nextCam.zoom,
        pitch: nextCam.pitch,
        bearing: nextCam.bearing,
        duration: 520,
      });
    });
    window.setTimeout(() => {
      syncingRef.current = false;
    }, 560);
  };

  const rotateBy = (deltaDeg: number) => {
    const nextBearing = ((latestCamRef.current.bearing + deltaDeg + 180) % 360) - 180;
    const nextCam: CameraState = { ...latestCamRef.current, bearing: nextBearing };
    latestCamRef.current = nextCam;
    setHudCam(nextCam);
    syncingRef.current = true;
    Object.values(mapsRef.current).forEach((m) => {
      m?.easeTo({ bearing: nextBearing, duration: 500 });
    });
    window.setTimeout(() => {
      syncingRef.current = false;
    }, 540);
  };

  // Smooth slow architectural turntable orbit
  useEffect(() => {
    if (!autoOrbit) return;
    let rafId = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const nextBearing = latestCamRef.current.bearing + dt * 11;
      const wrapped = ((nextBearing + 180) % 360) - 180;
      const nextCam: CameraState = { ...latestCamRef.current, bearing: wrapped };
      latestCamRef.current = nextCam;
      setHudCam(nextCam);
      syncingRef.current = true;
      Object.values(mapsRef.current).forEach((m) => {
        m?.jumpTo({ bearing: wrapped });
      });
      syncingRef.current = false;
      rafId = window.requestAnimationFrame(step);
    };
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [autoOrbit]);

  const lod: ArchLodTier = selectArchLod(hudCam.zoom);
  const selectedMeta = ARCH_STYLE_META.find((m) => m.id === selectedStyle) ?? ARCH_STYLE_META[2];

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0e1117] text-[#f4f1ea]">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#12161f]/95 px-3.5 py-2.5 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onExit}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#e8e3d9] hover:bg-white/12"
            aria-label="返回地图"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold tracking-wide text-[#f4f1ea]">
              3D 地标建筑实验室 · 深圳平安金融中心 (599.1m)
            </h1>
            <p className="truncate text-[10px] tracking-wide text-[#94a3b8]">
              Architectural Impressionism · 50% 微缩结构 · 30% 北欧极简 · 20% 印象光影
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCompareMode((v) => !v)}
            className="flex items-center gap-1 rounded-full border border-white/15 bg-white/8 px-2.5 py-1.5 text-[11px] font-semibold text-[#f4f1ea] hover:bg-white/15"
          >
            {compareMode ? <Columns3 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span>{compareMode ? 'A/B/C 同步' : '单视口'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setMapStyleOverride((cur) => {
                const eff = cur ?? (timeOfDay === 'night' ? 'amap-dark' : 'amap-vivid');
                return eff === 'amap-dark' ? 'amap-vivid' : 'amap-dark';
              })
            }
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#e8e3d9] hover:bg-white/15"
            title="切换浅/深底图"
          >
            {effectiveMapStyle === 'amap-dark' ? (
              <Sun className="h-3.5 w-3.5 text-[#e5cfa3]" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-[#b6c6de]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => rotateBy(90)}
            className="flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-[#e8e3d9] hover:bg-white/15"
            title="旋转 90°"
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span>90°</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoOrbit((v) => !v)}
            className={`flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition ${
              autoOrbit
                ? 'border-[#d6c9b4]/70 bg-[#d6c9b4]/20 text-[#f4f1ea]'
                : 'border-white/15 bg-white/5 text-[#e8e3d9] hover:bg-white/15'
            }`}
          >
            {autoOrbit ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{autoOrbit ? '停止环绕' : '慢速环绕'}</span>
          </button>
        </div>
      </header>

      {/* Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 bg-[#12161f]/75 px-3.5 py-2">
        {/* Time-of-day selector */}
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
            天光
          </span>
          {TOD_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setTimeOfDay(opt.id);
                setMapStyleOverride(null);
              }}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                timeOfDay === opt.id
                  ? 'border-[#d6c9b4]/80 bg-[#d6c9b4]/22 text-[#f7f4ee]'
                  : 'border-white/10 bg-white/5 text-[#cbd5e1] hover:bg-white/10'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Camera & LOD presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
            视角 / LOD
          </span>
          {CAMERA_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyCameraPreset(p)}
              className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-[#cbd5e1] hover:border-white/25 hover:bg-white/10"
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Style selector pills (for single view or selecting active scheme to apply) */}
        <div className="flex items-center gap-1.5">
          {ARCH_STYLE_META.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedStyle(m.id)}
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                selectedStyle === m.id
                  ? 'border-[#d6c9b4]/80 bg-white/15 text-[#f7f4ee]'
                  : 'border-white/10 bg-white/5 text-[#cbd5e1] hover:bg-white/10'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full border border-white/30"
                style={{ background: m.swatch }}
              />
              <span>{m.code}. {m.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Synchronized MapLibre 3D Stage */}
      <div className="relative flex-1 overflow-hidden p-2.5">
        {compareMode ? (
          <div className="grid h-full w-full grid-cols-1 gap-2.5 md:grid-cols-3">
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
          <div className="h-full w-full">
            <SyncMapViewport
              key={selectedMeta.id}
              styleId={selectedMeta.id}
              timeOfDay={timeOfDay}
              mapStyle={effectiveMapStyle}
              initialCamera={hudCam}
              label={`${selectedMeta.code}. ${selectedMeta.name}`}
              composition={selectedMeta.composition}
              selected
              onRegisterMap={handleRegisterMap}
              onCameraMove={handleCameraMove}
            />
          </div>
        )}

        {/* Live Telemetry Pill */}
        <div className="pointer-events-none absolute bottom-5 left-5 flex items-center gap-2 rounded-full border border-white/15 bg-[#12161f]/80 px-3 py-1 text-[10px] font-medium text-[#cbd5e1] backdrop-blur-md">
          <Compass className="h-3 w-3 text-[#d6c9b4]" />
          <span>z{hudCam.zoom.toFixed(2)}</span>
          <span>·</span>
          <span>俯仰 {Math.round(hudCam.pitch)}°</span>
          <span>·</span>
          <span>方位 {Math.round(hudCam.bearing)}°</span>
          <span>·</span>
          <span className="text-[#f4f1ea]">
            LOD: {lod === 'near' ? '近距精细' : lod === 'mid' ? '中距微缩' : '远距轮廓'}
          </span>
        </div>
      </div>

      {/* Footer Apply Bar */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#12161f]/95 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="h-5 w-5 shrink-0 rounded-full border border-white/30"
            style={{ background: selectedMeta.swatch }}
          />
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-[#f4f1ea]">
              当前选中：{selectedMeta.code}. {selectedMeta.name}（{selectedMeta.enName}）
            </div>
            <div className="truncate text-[10px] text-[#94a3b8]">
              {selectedMeta.shortDesc} · 拖动/右键旋转任意视口将实时同步全部视图
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onApplyStyle(selectedStyle)}
          className="rounded-full border border-[#e3d7c3]/70 bg-[#dfd3be] px-4 py-2 text-xs font-bold text-[#141821] shadow-sm transition hover:brightness-105 active:scale-[0.98]"
        >
          应用此建筑风格到地图
        </button>
      </footer>
    </div>
  );
};
