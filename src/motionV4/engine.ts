import { DiscreteMotionEmitter } from './emitter';
import { drawMotionGlyph } from './glyphs';
import {
  DEFAULT_MOTION_V4_PARAMS,
  type MotionV4Params,
  type MotionV4Subject,
  type MotionV4Telemetry,
} from './types';

export class DiscreteMotionEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private emitter = new DiscreteMotionEmitter();
  private ownerContainer: HTMLElement | null;
  private lastFrameMs = 0;
  private smoothFps = 60;

  constructor(container?: HTMLElement | null) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'zen-art-trail-2d';
    this.ctx = this.canvas.getContext('2d');
    this.ownerContainer = container ?? null;
    if (container) {
      container.appendChild(this.canvas);
    }
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public hasActiveParticles(): boolean {
    return this.emitter.hasActiveParticles();
  }

  public clear(): void {
    this.emitter.clear();
    if (this.ctx) {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  public updateAndRender(
    width: number,
    height: number,
    subjects: MotionV4Subject[],
    paramsInput: Partial<MotionV4Params>,
    nowMs: number,
    isDarkMap: boolean,
    project: (lng: number, lat: number) => { x: number; y: number },
  ): MotionV4Telemetry {
    const t0 = performance.now();
    const params: MotionV4Params = {
      ...DEFAULT_MOTION_V4_PARAMS,
      ...paramsInput,
    };

    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    const targetW = Math.max(1, Math.round(width * dpr));
    const targetH = Math.max(1, Math.round(height * dpr));
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    const particles = this.emitter.update(subjects, nowMs, project, params);
    const ctx = this.ctx;
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        drawMotionGlyph(ctx, p, params.avatarDiameterPx, nowMs, isDarkMap);
      }
    }

    if (this.lastFrameMs > 0) {
      const dt = nowMs - this.lastFrameMs;
      if (dt > 2 && dt < 500) {
        const instFps = 1000 / dt;
        this.smoothFps = this.smoothFps * 0.85 + instFps * 0.15;
      }
    }
    this.lastFrameMs = nowMs;

    const stats = this.emitter.getSpatialStats();
    return {
      fps: Math.round(this.smoothFps),
      renderMs: Number((performance.now() - t0).toFixed(2)),
      activeParticles: particles.length,
      avgSpacingD: Number(stats.avgSpacingD.toFixed(2)),
      maxSpanD: Number(stats.maxSpanD.toFixed(2)),
    };
  }

  public destroy(): void {
    this.clear();
    if (this.ownerContainer && this.canvas.parentElement === this.ownerContainer) {
      this.ownerContainer.removeChild(this.canvas);
    }
  }
}
