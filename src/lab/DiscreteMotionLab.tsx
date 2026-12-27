import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import {
  Activity,
  ArrowLeft,
  Grid2x2,
  Maximize2,
  Moon,
  Pause,
  Play,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Users,
} from 'lucide-react';
import type { MapStyleId } from '../types';
import { toMapCoord } from '../utils/coordTransform';
import { buildMapStyleSpec } from '../components/ZenMap';
import { FUTIAN_CENTER } from '../trailsV3/scenarios';
import { DiscreteMotionEngine } from '../motionV4/engine';
import {
  DEFAULT_MOTION_V4_PARAMS,
  getMotionSkinV4Meta,
  MOTION_SKIN_V4_META,
  type MotionSkinV4Id,
  type MotionV4Params,
  type MotionV4Subject,
  type MotionV4Telemetry,
} from '../motionV4/types';

export type V4LabMode = 'compare5' | 'identity' | 'focus';
export type V4ScenarioId = 'walk' | 'cycle' | 'drive' | 'turns' | 'stop' | 'gps-jump';

interface DiscreteMotionLabProps {
  currentSkin: MotionSkinV4Id;
  onApplySkin: (skin: MotionSkinV4Id) => void;
  onSwitchToLegacyV3: () => void;
  onExit: () => void;
}

const COMPARE_LANES: Array<{
  id: string;
  skin: MotionSkinV4Id;
  label: string;
  sub: string;
  emoji: string;
  primary: string;
  secondary: string;
  latOffset: number;
  lngOffset: number;
}> = [
  { id: 'lane-a', skin: 'stardust', label: 'A. 星屑漫步', sub: 'Stardust', emoji: '✨', primary: '#f5c84c', secondary: '#818cf8', latOffset: 0.0029, lngOffset: -0.0042 },
  { id: 'lane-b', skin: 'impression', label: 'B. 印象碎片', sub: 'Impression', emoji: '🎨', primary: '#3b82f6', secondary: '#fb7185', latOffset: 0.0029, lngOffset: 0.0042 },
  { id: 'lane-c', skin: 'petal', label: 'C. 花瓣残影', sub: 'Petal', emoji: '🌸', primary: '#fb7185', secondary: '#22c55e', latOffset: 0.0, lngOffset: 0.0 },
  { id: 'lane-d', skin: 'pop', label: 'D. 波普符号', sub: 'Pop', emoji: '⚡', primary: '#ff476f', secondary: '#facc15', latOffset: -0.0029, lngOffset: -0.0042 },
  { id: 'lane-e', skin: 'pixel', label: 'E. 像素记忆', sub: 'Pixel', emoji: '👾', primary: '#38bdf8', secondary: '#34d399', latOffset: -0.0029, lngOffset: 0.0042 },
];

const IDENTITY_FRIENDS = [
  { id: 'id-cat', name: '糖糖 · 猫爪', emoji: '🐱', primary: '#f472b6', secondary: '#a855f7', latOffset: 0.0021, lngOffset: -0.0022, phase: 0.2 },
  { id: 'id-fox', name: '阿泽 · 暖叶', emoji: '🦊', primary: '#fb923c', secondary: '#f43f5e', latOffset: 0.002, lngOffset: 0.0022, phase: 1.5 },
  { id: 'id-rabbit', name: '林林 · 花瓣', emoji: '🐰', primary: '#34d399', secondary: '#06b6d4', latOffset: -0.0001, lngOffset: 0.0, phase: 2.7 },
  { id: 'id-panda', name: '小陈 · 竹叶墨', emoji: '🐼', primary: '#38bdf8', secondary: '#6366f1', latOffset: -0.002, lngOffset: -0.0022, phase: 3.9 },
  { id: 'id-bear', name: '大宇 · 印象', emoji: '🐻', primary: '#fbbf24', secondary: '#10b981', latOffset: -0.0021, lngOffset: 0.0022, phase: 5.1 },
];

const SCENARIO_LIST: Array<{ id: V4ScenarioId; label: string; speedKmh: number }> = [
  { id: 'cycle', label: '骑行 18km/h', speedKmh: 18 },
  { id: 'walk', label: '步行 4.5km/h', speedKmh: 4.5 },
  { id: 'drive', label: '驾车 46km/h', speedKmh: 46 },
  { id: 'turns', label: '连续 S 弯', speedKmh: 22 },
  { id: 'stop', label: '突然停止', speedKmh: 0 },
  { id: 'gps-jump', label: 'GPS 跳变', speedKmh: 22 },
];

