import React, { useCallback, useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import {
  Activity,
  ArrowLeft,
  Eye,
  EyeOff,
  Grid2x2,
  Maximize2,
  Moon,
  Pause,
  Play,
  SlidersHorizontal,
  Sun,
  Users,
  Video,
} from 'lucide-react';
import type { MapStyleId } from '../types';
import { toMapCoord } from '../utils/coordTransform';
import { buildMapStyleSpec } from '../components/ZenMap';
import { LivingMotionEngine } from '../trailsV3/renderer';
import {
  DEFAULT_TRAIL_V3_PARAMS,
  TRAIL_V3_ASSETS,
  TRAIL_V3_THEMES,
  type TrailV3Params,
  type TrailV3PerfMetrics,
  type TrailV3SchemeId,
  type TrailV3Subject,
} from '../trailsV3/types';
import {
  FUTIAN_CENTER,
  sampleScenarioGeoState,
  TRAIL_SCENARIOS,
  type TrailScenarioId,
} from '../trailsV3/scenarios';
import type { TrailSkinId } from '../trails/types';
import type { MotionSkinV4Id } from '../motionV4/types';
import { DiscreteMotionLab } from './DiscreteMotionLab';

interface TrailDesignLabProps {
  currentSkin: TrailSkinId;
  currentMotionSkinV4?: MotionSkinV4Id;
  onApplySkin: (skin: TrailSkinId) => void;
  onApplyMotionSkinV4?: (skin: MotionSkinV4Id) => void;
  onExit: () => void;
}

interface LabCamera {
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
}

const AVATAR_SPECS = [
  { id: 'v3-me', name: '我', emoji: '😎', battery: '96%', themeIdx: 1 },
  { id: 'v3-gf', name: '糖糖', emoji: '🐱', battery: '84%', themeIdx: 0 },
  { id: 'v3-fr', name: '阿泽', emoji: '🦊', battery: '78%', themeIdx: 2 },
];

interface MapTrailPanelProps {
  schemeId: TrailV3SchemeId;
  label: string;
  subLabel: string;
  isDark: boolean;
  initialCamera: LabCamera;
  selected: boolean;
  compact: boolean;
  hideAvatars: boolean;
  sharedEngineRef: React.MutableRefObject<LivingMotionEngine | null>;
  stateRef: React.MutableRefObject<{
    scenario: TrailScenarioId;
    params: TrailV3Params;
    isDark: boolean;
    multiUser: boolean;
    hideAvatars: boolean;
    simStopped: boolean;
  }>;
  phaseRef: React.MutableRefObject<{ simPhase: number; stoppedSec: number; frozenPhase: number }>;
  onSelect: () => void;
  onRegisterMap: (id: TrailV3SchemeId, map: maplibregl.Map | null) => void;
  onCameraMove: (sourceId: TrailV3SchemeId, cam: LabCamera) => void;
  onMetrics?: (m: TrailV3PerfMetrics) => void;
}

const MapTrailPanel: React.FC<MapTrailPanelProps> = ({
  schemeId,
  label,
  subLabel,
  isDark,
  initialCamera,
  selected,
  compact,
  hideAvatars,
  sharedEngineRef,
  stateRef,
  phaseRef,
  onSelect,
  onRegisterMap,
  onCameraMove,
  onMetrics,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const blitCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const appliedDarkRef = useRef<boolean>(isDark);
  const avatarElsRef = useRef<Array<HTMLDivElement | null>>([]);
  const lastMetricTsRef = useRef<number>(0);

  const latestRef = useRef({ onCameraMove, onMetrics });
  latestRef.current = { onCameraMove, onMetrics };

  const mapStyle: MapStyleId = isDark ? 'amap-dark' : 'amap-vivid';

  useEffect(() => {
    const el = mapDivRef.current;
    if (!el) return;

    const map = new maplibregl.Map({
      container: el,
      style: buildMapStyleSpec(mapStyle),
      center: initialCamera.center,
      zoom: initialCamera.zoom,
      pitch: initialCamera.pitch,
      bearing: initialCamera.bearing,
      maxPitch: 65,
      maxZoom: 18,
      minZoom: 10,
      attributionControl: false,
      canvasContextAttributes: { antialias: true },
    });
    mapRef.current = map;
    appliedDarkRef.current = isDark;

    map.on('move', () => {
      const c = map.getCenter();
      latestRef.current.onCameraMove(schemeId, {
        center: [c.lng, c.lat],
        zoom: map.getZoom(),
        pitch: map.getPitch(),
        bearing: map.getBearing(),
      });
    });

    onRegisterMap(schemeId, map);

    let rafId = 0;
    const renderLoop = (nowMs: number) => {
      const cur = stateRef.current;
      const engine = sharedEngineRef.current;
      const blitCanvas = blitCanvasRef.current;
      const wrap = wrapRef.current;
      const m = mapRef.current;

      if (engine && blitCanvas && wrap && m) {
        const rect = wrap.getBoundingClientRect();
        const w = Math.max(100, rect.width);
        const h = Math.max(100, rect.height);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const tw = Math.round(w * dpr);
        const th = Math.round(h * dpr);

        if (blitCanvas.width !== tw || blitCanvas.height !== th) {
          blitCanvas.width = tw;
          blitCanvas.height = th;
        }

        const effectivePhase = cur.simStopped ? phaseRef.current.frozenPhase : phaseRef.current.simPhase;
        const activeCount = cur.multiUser ? 3 : 1;
        const activeStyle: MapStyleId = cur.isDark ? 'amap-dark' : 'amap-vivid';
        const subjects: TrailV3Subject[] = [];

        for (let idx = 0; idx < activeCount; idx++) {
          const avSpec = AVATAR_SPECS[idx];
          const themePreset = TRAIL_V3_THEMES[avSpec.themeIdx];
          const primaryHex = idx === 0 ? cur.params.primaryHex : themePreset.primaryHex;
          const secondaryHex = idx === 0 ? cur.params.secondaryHex : themePreset.secondaryHex;

          const geoState = sampleScenarioGeoState(
            cur.scenario,
            effectivePhase,
            idx,
            cur.simStopped ? phaseRef.current.stoppedSec : 0,
            nowMs,
          );

          subjects.push({
            id: `${schemeId}-${avSpec.id}`,
            name: avSpec.name,
            emoji: avSpec.emoji,
            schemeId,
            primaryHex,
            secondaryHex,
            geoPoints: geoState.geoPoints,
            currentCoord: geoState.currentCoord,
            headingDeg: geoState.headingDeg,
            speedKmh: geoState.speedKmh,
            accelKmhPerSec: geoState.accelKmhPerSec,
            stoppedSec: geoState.stoppedSec,
          });

          const avEl = avatarElsRef.current[idx];
          if (avEl) {
            const headMap = toMapCoord(geoState.currentCoord, activeStyle);
            const pt = m.project([headMap.lng, headMap.lat]);
            avEl.style.transform = `translate(${pt.x - 18}px, ${pt.y - 18}px)`;
            avEl.style.opacity = cur.hideAvatars ? '0' : '1';
            const ring = avEl.querySelector('.lab-av-ring') as HTMLDivElement | null;
            if (ring) ring.style.background = `linear-gradient(135deg, ${primaryHex}, ${secondaryHex})`;
          }
        }

        for (let idx = activeCount; idx < 3; idx++) {
          const avEl = avatarElsRef.current[idx];
          if (avEl) avEl.style.opacity = '0';
        }

        const metrics = engine.render(
          w,
          h,
          subjects,
          cur.params,
          nowMs / 1000,
          cur.isDark,
          (lng, lat) => {
            const mp = toMapCoord({ lat, lng }, activeStyle);
            const p = m.project([mp.lng, mp.lat]);
            return { x: p.x, y: p.y };
          },
        );

        const bctx = blitCanvas.getContext('2d');
        if (bctx) {
          bctx.setTransform(1, 0, 0, 1, 0, 0);
          bctx.clearRect(0, 0, tw, th);
          const { glCanvas, overlayCanvas } = engine.getCanvases();
          bctx.drawImage(glCanvas, 0, 0, tw, th);
          bctx.drawImage(overlayCanvas, 0, 0, tw, th);
        }

        if (latestRef.current.onMetrics && nowMs - lastMetricTsRef.current > 240) {
          lastMetricTsRef.current = nowMs;
          latestRef.current.onMetrics(metrics);
        }
      }

      rafId = window.requestAnimationFrame(renderLoop);
    };

    rafId = window.requestAnimationFrame(renderLoop);

    return () => {
      window.cancelAnimationFrame(rafId);
      onRegisterMap(schemeId, null);
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schemeId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || appliedDarkRef.current === isDark) return;
    appliedDarkRef.current = isDark;
    const c = map.getCenter();
    map.setStyle(buildMapStyleSpec(isDark ? 'amap-dark' : 'amap-vivid'));
    map.setCenter(c);
  }, [isDark]);

  const wrapperClass = isDark ? 'zen-map-dark' : 'zen-map-vivid';

  return (
    <div
      ref={wrapRef}
      onClick={onSelect}
      className={`relative h-full w-full overflow-hidden rounded-2xl border transition ${
        selected
          ? 'border-amber-200/80 ring-1 ring-amber-200/50'
          : isDark
            ? 'border-white/15'
            : 'border-slate-300/90'
      }`}
    >
      <div className={`absolute inset-0 ${wrapperClass}`}>
        <div ref={mapDivRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      </div>

      {/* Real-time V3.0 Living Motion trail layer (outside CSS filter, strictly z=3 below avatars!) */}
      <canvas
        ref={blitCanvasRef}
        className="pointer-events-none absolute inset-0 z-[3] h-full w-full"
      />

      {/* Authentic ZenPop-styled avatar tokens (dark base + saturated ring + name + battery) */}
      {[0, 1, 2].map((idx) => {
        const av = AVATAR_SPECS[idx];
        return (
          <div
            key={av.id}
            ref={(el) => {
              avatarElsRef.current[idx] = el;
            }}
            className="pointer-events-none absolute left-0 top-0 z-[6] flex flex-col items-center transition-opacity duration-150"
            style={{ opacity: hideAvatars ? 0 : 1 }}
          >
            <div className="lab-av-ring relative flex h-9 w-9 items-center justify-center rounded-full p-[2.5px] shadow-[0_6px_16px_rgba(0,0,0,0.38)]">
              <div className="flex h-full w-full items-center justify-center rounded-full border border-white/80 bg-slate-900 text-base">
                {av.emoji}
              </div>
              <span className="absolute -bottom-1 -right-1 rounded-full bg-sky-600 px-1 py-0 text-[8px] font-black leading-tight text-white shadow">
                {av.battery}
              </span>
            </div>
            <span className="mt-1 rounded-full bg-slate-900/90 px-1.5 py-0 text-[9px] font-extrabold text-white shadow">
              {av.name}
            </span>
          </div>
        );
      })}

      {/* Caption Pill */}
      <div className="pointer-events-none absolute left-2.5 top-2.5 z-[8] flex flex-col rounded-xl border border-white/15 bg-slate-950/78 px-2.5 py-1 text-white backdrop-blur-md">
        <span className={`${compact ? 'text-[11px]' : 'text-xs'} font-black tracking-tight`}>
          {label}
        </span>
        {!compact && <span className="text-[10px] text-slate-300">{subLabel}</span>}
      </div>
    </div>
  );
};

export const TrailDesignLab: React.FC<TrailDesignLabProps> = ({
  currentSkin,
  currentMotionSkinV4 = 'auto',
  onApplySkin,
  onApplyMotionSkinV4,
  onExit,
}) => {
  const [labGeneration, setLabGeneration] = useState<'v4' | 'v3'>('v4');

  if (labGeneration === 'v4') {
    return (
      <DiscreteMotionLab
        currentSkin={currentMotionSkinV4}
        onApplySkin={(skin) => onApplyMotionSkinV4?.(skin)}
        onSwitchToLegacyV3={() => setLabGeneration('v3')}
        onExit={onExit}
      />
    );
  }

  return (
    <LegacyTrailV3Lab
      currentSkin={currentSkin}
      onApplySkin={onApplySkin}
      onBackToV4={() => setLabGeneration('v4')}
      onExit={onExit}
    />
  );
};

const LegacyTrailV3Lab: React.FC<TrailDesignLabProps & { onBackToV4: () => void }> = ({
  onApplySkin,
  onBackToV4,
  onExit,
}) => {
  const [selectedScheme, setSelectedScheme] = useState<TrailV3SchemeId>('living-motion');
  const [compareMode, setCompareMode] = useState(true);
  const [scenario, setScenario] = useState<TrailScenarioId>('turns');
  const [isDark, setIsDark] = useState(false); // Start on light map to expose muddy/plastic flaws immediately!
  const [multiUser, setMultiUser] = useState(false);
  const [hideAvatars, setHideAvatars] = useState(false);
  const [simStopped, setSimStopped] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordNote, setRecordNote] = useState<string | null>(null);
  const [params, setParams] = useState<TrailV3Params>(DEFAULT_TRAIL_V3_PARAMS);
  const [metrics, setMetrics] = useState<TrailV3PerfMetrics>({
    fps: 60,
    frameMs: 0,
    p95FrameMs: 0,
    vertexCount: 0,
    drawCalls: 0,
    rendererMode: 'WebGL',
  });

  const sharedEngineRef = useRef<LivingMotionEngine | null>(null);
  useEffect(() => {
    const eng = new LivingMotionEngine(); // Single shared WebGL context for ALL 4 quadrants!
    sharedEngineRef.current = eng;
    return () => {
      eng.dispose();
      sharedEngineRef.current = null;
    };
  }, []);

  const initialAnchored = toMapCoord(FUTIAN_CENTER, isDark ? 'amap-dark' : 'amap-vivid');
  const initialCam: LabCamera = {
    center: [initialAnchored.lng, initialAnchored.lat],
    zoom: 14.55,
    pitch: 44,
    bearing: -14,
  };
  const latestCamRef = useRef<LabCamera>(initialCam);
  const mapsRef = useRef<Partial<Record<TrailV3SchemeId, maplibregl.Map>>>({});
  const syncingRef = useRef(false);

  const stateRef = useRef({
    scenario,
    params,
    isDark,
    multiUser,
    hideAvatars,
    simStopped,
  });
  stateRef.current = { scenario, params, isDark, multiUser, hideAvatars, simStopped };

  const phaseRef = useRef({ simPhase: 1.5, stoppedSec: 0, frozenPhase: 1.5 });

  // Single master animation clock keeping ALL 4 synchronized panels frame-locked
  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const cur = stateRef.current;
      if (cur.simStopped) {
        phaseRef.current.stoppedSec += dt;
      } else {
        phaseRef.current.stoppedSec = 0;
        phaseRef.current.simPhase += dt * cur.params.speedMultiplier;
        phaseRef.current.frozenPhase = phaseRef.current.simPhase;
      }

      // Optional auto-orbit test scenario verifying real-time geo-anchor stability
      if (cur.scenario === 'camera-orbit') {
        const nextBearing = ((latestCamRef.current.bearing + dt * 18 + 180) % 360) - 180;
        latestCamRef.current = { ...latestCamRef.current, bearing: nextBearing };
        syncingRef.current = true;
        Object.values(mapsRef.current).forEach((m) => m?.jumpTo({ bearing: nextBearing }));
        syncingRef.current = false;
      }

      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleRegisterMap = useCallback((id: TrailV3SchemeId, map: maplibregl.Map | null) => {
    if (map) {
      mapsRef.current[id] = map;
      const cam = latestCamRef.current;
      map.jumpTo({ center: cam.center, zoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing });
    } else {
      delete mapsRef.current[id];
    }
  }, []);

  const handleCameraMove = useCallback((sourceId: TrailV3SchemeId, cam: LabCamera) => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    latestCamRef.current = cam;
    (Object.entries(mapsRef.current) as Array<[TrailV3SchemeId, maplibregl.Map]>).forEach(
      ([id, m]) => {
        if (id === sourceId) return;
        m.jumpTo({ center: cam.center, zoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing });
      },
    );
    syncingRef.current = false;
  }, []);

  const applyScenario = (id: TrailScenarioId) => {
    setScenario(id);
    const meta = TRAIL_SCENARIOS.find((s) => s.id === id);
    if (!meta) return;
    if (meta.isDark !== undefined) setIsDark(meta.isDark);
    if (meta.multiUser !== undefined) setMultiUser(meta.multiUser);
    else setMultiUser(false);
    setSimStopped(false);

    const activeStyle: MapStyleId =
      meta.isDark !== undefined
        ? meta.isDark
          ? 'amap-dark'
          : 'amap-vivid'
        : isDark
          ? 'amap-dark'
          : 'amap-vivid';
    const anchored = toMapCoord(FUTIAN_CENTER, activeStyle);
    const nextCam: LabCamera = {
      center: [anchored.lng, anchored.lat],
      zoom: meta.zoom,
      pitch: meta.pitch,
      bearing: meta.bearing,
    };
    latestCamRef.current = nextCam;
    syncingRef.current = true;
    Object.values(mapsRef.current).forEach((m) => m?.easeTo({ ...nextCam, duration: 480 }));
    window.setTimeout(() => {
      syncingRef.current = false;
    }, 520);
  };

  // Optional 4s WebM recorder capturing the active shared trail canvas directly
  const handleRecordWebm = () => {
    const engine = sharedEngineRef.current;
    if (!engine || recording) return;
    try {
      const { glCanvas } = engine.getCanvases();
      const stream = glCanvas.captureStream(30);
      const rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `zenpop-living-motion-${selectedScheme}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        setRecording(false);
        setRecordNote('已导出 4 秒动态录屏 (.webm)');
        window.setTimeout(() => setRecordNote(null), 2600);
      };
      setRecording(true);
      setRecordNote('录制中 (4s)...');
      rec.start();
      window.setTimeout(() => rec.stop(), 4000);
    } catch {
      setRecordNote('当前浏览器不支持 WebM 录制');
      window.setTimeout(() => setRecordNote(null), 2400);
    }
  };

  const selectedAsset = TRAIL_V3_ASSETS.find((a) => a.id === selectedScheme) ?? TRAIL_V3_ASSETS[3];
  const updateParam = <K extends keyof TrailV3Params>(key: K, value: TrailV3Params[K]) => {
    setParams((p) => ({ ...p, [key]: value }));
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0c1018] text-white">
      {/* Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#111622]/95 px-3 py-2 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onExit}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-slate-200 hover:bg-white/20"
            aria-label="返回地图"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-black tracking-tight">
              Living Motion V3.0 · 真实地图拖尾实验室
            </h1>
            <p className="truncate text-[10px] text-slate-400">
              Sky/Journey × Spirit Blossom × Splatoon 3 × MK8 × Strava · 共享单 WebGL 渲染引擎
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onBackToV4}
            className="flex items-center gap-1 rounded-full border border-pink-400/50 bg-pink-500/20 px-2.5 py-1.5 text-[11px] font-bold text-pink-100 hover:bg-pink-500/30"
          >
            <span>返回 V4 离散残影</span>
          </button>

          <button
            type="button"
            onClick={() => setCompareMode((v) => !v)}
            className={`flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-bold transition ${
              compareMode
                ? 'border-amber-200/70 bg-amber-300/18 text-amber-100'
                : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/15'
            }`}
          >
            {compareMode ? <Grid2x2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span>{compareMode ? '2×2 同步真地图' : '单方案全屏'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15"
            title="切换深/浅高德地图"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-sky-300" />}
          </button>

          <button
            type="button"
            onClick={() => setHideAvatars((v) => !v)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15"
            title={hideAvatars ? '显示头像' : '隐藏头像'}
          >
            {hideAvatars ? <EyeOff className="h-4 w-4 text-pink-300" /> : <Eye className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setMultiUser((v) => !v)}
            className={`flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-bold ${
              multiUser ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100' : 'border-white/15 bg-white/5 text-slate-200'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>{multiUser ? '3 人' : '1 人'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSimStopped((v) => !v)}
            className={`flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-bold ${
              simStopped ? 'border-rose-400/60 bg-rose-500/25 text-rose-100' : 'border-white/15 bg-white/5 text-slate-200'
            }`}
          >
            {simStopped ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            <span>{simStopped ? '恢复' : '骤停'}</span>
          </button>

          <button
            type="button"
            onClick={handleRecordWebm}
            disabled={recording}
            className="hidden items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 hover:bg-white/15 sm:flex"
            title="导出 4 秒动态录屏"
          >
            <Video className="h-3.5 w-3.5 text-rose-300" />
            <span>{recording ? '录制中' : '录屏'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowControls((v) => !v)}
            className={`flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-bold transition ${
              showControls
                ? 'border-sky-400 bg-sky-500/25 text-white'
                : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/15'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>参数</span>
          </button>
        </div>
      </header>

      {/* 12 Real-World Scenarios Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/8 bg-[#111622]/75 px-3 py-1.5 no-scrollbar">
        <span className="shrink-0 text-[10px] font-bold text-slate-400">场景</span>
        {TRAIL_SCENARIOS.map((sc) => (
          <button
            key={sc.id}
            type="button"
            onClick={() => applyScenario(sc.id)}
            className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
              scenario === sc.id
                ? 'border-indigo-400 bg-indigo-500/35 text-white'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/12'
            }`}
            title={sc.description}
          >
            {sc.label}
          </button>
        ))}
      </div>

      {/* Main Real-Map Stage */}
      <div className="relative flex-1 overflow-hidden p-2">
        {compareMode ? (
          <div className="grid h-full w-full grid-cols-1 gap-2 md:grid-cols-2">
            {TRAIL_V3_ASSETS.map((a) => (
              <MapTrailPanel
                key={a.id}
                schemeId={a.id}
                label={`${a.code}. ${a.name} · ${a.enName}`}
                subLabel={`${a.referenceNote} — ${a.shortDesc}`}
                isDark={isDark}
                initialCamera={latestCamRef.current}
                selected={selectedScheme === a.id}
                compact
                hideAvatars={hideAvatars}
                sharedEngineRef={sharedEngineRef}
                stateRef={stateRef}
                phaseRef={phaseRef}
                onSelect={() => setSelectedScheme(a.id)}
                onRegisterMap={handleRegisterMap}
                onCameraMove={handleCameraMove}
                onMetrics={a.id === 'living-motion' ? setMetrics : undefined}
              />
            ))}
          </div>
        ) : (
          <div className="h-full w-full">
            <MapTrailPanel
              key={selectedAsset.id}
              schemeId={selectedAsset.id}
              label={`${selectedAsset.code}. ${selectedAsset.name} · ${selectedAsset.enName}`}
              subLabel={`${selectedAsset.referenceNote} — ${selectedAsset.shortDesc}`}
              isDark={isDark}
              initialCamera={latestCamRef.current}
              selected
              compact={false}
              hideAvatars={hideAvatars}
              sharedEngineRef={sharedEngineRef}
              stateRef={stateRef}
              phaseRef={phaseRef}
              onSelect={() => undefined}
              onRegisterMap={handleRegisterMap}
              onCameraMove={handleCameraMove}
              onMetrics={setMetrics}
            />
          </div>
        )}

        {/* Live Telemetry HUD */}
        <div className="pointer-events-none absolute bottom-4 left-4 z-[12] flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/80 px-3 py-1 text-[10px] font-bold text-slate-200 backdrop-blur-md">
          <Activity className="h-3 w-3 text-emerald-300" />
          <span>{metrics.rendererMode}</span>
          <span>·</span>
          <span>{metrics.fps} FPS</span>
          <span>·</span>
          <span>{metrics.frameMs.toFixed(2)} ms</span>
          <span>·</span>
          <span>P95 {metrics.p95FrameMs.toFixed(2)} ms</span>
          <span>·</span>
          <span>{metrics.vertexCount} verts / {metrics.drawCalls} dc</span>
        </div>

        {recordNote && (
          <div className="pointer-events-none absolute left-1/2 top-4 z-[15] -translate-x-1/2 rounded-full border border-rose-300/40 bg-slate-950/90 px-3.5 py-1 text-xs font-bold text-rose-100 shadow-lg">
            {recordNote}
          </div>
        )}

        {/* Collapsible 10-Param Live Tuning Drawer */}
        {showControls && (
          <div className="absolute right-3 top-3 z-[20] max-h-[82%] w-72 overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/92 p-3 text-xs shadow-2xl backdrop-blur-xl">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-black text-white">V3.0 实时参数调节</span>
              <button
                type="button"
                onClick={() => setParams(DEFAULT_TRAIL_V3_PARAMS)}
                className="text-[10px] font-bold text-sky-300 hover:underline"
              >
                重置
              </button>
            </div>

            <div className="mb-2.5">
              <div className="mb-1 text-[10px] font-bold text-slate-300">人物主题色（同步头像环）</div>
              <div className="grid grid-cols-2 gap-1.5">
                {TRAIL_V3_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setParams((p) => ({
                        ...p,
                        themeId: t.id,
                        primaryHex: t.primaryHex,
                        secondaryHex: t.secondaryHex,
                      }));
                    }}
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] font-bold ${
                      params.themeId === t.id
                        ? 'border-white bg-white/15 text-white'
                        : 'border-white/10 bg-white/5 text-slate-300'
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ background: `linear-gradient(135deg, ${t.primaryHex}, ${t.secondaryHex})` }}
                    />
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {(
              [
                ['speedMultiplier', '移动速度', 0.3, 2.2, 0.05],
                ['trailLengthPx', '拖尾长度', 120, 440, 10],
                ['bodyWidthPx', '主体宽度', 8, 32, 1],
                ['textureDensity', '内部纹理密度', 0, 1, 0.05],
                ['highlightIntensity', '高光强度', 0, 1, 0.05],
                ['edgeBreakup', '边缘破碎程度', 0, 1, 0.05],
                ['opacity', '材质透明度', 0.45, 1, 0.02],
                ['dissolveSec', '消散时间 (s)', 1.5, 6, 0.2],
                ['artIntensity', '艺术表现强度', 0, 1, 0.05],
              ] as Array<[keyof TrailV3Params, string, number, number, number]>
            ).map(([key, label, min, max, step]) => (
              <label key={key} className="mb-2 block">
                <div className="mb-0.5 flex justify-between text-[10px] text-slate-300">
                  <span>{label}</span>
                  <span className="font-mono text-white">{Number(params[key]).toFixed(key === 'trailLengthPx' || key === 'bodyWidthPx' ? 0 : 2)}</span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={Number(params[key])}
                  onChange={(e) => updateParam(key, Number(e.target.value))}
                  className="w-full accent-indigo-400"
                />
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Scheme Selector & Apply Bar */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#111622]/95 px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {TRAIL_V3_ASSETS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setSelectedScheme(a.id)}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                selectedScheme === a.id
                  ? 'border-amber-200/80 bg-white/15 text-white'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {a.code}. {a.name}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            // Non-destructive handoff note: map production uses V2 until user approves full V3 swap
            onApplySkin('iridescent-impression');
          }}
          className="rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-white/20"
          title="主地图目前保持稳定，待你确认最优方案后正式切换 V3.0"
        >
          已记录首选方案：{selectedAsset.code}. {selectedAsset.name}
        </button>
      </footer>
    </div>
  );
};
