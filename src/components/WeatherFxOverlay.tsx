import { useEffect, useRef } from 'react';
import type { WeatherInfo } from '../types';
import { usePrefersReducedMotion } from '../utils/reducedMotion';

interface WeatherFxOverlayProps {
  weather: WeatherInfo | null;
  enabled: boolean;
}

export type FxKind = 'none' | 'rain' | 'storm' | 'snow' | 'stars';

export function classifyWeatherFx(weather: WeatherInfo | null): FxKind {
  if (!weather) return 'none';
  if (weather.label === '晴') return 'none';
  if (weather.label === '晴夜') return 'stars';

  const code = weather.weatherCode;
  if (code >= 95 && code <= 99) return 'storm';
  if (
    (code >= 51 && code <= 67) ||
    (code >= 80 && code <= 82) ||
    weather.label.includes('雨')
  ) {
    return 'rain';
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86 || weather.label.includes('雪')) {
    return 'snow';
  }
  if (code === 0 && !weather.isDay) {
    return 'stars';
  }
  return 'none';
}

interface Drop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

interface Flake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  drift: number;
  phase: number;
  alpha: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}

export function WeatherFxOverlay({ weather, enabled }: WeatherFxOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const kind: FxKind = enabled && !reducedMotion ? classifyWeatherFx(weather) : 'none';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (kind === 'none') {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let rafId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const drops: Drop[] =
      kind === 'rain' || kind === 'storm'
        ? Array.from({ length: kind === 'storm' ? 95 : 68 }, () => ({
            x: Math.random() * (width + 120),
            y: Math.random() * height,
            len: 12 + Math.random() * 14,
            speed: kind === 'storm' ? 14 + Math.random() * 8 : 9 + Math.random() * 6,
            alpha: 0.16 + Math.random() * 0.28,
          }))
        : [];

    const flakes: Flake[] =
      kind === 'snow'
        ? Array.from({ length: 58 }, () => ({
            x: Math.random() * width,
            y: Math.random() * height,
            r: 1.4 + Math.random() * 2.8,
            speedY: 0.7 + Math.random() * 1.4,
            drift: 0.3 + Math.random() * 0.7,
            phase: Math.random() * Math.PI * 2,
            alpha: 0.4 + Math.random() * 0.45,
          }))
        : [];

    const stars: Star[] =
      kind === 'stars'
        ? Array.from({ length: 42 }, () => ({
            x: Math.random() * width,
            y: Math.random() * (height * 0.35),
            r: 0.8 + Math.random() * 1.8,
            phase: Math.random() * Math.PI * 2,
            speed: 0.015 + Math.random() * 0.025,
          }))
        : [];

    let thunderAlpha = 0;
    let frame = 0;

    const tick = () => {
      frame += 1;
      ctx.clearRect(0, 0, width, height);

      if (kind === 'rain' || kind === 'storm') {
        ctx.lineWidth = kind === 'storm' ? 1.5 : 1.1;
        for (const d of drops) {
          ctx.strokeStyle = `rgba(186, 230, 253, ${d.alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - d.len * 0.28, d.y + d.len);
          ctx.stroke();

          d.x -= d.speed * 0.28;
          d.y += d.speed;
          if (d.y > height + 20 || d.x < -30) {
            d.x = Math.random() * (width + 140);
            d.y = -20 - Math.random() * 80;
          }
        }

        if (kind === 'storm') {
          if (thunderAlpha <= 0.01 && Math.random() < 0.0028) {
            thunderAlpha = 0.22;
          }
          if (thunderAlpha > 0.01) {
            ctx.fillStyle = `rgba(224, 242, 254, ${thunderAlpha.toFixed(3)})`;
            ctx.fillRect(0, 0, width, height);
            thunderAlpha *= 0.86;
          }
        }
      } else if (kind === 'snow') {
        for (const f of flakes) {
          ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();

          f.y += f.speedY;
          f.x += Math.sin(frame * 0.018 + f.phase) * f.drift;
          if (f.y > height + 10) {
            f.y = -10;
            f.x = Math.random() * width;
          }
          if (f.x < -10) f.x = width + 10;
          if (f.x > width + 10) f.x = -10;
        }
      } else if (kind === 'stars') {
        for (const s of stars) {
          const twinkle = 0.28 + 0.52 * (0.5 + 0.5 * Math.sin(frame * s.speed + s.phase));
          ctx.fillStyle = `rgba(254, 249, 195, ${twinkle.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(rafId);
    };
  }, [kind]);

  if (kind === 'none') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[15]"
    />
  );
}