function sampleLaneCoord(
  scenario: V4ScenarioId,
  phase: number,
  latBase: number,
  lngBase: number,
  phaseOff: number,
  isCompare5: boolean,
): { lat: number; lng: number; headingDeg: number; speedKmh: number } {
  const ampScale = isCompare5 ? 0.56 : 1.0;
  const rx = (scenario === 'drive' ? 0.0036 : scenario === 'walk' ? 0.0011 : 0.0021) * ampScale;
  const ry = (scenario === 'drive' ? 0.0016 : scenario === 'walk' ? 0.00055 : 0.00095) * ampScale;
  const rate =
    scenario === 'drive' ? 1.45 : scenario === 'walk' ? 0.55 : scenario === 'turns' ? 1.15 : 0.88;

  const evalPos = (p: number) => {
    const a = p * rate + phaseOff;
    if (scenario === 'turns') {
      return {
        lng: lngBase + Math.sin(a) * rx,
        lat: latBase + Math.sin(a * 2) * ry * 0.72,
      };
    }
    if (scenario === 'gps-jump') {
      const m = (p * 0.25) % 1;
      const jump = m > 0.45 && m < 0.54 ? 0.022 : 0;
      return {
        lng: lngBase + Math.cos(a) * rx + jump,
        lat: latBase + Math.sin(a) * ry + jump * 0.45,
      };
    }
    return {
      lng: lngBase + Math.cos(a) * rx,
      lat: latBase + Math.sin(a) * ry,
    };
  };

  const cur = evalPos(phase);
  const prev = evalPos(phase - 0.03);
  const headingDeg = (Math.atan2(cur.lng - prev.lng, cur.lat - prev.lat) * 180) / Math.PI;
  const speedKmh =
    scenario === 'stop'
      ? 0
      : scenario === 'drive'
        ? 46
        : scenario === 'walk'
          ? 4.5
          : scenario === 'turns'
            ? 22
            : 18;

  return { lat: cur.lat, lng: cur.lng, headingDeg, speedKmh };
}

