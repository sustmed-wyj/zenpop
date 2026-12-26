import React, { useEffect, useRef } from 'react';
import type { EmojiParticle } from '../types';

interface EmojiBombOverlayProps {
  particles: EmojiParticle[];
  comboCount: number;
  comboEmoji: string;
  comboActive: boolean;
  onAnimationFrame?: () => void;
}

/**
 * Full-screen fixed overlay rendering 60fps bouncing emoji particles and live combo counter.
 * Receives an array managed cleanly via ref-backed spawning in App or internal canvas loop.
 */
export const EmojiBombCanvas: React.FC<{
  spawnQueueRef: React.MutableRefObject<EmojiParticle[]>;
  comboCount: number;
  comboEmoji: string;
  comboVisible: boolean;
}> = ({ spawnQueueRef, comboCount, comboEmoji, comboVisible }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<EmojiParticle[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (spawnQueueRef.current.length > 0) {
        particlesRef.current.push(...spawnQueueRef.current);
        spawnQueueRef.current.length = 0;
      }

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      const alive: EmojiParticle[] = [];
      for (const p of particlesRef.current) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 420 * dt; // Gravity
        p.rotation += p.vRot * dt;

        const progress = p.life / p.maxLife;
        const alpha = progress > 0.7 ? Math.max(0, 1 - (progress - 0.7) / 0.3) : 1;
        const scale = progress < 0.14 ? 0.5 + (progress / 0.14) * 0.7 : 1.0 - progress * 0.18;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.scale(scale, scale);
        ctx.font = `${p.size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.emoji, 0, 0);
        ctx.restore();

        alive.push(p);
      }

      particlesRef.current = alive;
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [spawnQueueRef]);

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      <canvas ref={canvasRef} className="h-full w-full" />

      {comboVisible && comboCount > 0 && (
        <div
          key={`${comboEmoji}-${comboCount}`}
          className="zen-combo-pop absolute left-1/2 top-24 -translate-x-1/2 flex items-center gap-2 rounded-full border border-white/30 bg-gradient-to-r from-indigo-600/90 via-purple-600/90 to-pink-600/90 px-5 py-2 shadow-2xl backdrop-blur-md"
        >
          <span className="text-3xl leading-none">{comboEmoji}</span>
          <span className="text-2xl font-black italic tracking-tight text-white drop-shadow">
            x{comboCount}
          </span>
          {comboCount >= 10 && (
            <span className="rounded-full bg-amber-300 px-2 py-0.5 text-[10px] font-black text-slate-900">
              暴击!
            </span>
          )}
        </div>
      )}
    </div>
  );
};
