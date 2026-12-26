import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Pause, Play, SlidersHorizontal, Sparkles, Sun, Moon, Users, Grid2x2 } from 'lucide-react';
import {
  type ArtTrailSubject,
  DEFAULT_TRAIL_PARAMS,
  TRAIL_SKIN_META,
  type TrailPaletteId,
  type TrailSkinId,
  type TrailStyleParams,
} from '../trails/types';
import { ArtTrailEngine } from '../trails/trailEngine';

interface TrailDesignLabProps {
  currentSkin: TrailSkinId;
  onApplySkin: (skin: TrailSkinId) => void;
  onExit: () => void;
}

type PathPreset = 'figure-s' | 'city-turn' | 'start-stop';

function samplePath(
  preset: PathPreset,
  phase: number,
  w: number,
  h: number,
  curvatureScale: number,
): { x: number; y: number; speedKmh: number } {
  const cx = w * 0.5;
  const cy = h * 0.5;
  const rx = Math.min(w * 0.36, 300);
  const ry = Math.min(h * 0.28, 175);

  if (preset === 'city-turn') {
    const t = (phase * 0.22) % 1;
    // Rounded urban avenue corners with real curvature variation
    const angle = t * Math.PI * 2;
    const x = cx + Math.sin(angle) * rx * 0.96 + Math.sin(angle * 3) * rx * 0.14 * curvatureScale;
    const y = cy + Math.cos(angle) * ry * 0.85 - Math.cos(angle * 2) * ry * 0.24 * curvatureScale;
    return { x, y, speedKmh: 28 };
  }

  if (preset === 'start-stop') {
    // Rhythmic sweep that moves cleanly then holds still to exhibit 4-stage artistic dissolution
    const t = (phase * 0.16) % 1;
    const moveT = Math.min(1, t / 0.58);
    const eased = moveT * moveT * (3 - 2 * moveT);
    const x = cx - rx * 0.92 + eased * rx * 1.84;
    const y = cy + Math.sin(eased * Math.PI * 2) * ry * 0.56 * curvatureScale;
    return { x, y, speedKmh: t < 0.58 ? 24 : 0 };
  }

  // Smooth S-curve figure-eight loop showcasing inflection points & continuous curvature flips
  const a = phase * 0.92;
  const x = cx + Math.sin(a) * rx;
  const y = cy + Math.sin(a * 2) * ry * 0.62 * Math.min(1.4, curvatureScale * 0.9);
  return { x, y, speedKmh: 24 + 8 * Math.abs(Math.cos(a)) };
}

function drawStylizedUrbanMap(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  isDark: boolean,
): void {
  // Base land
  ctx.fillStyle = isDark ? '#0b101d' : '#eef2f6';
  ctx.fillRect(0, 0, w, h);

  // Subtle park patches
  ctx.fillStyle = isDark ? 'rgba(16, 48, 42, 0.52)' : 'rgba(199, 233, 211, 0.65)';
  ctx.beginPath();
  ctx.roundRect(w * 0.08, h * 0.14, w * 0.24, h * 0.22, 18);
  ctx.roundRect(w * 0.72, h * 0.62, w * 0.22, h * 0.24, 22);
  ctx.fill();

  // Gentle river curve
  ctx.save();
  ctx.strokeStyle = isDark ? 'rgba(20, 48, 84, 0.72)' : 'rgba(186, 220, 245, 0.82)';
  ctx.lineWidth = Math.max(28, Math.min(w, h) * 0.08);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-20, h * 0.78);
  ctx.bezierCurveTo(w * 0.3, h * 0.62, w * 0.58, h * 0.88, w + 20, h * 0.35);
  ctx.stroke();
  ctx.restore();

  // Fine street grid
  ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.11)' : 'rgba(148, 163, 184, 0.32)';
  ctx.lineWidth = 1;
  const step = 46;
  for (let x = 0; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Major avenues
  ctx.strokeStyle = isDark ? 'rgba(100, 116, 139, 0.26)' : 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.5);
  ctx.lineTo(w, h * 0.44);
  ctx.moveTo(w * 0.42, 0);
  ctx.lineTo(w * 0.46, h);
  ctx.stroke();

  // Minimal street labels to evaluate real readability
  ctx.font = '600 10px -apple-system, "PingFang SC", sans-serif';
  ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.42)' : 'rgba(71, 85, 105, 0.52)';
  ctx.fillText('世纪大道', w * 0.14, h * 0.48);
  ctx.fillText('滨江公园', w * 0.12, h * 0.25);
  ctx.fillText('人民广场', w * 0.49, h * 0.22);
  ctx.fillText('黄浦江', w * 0.72, h * 0.55);
}