export const DiscreteMotionLab: React.FC<DiscreteMotionLabProps> = ({
  currentSkin,
  onApplySkin,
  onSwitchToLegacyV3,
  onExit,
}) => {
  const [mode, setMode] = useState<V4LabMode>('compare5');
  const [focusSkin, setFocusSkin] = useState<MotionSkinV4Id>(
    currentSkin === 'auto' ? 'stardust' : currentSkin,
  );
  const [scenario, setScenario] = useState<V4ScenarioId>('cycle');
  const [isDark, setIsDark] = useState(false);
  const [phonePreview, setPhonePreview] = useState(false);
  const [showSliders, setShowSliders] = useState(false);
  const [paused, setPaused] = useState(false);
  const [params, setParams] = useState<MotionV4Params>(DEFAULT_MOTION_V4_PARAMS);
  const [telemetry, setTelemetry] = useState<MotionV4Telemetry>({
    fps: 60,
    renderMs: 0.1,
    activeParticles: 0,
    avgSpacingD: 0,
    maxSpanD: 0,
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const mapHostRef = useRef<HTMLDivElement | null>(null);
  const overlayHostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const engineRef = useRef<DiscreteMotionEngine | null>(null);
  const avatarElsRef = useRef<Array<HTMLDivElement | null>>([]);
  const lastTelemetryRef = useRef(0);
  const appliedDarkRef = useRef(isDark);

  const stateRef = useRef({ mode, focusSkin, scenario, isDark, paused, params });
  stateRef.current = { mode, focusSkin, scenario, isDark, paused, params };

  const phaseRef = useRef(1.2);

  useEffect(() => {
    const mapHost = mapHostRef.current;
    const overlayHost = overlayHostRef.current;
    if (!mapHost || !overlayHost) return;

    const initialStyle: MapStyleId = isDark ? 'amap-dark' : 'amap-vivid';
    const centerMap = toMapCoord(FUTIAN_CENTER, initialStyle);
    const map = new maplibregl.Map({
      container: mapHost,
      style: buildMapStyleSpec(initialStyle),
      center: [centerMap.lng, centerMap.lat],
      zoom: 14.55,
      pitch: 32,
      bearing: 0,
      maxZoom: 18,
      minZoom: 11,
      attributionControl: false,
    });
    mapRef.current = map;
    appliedDarkRef.current = isDark;

    const engine = new DiscreteMotionEngine(overlayHost);
    engineRef.current = engine;

    let rafId = 0;
    let lastNow = performance.now();

    const tick = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastNow) / 1000));
      lastNow = nowMs;

      const cur = stateRef.current;
      if (!cur.paused) {
        phaseRef.current += dt;
      }

      const stage = stageRef.current;
      const m = mapRef.current;
      const eng = engineRef.current;
      if (stage && m && eng) {
        const rect = stage.getBoundingClientRect();
        const activeStyle: MapStyleId = cur.isDark ? 'amap-dark' : 'amap-vivid';
        const subjects: MotionV4Subject[] = [];
        const labels: Array<{ name: string; emoji: string; primary: string; secondary: string }> = [];

        if (cur.mode === 'compare5') {
          COMPARE_LANES.forEach((lane, i) => {
            const p = sampleLaneCoord(
              cur.scenario,
              phaseRef.current,
              FUTIAN_CENTER.lat + lane.latOffset,
              FUTIAN_CENTER.lng + lane.lngOffset,
              i * 1.35,
              true,
            );
            subjects.push({
              id: lane.id,
              name: lane.label,
              emoji: lane.emoji,
              skin: lane.skin,
              primaryHex: lane.primary,
              secondaryHex: lane.secondary,
              coord: { lat: p.lat, lng: p.lng },
              headingDeg: p.headingDeg,
              speedKmh: cur.paused ? 0 : p.speedKmh,
              isPausedOrStopped: cur.paused || cur.scenario === 'stop',
            });
            labels.push({
              name: lane.label,
              emoji: lane.emoji,
              primary: lane.primary,
              secondary: lane.secondary,
            });
          });
        } else if (cur.mode === 'identity') {
          IDENTITY_FRIENDS.forEach((fr) => {
            const p = sampleLaneCoord(
              cur.scenario,
              phaseRef.current,
              FUTIAN_CENTER.lat + fr.latOffset,
              FUTIAN_CENTER.lng + fr.lngOffset,
              fr.phase,
              true,
            );
            subjects.push({
              id: fr.id,
              name: fr.name,
              emoji: fr.emoji,
              skin: 'auto',
              primaryHex: fr.primary,
              secondaryHex: fr.secondary,
              coord: { lat: p.lat, lng: p.lng },
              headingDeg: p.headingDeg,
              speedKmh: cur.paused ? 0 : p.speedKmh,
              isPausedOrStopped: cur.paused || cur.scenario === 'stop',
            });
            labels.push({
              name: fr.name,
              emoji: fr.emoji,
              primary: fr.primary,
              secondary: fr.secondary,
            });
          });
        } else {
          const meta = getMotionSkinV4Meta(cur.focusSkin);
          const p = sampleLaneCoord(
            cur.scenario,
            phaseRef.current,
            FUTIAN_CENTER.lat,
            FUTIAN_CENTER.lng,
            0.4,
            false,
          );
          subjects.push({
            id: `focus-${cur.focusSkin}`,
            name: `${meta.code}. ${meta.name}`,
            emoji: cur.focusSkin === 'pawprints' ? '🐱' : '😎',
            skin: cur.focusSkin,
            primaryHex: meta.swatches[0],
            secondaryHex: meta.swatches[1],
            coord: { lat: p.lat, lng: p.lng },
            headingDeg: p.headingDeg,
            speedKmh: cur.paused ? 0 : p.speedKmh,
            isPausedOrStopped: cur.paused || cur.scenario === 'stop',
          });
          labels.push({
            name: `${meta.code}. ${meta.name}`,
            emoji: cur.focusSkin === 'pawprints' ? '🐱' : '😎',
            primary: meta.swatches[0],
            secondary: meta.swatches[1],
          });
        }

        const tel = eng.updateAndRender(
          rect.width,
          rect.height,
          subjects,
          cur.params,
          nowMs,
          cur.isDark,
          (lng, lat) => {
            const mp = toMapCoord({ lat, lng }, activeStyle);
            const pt = m.project([mp.lng, mp.lat]);
            return { x: pt.x, y: pt.y };
          },
        );

        // Update crisp avatar DOM pills anchored to true geo coords
        for (let i = 0; i < 5; i++) {
          const el = avatarElsRef.current[i];
          if (!el) continue;
          const s = subjects[i];
          if (!s) {
            el.style.opacity = '0';
            continue;
          }
          const mp = toMapCoord(s.coord, activeStyle);
          const pt = m.project([mp.lng, mp.lat]);
          el.style.opacity = '1';
          el.style.transform = `translate(${pt.x - 24}px, ${pt.y - 24}px)`;
          const ring = el.querySelector('.v4-av-ring') as HTMLDivElement | null;
          if (ring) {
            ring.style.background = `linear-gradient(135deg, ${labels[i].primary}, ${labels[i].secondary})`;
          }
          const emo = el.querySelector('.v4-av-emoji') as HTMLSpanElement | null;
          if (emo && emo.textContent !== labels[i].emoji) {
            emo.textContent = labels[i].emoji;
          }
          const tag = el.querySelector('.v4-av-tag') as HTMLSpanElement | null;
          if (tag && tag.textContent !== labels[i].name) {
            tag.textContent = labels[i].name;
          }
        }

        if (nowMs - lastTelemetryRef.current > 220) {
          lastTelemetryRef.current = nowMs;
          setTelemetry(tel);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      engine.destroy();
      engineRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || appliedDarkRef.current === isDark) return;
    appliedDarkRef.current = isDark;
    map.setStyle(buildMapStyleSpec(isDark ? 'amap-dark' : 'amap-vivid'));
  }, [isDark]);

  // Clear particles cleanly when switching mode or focus skin so comparisons never mix
  useEffect(() => {
    engineRef.current?.clear();
  }, [mode, focusSkin, scenario]);

  // Resize MapLibre smoothly when toggling phone preview frame
  useEffect(() => {
    const t = window.setTimeout(() => {
      mapRef.current?.resize();
    }, 120);
    return () => window.clearTimeout(t);
  }, [phonePreview]);

  const activeApplySkin: MotionSkinV4Id =
    mode === 'focus' ? focusSkin : mode === 'identity' ? 'auto' : focusSkin;

  return (
    <div
      className={`fixed inset-0 z-[90] flex flex-col overflow-hidden ${
        isDark ? 'bg-[#090d16] text-[#f4f1ea]' : 'bg-[#f4f1ea] text-[#141923]'
      }`}
    >
      {/* Top Toolbar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 backdrop-blur-xl ${
          isDark
            ? 'border-white/12 bg-slate-950/90 text-white'
            : 'border-slate-900/12 bg-white/92 text-slate-900'
        }`}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExit}
            className={`flex h-8 items-center gap-1 rounded-full border px-2.5 text-xs font-bold ${
              isDark
                ? 'border-white/15 bg-white/10 hover:bg-white/20'
                : 'border-slate-900/15 bg-slate-900/5 hover:bg-slate-900/10'
            }`}
          >
            <ArrowLeft size={14} /> 返回地图
          </button>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5 text-xs font-black tracking-tight sm:text-sm">
              <span>离散运动实验场 V4.0</span>
              <span className="rounded-full bg-pink-500/15 px-1.5 py-0.5 text-[9px] font-bold text-pink-500">
                无连线 · 个性化
              </span>
            </div>
            <div className={`hidden text-[10px] sm:block ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Small, scattered, playful, personal · 真实福田 CBD 底图同屏验证
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Mode Tabs */}
          <div
            className={`flex items-center rounded-full border p-0.5 text-[11px] font-bold ${
              isDark ? 'border-white/15 bg-white/5' : 'border-slate-900/12 bg-slate-900/5'
            }`}
          >
            <button
              type="button"
              onClick={() => setMode('compare5')}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 transition ${
                mode === 'compare5'
                  ? isDark
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-900 text-white'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              <Grid2x2 size={12} /> 5 主题横评
            </button>
            <button
              type="button"
              onClick={() => setMode('identity')}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 transition ${
                mode === 'identity'
                  ? isDark
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-900 text-white'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              <Users size={12} /> 多人个性
            </button>
            <button
              type="button"
              onClick={() => setMode('focus')}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 transition ${
                mode === 'focus'
                  ? isDark
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-900 text-white'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              <Maximize2 size={12} /> 单项
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPhonePreview((v) => !v)}
            className={`flex h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold ${
              phonePreview
                ? 'border-indigo-500 bg-indigo-500/20 text-indigo-500'
                : isDark
                  ? 'border-white/15 bg-white/8'
                  : 'border-slate-900/12 bg-slate-900/5'
            }`}
          >
            <Smartphone size={13} /> {phonePreview ? '退出 390px' : '390px 手机'}
          </button>

          <button
            type="button"
            onClick={() => setIsDark((v) => !v)}
            className={`flex h-8 w-8 items-center justify-center rounded-full border ${
              isDark ? 'border-white/15 bg-white/10 text-amber-300' : 'border-slate-900/12 bg-slate-900/5 text-indigo-600'
            }`}
            title="切换浅色/深色地图"
          >
            {isDark ? <Sun size={14} /> : <Moon size={14} />}
          </button>

          <button
            type="button"
            onClick={() => setPaused((v) => !v)}
            className={`flex h-8 w-8 items-center justify-center rounded-full border ${
              isDark ? 'border-white/15 bg-white/10' : 'border-slate-900/12 bg-slate-900/5'
            }`}
            title={paused ? '继续播放' : '暂停'}
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>

          <button
            type="button"
            onClick={() => setShowSliders((v) => !v)}
            className={`flex h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold ${
              showSliders
                ? 'border-emerald-500 bg-emerald-500/20 text-emerald-500'
                : isDark
                  ? 'border-white/15 bg-white/8'
                  : 'border-slate-900/12 bg-slate-900/5'
            }`}
          >
            <SlidersHorizontal size={13} /> 参数
          </button>

          <button
            type="button"
            onClick={onSwitchToLegacyV3}
            className={`hidden h-8 items-center rounded-full border px-2.5 text-[10px] font-bold sm:flex ${
              isDark ? 'border-white/15 bg-white/5 text-slate-300' : 'border-slate-900/12 bg-slate-900/5 text-slate-600'
            }`}
          >
            旧版 V3 对照
          </button>

          <button
            type="button"
            onClick={() => {
              onApplySkin(activeApplySkin);
              onExit();
            }}
            className="h-8 rounded-full bg-indigo-600 px-3 text-[11px] font-extrabold text-white shadow hover:bg-indigo-500"
          >
            应用至主地图
          </button>
        </div>
      </div>

      {/* Scenario Strip & Focus Skin Picker */}
      <div
        className={`flex flex-wrap items-center gap-1.5 border-b px-3 py-1.5 text-[11px] ${
          isDark ? 'border-white/10 bg-slate-950/75' : 'border-slate-900/10 bg-white/85'
        }`}
      >
        {SCENARIO_LIST.map((sc) => (
          <button
            key={sc.id}
            type="button"
            onClick={() => setScenario(sc.id)}
            className={`rounded-full border px-2.5 py-0.5 font-bold transition ${
              scenario === sc.id
                ? isDark
                  ? 'border-[#dfd3be]/70 bg-[#dfd3be]/20 text-[#f7f4ee]'
                  : 'border-slate-900 bg-slate-900 text-white'
                : isDark
                  ? 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  : 'border-slate-900/10 bg-slate-900/5 text-slate-600 hover:bg-slate-900/10'
            }`}
          >
            {sc.label}
          </button>
        ))}

        {mode === 'focus' && (
          <div className="ml-auto flex flex-wrap items-center gap-1">
            {MOTION_SKIN_V4_META.filter((m) => m.id !== 'auto').map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setFocusSkin(m.id)}
                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold transition ${
                  focusSkin === m.id
                    ? 'border-pink-500 bg-pink-500/20 text-pink-500'
                    : isDark
                      ? 'border-white/10 bg-white/5 text-slate-300'
                      : 'border-slate-900/10 bg-slate-900/5 text-slate-600'
                }`}
              >
                {m.previewGlyph} {m.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Map Stage */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-slate-900/10">
        <div
          ref={stageRef}
          className={`relative overflow-hidden transition-all ${
            phonePreview
              ? 'h-[760px] max-h-full w-[390px] max-w-full rounded-[32px] border-[6px] border-slate-900 shadow-2xl'
              : 'h-full w-full'
          } ${isDark ? 'zen-map-dark' : 'zen-map-vivid'}`}
        >
          <div ref={mapHostRef} className="absolute inset-0 h-full w-full" />
          <div
            ref={overlayHostRef}
            className="zen-trail-layer pointer-events-none absolute inset-0"
          />

          {/* Avatar Marker Pool (never covers map drag) */}
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              ref={(el) => {
                avatarElsRef.current[i] = el;
              }}
              className="pointer-events-none absolute left-0 top-0 z-[6] flex flex-col items-center transition-opacity duration-150"
              style={{ opacity: 0, willChange: 'transform' }}
            >
              <div className="v4-av-ring flex h-12 w-12 items-center justify-center rounded-full p-[2.5px] shadow-[0_6px_16px_rgba(15,23,42,0.3),0_0_0_1.5px_rgba(255,255,255,0.88)]">
                <div className="flex h-full w-full items-center justify-center rounded-full bg-slate-900 text-[22px]">
                  <span className="v4-av-emoji">✨</span>
                </div>
              </div>
              <span
                className={`v4-av-tag mt-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-extrabold shadow ${
                  isDark ? 'bg-slate-950/90 text-white' : 'bg-white/95 text-slate-900'
                }`}
              >
                主题
              </span>
            </div>
          ))}

          {/* Live Telemetry Badge */}
          <div
            className={`pointer-events-none absolute bottom-3 left-3 z-[8] flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[10px] font-bold backdrop-blur-md ${
              isDark
                ? 'border-white/15 bg-slate-950/85 text-slate-200'
                : 'border-slate-900/15 bg-white/90 text-slate-800'
            }`}
          >
            <Activity size={12} className="text-emerald-500" />
            <span>{telemetry.fps}fps</span>
            <span>{telemetry.renderMs.toFixed(2)}ms</span>
            <span>存活:{telemetry.activeParticles}</span>
            <span>间距:{telemetry.avgSpacingD.toFixed(2)}D</span>
            <span>跨度:{telemetry.maxSpanD.toFixed(2)}D</span>
          </div>
        </div>

        {/* Floating Parameter Sliders Panel */}
        {showSliders && (
          <div
            className={`absolute right-3 top-3 z-[12] w-64 space-y-2.5 rounded-2xl border p-3 text-[11px] shadow-2xl backdrop-blur-xl ${
              isDark
                ? 'border-white/15 bg-slate-950/92 text-slate-100'
                : 'border-slate-900/15 bg-white/94 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between font-black">
              <span>D = 48px 空间约束参数</span>
              <button
                type="button"
                onClick={() => setParams(DEFAULT_MOTION_V4_PARAMS)}
                className="text-[10px] text-indigo-500 hover:underline"
              >
                重置
              </button>
            </div>

            <SliderRow
              label="元素尺寸上限"
              value={`${params.sizeMaxD.toFixed(2)}D`}
              min={0.12}
              max={0.28}
              step={0.01}
              raw={params.sizeMaxD}
              onChange={(v) => setParams((p) => ({ ...p, sizeMaxD: v }))}
            />
            <SliderRow
              label="同屏数量上限"
              value={`${params.maxAlivePerChar}个`}
              min={4}
              max={10}
              step={1}
              raw={params.maxAlivePerChar}
              onChange={(v) => setParams((p) => ({ ...p, maxAlivePerChar: v }))}
            />
            <SliderRow
              label="最大残影跨度"
              value={`${params.spanD.toFixed(1)}D`}
              min={1.0}
              max={2.5}
              step={0.1}
              raw={params.spanD}
              onChange={(v) => setParams((p) => ({ ...p, spanD: v }))}
            />
            <SliderRow
              label="生命周期上限"
              value={`${Math.round(params.lifeMaxMs)}ms`}
              min={650}
              max={1350}
              step={50}
              raw={params.lifeMaxMs}
              onChange={(v) => setParams((p) => ({ ...p, lifeMaxMs: v }))}
            />
            <SliderRow
              label="横向散布范围"
              value={`${params.spreadMaxD.toFixed(2)}D`}
              min={0.45}
              max={0.95}
              step={0.05}
              raw={params.spreadMaxD}
              onChange={(v) => setParams((p) => ({ ...p, spreadMaxD: v }))}
            />
            <SliderRow
              label="最小间距(泊松)"
              value={`${params.minSpacingD.toFixed(2)}D`}
              min={0.24}
              max={0.6}
              step={0.02}
              raw={params.minSpacingD}
              onChange={(v) => setParams((p) => ({ ...p, minSpacingD: v }))}
            />
          </div>
        )}
      </div>
    </div>
  );
};

interface SliderRowProps {
  label: string;
  value: string;
  min: number;
  max: number;
  step: number;
  raw: number;
  onChange: (v: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step,
  raw,
  onChange,
}) => (
  <label className="block space-y-0.5">
    <div className="flex justify-between text-[10px]">
      <span className="opacity-80">{label}</span>
      <span className="font-mono font-bold tabular-nums">{value}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={raw}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="h-1.5 w-full cursor-pointer accent-indigo-500"
    />
  </label>
);
