import type { ArtTrailSubject, TrailStyleParams } from './types';
import { ART_PALETTES } from './palettes';
import { buildTrailSamples } from './geometry';
import { WebGLRibbonRenderer } from './webglRibbon';
import {
  drawBubbleMemoryOverlay,
  drawFallbackPearlescentRibbon,
  drawImpressionistBrushstrokes,
  drawY2KOpticalAccents,
} from './artOverlay';

/**
 * Hybrid Generative Art Trail Engine coordinating:
 * 1) A custom WebGL GLSL thin-film iridescence & liquid-chrome ribbon mesh layer
 * 2) A procedural Canvas2D layer for Impressionist broken-color brushwork,
 *    opalescent floating bubbles, and Y2K optical accents.
 *
 * Gracefully falls back to Canvas2D if WebGL context is unavailable.
 */
export class ArtTrailEngine {
  private webglCanvas: HTMLCanvasElement;
  private overlayCanvas: HTMLCanvasElement;
  private glRenderer: WebGLRibbonRenderer | null = null;
  private overlayCtx: CanvasRenderingContext2D | null = null;

  constructor(container: HTMLElement) {
    this.webglCanvas = document.createElement('canvas');
    this.webglCanvas.className = 'zen-art-trail-gl';
    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.className = 'zen-art-trail-2d';
    container.appendChild(this.webglCanvas);
    container.appendChild(this.overlayCanvas);

    this.glRenderer = new WebGLRibbonRenderer(this.webglCanvas);
    this.overlayCtx = this.overlayCanvas.getContext('2d');
  }

  isWebGLActive(): boolean {
    return Boolean(this.glRenderer?.isAvailable());
  }

  render(
    width: number,
    height: number,
    subjects: ArtTrailSubject[],
    params: TrailStyleParams,
    timeSec: number,
    isDarkMap: boolean,
  ): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const tw = Math.max(1, Math.round(width * dpr));
    const th = Math.max(1, Math.round(height * dpr));

    if (this.overlayCanvas.width !== tw || this.overlayCanvas.height !== th) {
      this.overlayCanvas.width = tw;
      this.overlayCanvas.height = th;
    }

    const useGL = this.glRenderer?.isAvailable() ?? false;
    if (useGL && this.glRenderer) {
      this.glRenderer.clear(width, height, dpr);
    }

    const ctx = this.overlayCtx;
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
    }

    if (subjects.length === 0) return;

    for (const subj of subjects) {
      const palette = ART_PALETTES[subj.paletteId] ?? ART_PALETTES['pearl-lavender'];
      const samples = buildTrailSamples(
        subj.id,
        subj.points,
        subj.headingDeg,
        subj.speedKmh,
        subj.stoppedSec,
        timeSec,
        params,
      );
      if (samples.length < 2) continue;

      if (subj.skin === 'holographic-silk') {
        // A. Holographic Silk: twisting pearlescent fluid + liquid silver highlights + restrained glints
        if (useGL && this.glRenderer) {
          this.glRenderer.drawRibbon(samples, palette, 0, width, height, timeSec, params, isDarkMap, 1.05);
        } else if (ctx) {
          drawFallbackPearlescentRibbon(ctx, samples, palette, params, isDarkMap, timeSec, 1.0);
        }
        if (ctx) {
          drawY2KOpticalAccents(ctx, subj.id, samples, palette, params, isDarkMap, timeSec, 7);
        }
      } else if (subj.skin === 'monet-in-motion') {
        // B. Monet in Motion: pure painterly broken-color brushwork + negative space (NO glossy ribbon spine!)
        if (ctx) {
          drawImpressionistBrushstrokes(ctx, subj.id, samples, palette, params, isDarkMap, timeSec, 'full-monet');
          drawY2KOpticalAccents(ctx, subj.id, samples, palette, { ...params, accentDensity: params.accentDensity * 0.32 }, isDarkMap, timeSec, 3);
        }
      } else if (subj.skin === 'bubble-memory') {
        // C. Bubble Memory: ultra-sheer Fresnel glass membrane + curl-noise drifting opalescent bubbles
        if (useGL && this.glRenderer) {
          this.glRenderer.drawRibbon(samples, palette, 1, width, height, timeSec, params, isDarkMap, 1.18);
        } else if (ctx) {
          drawFallbackPearlescentRibbon(ctx, samples, palette, params, isDarkMap, timeSec, 0.45);
        }
        if (ctx) {
          drawBubbleMemoryOverlay(ctx, subj.id, samples, palette, params, isDarkMap, timeSec);
          drawY2KOpticalAccents(ctx, subj.id, samples, palette, params, isDarkMap, timeSec, 6);
        }
      } else {
        // D. Iridescent Impression (Flagship Synthesis):
        // Layer 1: Pearlescent fluid core with organic tail fracture (WebGL shader mode 2)
        if (useGL && this.glRenderer) {
          this.glRenderer.drawRibbon(samples, palette, 2, width, height, timeSec, params, isDarkMap, 1.0);
        } else if (ctx) {
          drawFallbackPearlescentRibbon(ctx, samples, palette, params, isDarkMap, timeSec, 0.85);
        }
        // Layer 2 & 3 & 4: Broken-color edge brushwork + restrained Y2K optical accents + tail remnants
        if (ctx) {
          drawImpressionistBrushstrokes(ctx, subj.id, samples, palette, params, isDarkMap, timeSec, 'edge-impression');
          drawY2KOpticalAccents(ctx, subj.id, samples, palette, params, isDarkMap, timeSec, 9);
        }
      }
    }
  }

  dispose(): void {
    this.glRenderer?.dispose();
    this.glRenderer = null;
    this.webglCanvas.remove();
    this.overlayCanvas.remove();
  }
}