interface LabViewportProps {
  skin: TrailSkinId;
  params: TrailStyleParams;
  isDark: boolean;
  pathPreset: PathPreset;
  multiCharacter: boolean;
  hideAvatars: boolean;
  simStopped: boolean;
  compact?: boolean;
  label?: string;
  subLabel?: string;
  onSelect?: () => void;
  selected?: boolean;
}

const LabViewport: React.FC<LabViewportProps> = ({
  skin,
  params,
  isDark,
  pathPreset,
  multiCharacter,
  hideAvatars,
  simStopped,
  compact = false,
  label,
  subLabel,
  onSelect,
  selected,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineMountRef = useRef<HTMLDivElement | null>(null);
  const avatarElsRef = useRef<Array<HTMLDivElement | null>>([]);
  const [glActive, setGlActive] = useState<boolean>(true);

  const stateRef = useRef({
    skin,
    params,
    isDark,
    pathPreset,
    multiCharacter,
    hideAvatars,
    simStopped,
  });
  stateRef.current = { skin, params, isDark, pathPreset, multiCharacter, hideAvatars, simStopped };

  useEffect(() => {
    const mount = engineMountRef.current;
    const bgCanvas = bgCanvasRef.current;
    const wrap = wrapRef.current;
    if (!mount || !bgCanvas || !wrap) return;

    const engine = new ArtTrailEngine(mount);
    setGlActive(engine.isWebGLActive());

    const characters: Array<{ id: string; paletteId: TrailPaletteId; phaseOffset: number; emoji: string }> = [
      { id: `${skin}-c1`, paletteId: 'pearl-lavender', phaseOffset: 0, emoji: '😎' },
      { id: `${skin}-c2`, paletteId: 'glacier-mint', phaseOffset: 2.15, emoji: '🐱' },
      { id: `${skin}-c3`, paletteId: 'rose-champagne', phaseOffset: 4.3, emoji: '🐰' },
    ];

    let rafId = 0;
    let simPhase = 1.4;
    let lastTs = performance.now();
    let stoppedSec = 0;
    let frozenPhase = simPhase;

    const draw = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTs) / 1000));
      lastTs = nowMs;

      const cur = stateRef.current;
      const rect = wrap.getBoundingClientRect();
      const w = Math.max(120, rect.width);
      const h = Math.max(120, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const bw = Math.round(w * dpr);
      const bh = Math.round(h * dpr);
      if (bgCanvas.width !== bw || bgCanvas.height !== bh) {
        bgCanvas.width = bw;
        bgCanvas.height = bh;
      }
      const bctx = bgCanvas.getContext('2d');
      if (bctx) {
        bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawStylizedUrbanMap(bctx, w, h, cur.isDark);
      }

      if (cur.simStopped) {
        stoppedSec += dt;
      } else {
        stoppedSec = 0;
        simPhase += dt * cur.params.speedMultiplier;
        frozenPhase = simPhase;
      }

      const activeChars = cur.multiCharacter ? characters : [characters[0]];
      const subjects: ArtTrailSubject[] = [];

      activeChars.forEach((ch, idx) => {
        const effectivePhase = (cur.simStopped ? frozenPhase : simPhase) + ch.phaseOffset;
        const pts: Array<{ x: number; y: number }> = [];
        const samplesCount = 56;
        const phaseSpan = cur.pathPreset === 'figure-s' ? 3.25 : 2.35;
        for (let i = 0; i <= samplesCount; i++) {
          const p = effectivePhase - ((samplesCount - i) / samplesCount) * phaseSpan;
          const pos = samplePath(cur.pathPreset, p, w, h, cur.params.curvatureIntensity);
          pts.push({ x: pos.x, y: pos.y });
        }
        const headPos = samplePath(cur.pathPreset, effectivePhase, w, h, cur.params.curvatureIntensity);
        const prevPos = pts[pts.length - 2] ?? headPos;
        const headingDeg = (Math.atan2(headPos.x - prevPos.x, -(headPos.y - prevPos.y)) * 180) / Math.PI;

        const isAutoStopped = cur.pathPreset === 'start-stop' && headPos.speedKmh === 0;
        const localStoppedSec = cur.simStopped
          ? stoppedSec
          : isAutoStopped
            ? (((effectivePhase * 0.16) % 1) - 0.58) * 6.5
            : 0;

        subjects.push({
          id: ch.id,
          skin: cur.skin,
          paletteId: ch.paletteId,
          points: pts,
          headingDeg,
          speedKmh: cur.simStopped ? 0 : Math.max(8, headPos.speedKmh),
          stoppedSec: Math.max(0, localStoppedSec),
        });

        const av = avatarElsRef.current[idx];
        if (av) {
          av.style.transform = `translate(${headPos.x - 16}px, ${headPos.y - 16}px)`;
          av.style.opacity = cur.hideAvatars ? '0' : '1';
        }
      });

      // Hide unused avatar nodes
      for (let idx = activeChars.length; idx < 3; idx++) {
        const av = avatarElsRef.current[idx];
        if (av) av.style.opacity = '0';
      }

      engine.render(w, h, subjects, cur.params, nowMs / 1000, cur.isDark);
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      engine.dispose();
    };
  }, [skin]);

  return (
    <div
      ref={wrapRef}
      onClick={onSelect}
      className={`relative h-full w-full overflow-hidden rounded-2xl border transition ${
        onSelect ? 'cursor-pointer' : ''
      } ${
        selected
          ? 'border-fuchsia-300/90 ring-2 ring-fuchsia-400/50'
          : isDark
            ? 'border-white/15'
            : 'border-slate-300/90'
      }`}
    >
      <canvas ref={bgCanvasRef} className="absolute inset-0 h-full w-full" />
      <div ref={engineMountRef} className="pointer-events-none absolute inset-0" />

      {/* Minimal avatar tokens */}
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          ref={(el) => {
            avatarElsRef.current[idx] = el;
          }}
          className="pointer-events-none absolute left-0 top-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white/90 bg-slate-900/90 text-sm shadow-lg transition-opacity duration-200"
        >
          {idx === 0 ? '😎' : idx === 1 ? '🐱' : '🐰'}
        </div>
      ))}

      {label && (
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/70 px-2.5 py-1 text-white backdrop-blur-md">
          <span className={`${compact ? 'text-[10px]' : 'text-xs'} font-black`}>{label}</span>
          {subLabel && !compact && (
            <span className="text-[10px] text-slate-300">{subLabel}</span>
          )}
        </div>
      )}

      <div className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-slate-950/55 px-2 py-0.5 text-[9px] font-bold text-slate-300 backdrop-blur-sm">
        {glActive ? 'WebGL GLSL + 2D' : 'Canvas2D'}
      </div>
    </div>
  );
};

