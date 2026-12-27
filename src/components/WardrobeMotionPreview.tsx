import React, { useEffect, useRef } from 'react';
import { DiscreteMotionEngine } from '../motionV4/engine';
import {
  DEFAULT_MOTION_V4_PARAMS,
  getMotionSkinV4Meta,
  type MotionSkinV4Id,
} from '../motionV4/types';

interface WardrobeMotionPreviewProps {
  skin: MotionSkinV4Id;
  avatarEmoji: string;
  avatarUrl: string | null;
  colorFrom: string;
  colorTo: string;
  reducedMotion: boolean;
}

/**
 * Compact live V4 preview powered by the real DiscreteMotionEngine.
 * Smoothly glides the user's avatar left-to-right (~2s) then pauses (~0.9s) so
 * each skin's actual shapes, spacing, and fade-out rhythm are visible before selecting.
 */
export const WardrobeMotionPreview: React.FC<WardrobeMotionPreviewProps> = ({
  skin,
  avatarEmoji,
  avatarUrl,
  colorFrom,
  colorTo,
  reducedMotion,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const avatarRef = useRef<HTMLDivElement | null>(null);
  const skinMeta = getMotionSkinV4Meta(skin);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || reducedMotion) return;

    const engine = new DiscreteMotionEngine(stage);
    let rafId = 0;
    const cycleMs = 3100;
    const moveMs = 2100;
    const startMs = performance.now();

    // Linear synthetic projection around Shanghai origin for deterministic preview
    const baseLat = 31.23;
    const baseLng = 121.47;
    const metersPerPx = 0.55;

    const tick = (t: number) => {
      const rect = stage.getBoundingClientRect();
      const w = Math.max(220, rect.width);
      const h = Math.max(84, rect.height);
      const elapsed = (t - startMs) % cycleMs;
      const moving = elapsed < moveMs;
      const u = moving ? elapsed / moveMs : 1;
      const easeU = 0.5 - 0.5 * Math.cos(u * Math.PI);
      const xStart = Math.max(44, w * 0.16);
      const xEnd = Math.min(w - 44, w * 0.84);
      const cx = xStart + (xEnd - xStart) * easeU;
      const cy = h * 0.52 + Math.sin(easeU * Math.PI * 2) * 8;

      if (avatarRef.current) {
        avatarRef.current.style.transform = `translate(${(cx - 20).toFixed(1)}px, ${(cy - 20).toFixed(1)}px)`;
      }

      const dLng = ((cx - w * 0.5) * metersPerPx) / (111320 * Math.cos((baseLat * Math.PI) / 180));
      const dLat = (-(cy - h * 0.5) * metersPerPx) / 111320;
      const lng = baseLng + dLng;
      const lat = baseLat + dLat;

      if (elapsed < 40) {
        engine.clear();
      }

      engine.updateAndRender(
        w,
        h,
        [
          {
            id: 'wardrobe-preview',
            name: '预览',
            emoji: avatarEmoji || '😎',
            skin,
            primaryHex: colorFrom || '#6366f1',
            secondaryHex: colorTo || '#ec4899',
            coord: { lat, lng },
            headingDeg: 90,
            speedKmh: moving ? 9 : 0,
            capturedAtMs: t,
            isPausedOrStopped: !moving,
          },
        ],
        { ...DEFAULT_MOTION_V4_PARAMS, avatarDiameterPx: 40 },
        t,
        true,
        (plng, plat) => ({
          x: w * 0.5 + ((plng - baseLng) * 111320 * Math.cos((baseLat * Math.PI) / 180)) / metersPerPx,
          y: h * 0.5 - ((plat - baseLat) * 111320) / metersPerPx,
        }),
      );

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      engine.destroy();
    };
  }, [skin, avatarEmoji, colorFrom, colorTo, reducedMotion]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-slate-950/65">
      <div className="flex items-center justify-between px-3 pt-2 text-[10px]">
        <span className="font-bold text-slate-200">
          实时预览：{skinMeta.previewGlyph} {skinMeta.name}
        </span>
        <span className="text-slate-400">
          {reducedMotion ? '已遵循系统减少动态' : '移动 → 停驻消散'}
        </span>
      </div>
      <div ref={stageRef} className="relative h-20 w-full overflow-hidden">
        {reducedMotion ? (
          <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-300">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full p-[2px]"
              style={{ background: `linear-gradient(135deg, ${colorFrom}, ${colorTo})` }}
            >
              <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-slate-900 text-lg">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  avatarEmoji
                )}
              </span>
            </span>
            <span className="text-[11px]">{skinMeta.referenceNote}</span>
          </div>
        ) : (
          <div
            ref={avatarRef}
            className="pointer-events-none absolute left-0 top-0 z-10 flex h-10 w-10 items-center justify-center rounded-full p-[2px] shadow-lg"
            style={{ background: `linear-gradient(135deg, ${colorFrom}, ${colorTo})` }}
          >
            <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-slate-900 text-xl leading-none">
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                avatarEmoji
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