export const TrailDesignLab: React.FC<TrailDesignLabProps> = ({
  currentSkin,
  onApplySkin,
  onExit,
}) => {
  const [selectedSkin, setSelectedSkin] = useState<TrailSkinId>(currentSkin);
  const [compareMode, setCompareMode] = useState(true);
  const [isDark, setIsDark] = useState(true);
  const [pathPreset, setPathPreset] = useState<PathPreset>('figure-s');
  const [multiCharacter, setMultiCharacter] = useState(false);
  const [hideAvatars, setHideAvatars] = useState(false);
  const [simStopped, setSimStopped] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [params, setParams] = useState<TrailStyleParams>(DEFAULT_TRAIL_PARAMS);

  const selectedMeta = TRAIL_SKIN_META.find((m) => m.id === selectedSkin) ?? TRAIL_SKIN_META[0];

  const updateParam = <K extends keyof TrailStyleParams>(key: K, value: TrailStyleParams[K]) => {
    setParams((p) => ({ ...p, [key]: value }));
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-slate-950/90 px-3 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-2 min-w-0">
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
              Trail Design Lab · 拖尾艺术实验场
            </h1>
            <p className="truncate text-[10px] text-slate-400">
              Y2K Futurism × Impressionism × Generative Art
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCompareMode((v) => !v)}
            className={`flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-bold transition ${
              compareMode
                ? 'border-fuchsia-400 bg-fuchsia-500/25 text-white'
                : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/15'
            }`}
          >
            <Grid2x2 className="h-3.5 w-3.5" />
            <span>{compareMode ? '2×2 对比' : '单方案'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15"
            title="切换深/浅色地图"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-indigo-300" />}
          </button>

          <button
            type="button"
            onClick={() => setHideAvatars((v) => !v)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15"
            title={hideAvatars ? '显示头像' : '隐藏头像（纯看拖尾）'}
          >
            {hideAvatars ? <EyeOff className="h-4 w-4 text-pink-300" /> : <Eye className="h-4 w-4" />}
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

      {/* Main Stage */}
      <div className="relative flex flex-1 flex-col overflow-hidden p-2.5 gap-2">
        {/* Quick scheme + path strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {TRAIL_SKIN_META.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedSkin(m.id);
                  if (!compareMode) setCompareMode(false);
                }}
                className={`flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                  selectedSkin === m.id
                    ? 'border-fuchsia-300 bg-white/15 text-white'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: m.swatchGradient }}
                />
                <span>{m.code}. {m.name}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'figure-s', label: 'S 曲线' },
                { id: 'city-turn', label: '城市转弯' },
                { id: 'start-stop', label: '启停消散' },
              ] as Array<{ id: PathPreset; label: string }>
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPathPreset(p.id)}
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                  pathPreset === p.id
                    ? 'bg-indigo-500 text-white'
                    : 'bg-white/10 text-slate-300 hover:bg-white/15'
                }`}
              >
                {p.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setMultiCharacter((v) => !v)}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                multiCharacter ? 'bg-emerald-500/30 text-emerald-100 border border-emerald-400/50' : 'bg-white/10 text-slate-300'
              }`}
            >
              <Users className="h-3 w-3" />
              <span>{multiCharacter ? '3 人' : '1 人'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSimStopped((v) => !v)}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                simStopped ? 'bg-rose-500/35 text-rose-100 border border-rose-400/50' : 'bg-white/10 text-slate-300'
              }`}
            >
              {simStopped ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              <span>{simStopped ? '恢复移动' : '停止消散'}</span>
            </button>
          </div>
        </div>

        {/* Viewport(s) */}
        <div className="relative flex-1 min-h-0">
          {compareMode ? (
            <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-2">
              {TRAIL_SKIN_META.map((m) => (
                <LabViewport
                  key={m.id}
                  skin={m.id}
                  params={params}
                  isDark={isDark}
                  pathPreset={pathPreset}
                  multiCharacter={multiCharacter}
                  hideAvatars={hideAvatars}
                  simStopped={simStopped}
                  compact
                  label={`${m.code}. ${m.name}`}
                  subLabel={m.enName}
                  selected={selectedSkin === m.id}
                  onSelect={() => setSelectedSkin(m.id)}
                />
              ))}
            </div>
          ) : (
            <LabViewport
              skin={selectedSkin}
              params={params}
              isDark={isDark}
              pathPreset={pathPreset}
              multiCharacter={multiCharacter}
              hideAvatars={hideAvatars}
              simStopped={simStopped}
              label={`${selectedMeta.code}. ${selectedMeta.name}`}
              subLabel={selectedMeta.shortDesc}
            />
          )}

          {/* Collapsible 8-Parameter Tuning Drawer */}
          {showControls && (
            <div className="glass-card absolute right-2 top-2 z-20 max-h-[calc(100%-16px)] w-64 overflow-y-auto rounded-2xl p-3.5 text-white no-scrollbar">
              <div className="mb-2 flex items-center justify-between text-xs font-black text-fuchsia-200">
                <span>实时艺术参数</span>
                <button
                  type="button"
                  onClick={() => setParams(DEFAULT_TRAIL_PARAMS)}
                  className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-slate-200 hover:bg-white/20"
                >
                  重置
                </button>
              </div>
              <div className="space-y-2.5 text-[11px]">
                {(
                  [
                    ['speedMultiplier', '运动速度', 0.3, 2.2, 0.05],
                    ['curvatureIntensity', '曲率与转弯', 0.2, 1.8, 0.05],
                    ['trailLengthPx', '拖尾长度', 140, 440, 10],
                    ['glossiness', '材质光泽', 0, 1, 0.05],
                    ['brushDensity', '笔触密度', 0, 1, 0.05],
                    ['accentDensity', '装饰密度', 0, 1, 0.05],
                    ['saturation', '色彩饱和度', 0.2, 1.35, 0.05],
                    ['dissolveSpeed', '消散速度', 0.4, 2.2, 0.1],
                  ] as Array<[keyof TrailStyleParams, string, number, number, number]>
                ).map(([key, name, min, max, step]) => (
                  <label key={key} className="block">
                    <div className="mb-0.5 flex justify-between text-slate-300">
                      <span>{name}</span>
                      <span className="font-mono text-white">
                        {key === 'trailLengthPx'
                          ? `${Math.round(params[key])}px`
                          : params[key].toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={step}
                      value={params[key]}
                      onChange={(e) => updateParam(key, Number(e.target.value))}
                      className="h-1.5 w-full cursor-pointer accent-fuchsia-400"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer Apply Bar */}
      <footer className="flex items-center justify-between gap-3 border-t border-white/10 bg-slate-950/90 px-4 py-2.5 backdrop-blur-md">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-black text-white">
            <span
              className="h-3 w-3 rounded-full"
              style={{ background: selectedMeta.swatchGradient }}
            />
            <span>
              当前选中：{selectedMeta.code}. {selectedMeta.name}（{selectedMeta.enName}）
            </span>
          </div>
          <div className="truncate text-[10px] text-slate-400">{selectedMeta.shortDesc}</div>
        </div>
        <button
          type="button"
          onClick={() => {
            onApplySkin(selectedSkin);
            onExit();
          }}
          className="flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-pink-500 px-4 py-2 text-xs font-black text-white shadow-lg active:scale-95 transition-transform"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>应用此皮肤到地图</span>
        </button>
      </footer>
    </div>
  );
};
