import { curl2D, hash11, hash12, hashString } from '../trails/noise';
import { deriveTrailPalette, type DerivedTrailPalette, rgbToCss } from './colorSystem';
import { buildTrailV3Samples, classifyKinematicMode } from './kinematics';
import { TRAIL_V3_FS, TRAIL_V3_VS } from './shaders';
import {
  getTrailV3Asset,
  type ScreenPt,
  type TrailV3Params,
  type TrailV3PerfMetrics,
  type TrailV3Sample,
  type TrailV3Subject,
} from './types';

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  src: string,
): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.warn('[TrailV3] shader error:', gl.getShaderInfoLog(s));
    gl.deleteShader(s);
    return null;
  }
  return s;
}

/** Smooth tapered calligraphic brush flick or ink droplet (NO random circular dot spam). */
function drawCalligraphicFlick(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  len: number,
  width: number,
  fillCss: string,
  edgeCss: string,
  alpha: number,
): void {
  if (len < 2 || width < 0.8 || alpha < 0.03) return;
  const hl = len * 0.5;
  const hw = width * 0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.beginPath();
  ctx.moveTo(-hl, 0);
  ctx.bezierCurveTo(-hl * 0.35, -hw * 1.15, hl * 0.45, -hw * 0.9, hl, 0);
  ctx.bezierCurveTo(hl * 0.45, hw * 0.9, -hl * 0.35, hw * 1.15, -hl, 0);
  ctx.closePath();
  ctx.fillStyle = fillCss;
  ctx.fill();
  ctx.lineWidth = 0.7;
  ctx.strokeStyle = edgeCss;
  ctx.stroke();
  ctx.restore();
}

/** Clean avatar-matched wake cradle anchored beneath the pin (strictly below avatar ring). */
function drawAvatarWakeCollar(
  ctx: CanvasRenderingContext2D,
  head: TrailV3Sample,
  palette: DerivedTrailPalette,
  alpha: number,
  isDarkMap: boolean,
): void {
  if (alpha < 0.05) return;
  const r = Math.max(8, head.width * 1.12);
  ctx.save();
  const grad = ctx.createRadialGradient(head.x, head.y, r * 0.12, head.x, head.y, r * 1.35);
  grad.addColorStop(0, rgbToCss(palette.luminousCore, alpha * (isDarkMap ? 0.46 : 0.34)));
  grad.addColorStop(0.55, rgbToCss(palette.coreB, alpha * (isDarkMap ? 0.34 : 0.24)));
  grad.addColorStop(1, rgbToCss(palette.coreA, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(head.x, head.y, r * 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Scheme A / D: flowing twin silk filaments + gentle wind-lagged motes (Sky × Journey). */
function drawSilkFilamentLayer(
  ctx: CanvasRenderingContext2D,
  subjectId: string,
  samples: TrailV3Sample[],
  palette: DerivedTrailPalette,
  params: TrailV3Params,
  timeSec: number,
  restrained: boolean,
  isDarkMap: boolean,
): void {
  if (samples.length < 6) return;
  const seed = hashString(subjectId) * 0.17;
  const strands = restrained ? 1 : 2;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let s = 0; s < strands; s++) {
    const sign = s === 0 ? 1 : -1;
    for (let i = 1; i < samples.length - 1; i++) {
      const a = samples[i - 1];
      const b = samples[i];
      if (b.alpha < 0.04) continue;
      const offA = sign * a.width * (0.72 + 0.35 * Math.sin(a.arcLen * 0.025 - timeSec * 2.2 + seed + s));
      const offB = sign * b.width * (0.72 + 0.35 * Math.sin(b.arcLen * 0.025 - timeSec * 2.2 + seed + s));
      ctx.beginPath();
      ctx.moveTo(a.x + a.nx * offA, a.y + a.ny * offA);
      ctx.lineTo(b.x + b.nx * offB, b.y + b.ny * offB);
      ctx.lineWidth = (restrained ? 1.2 : 1.6) * (0.4 + 0.6 * b.u);
      const tone = s === 0 ? palette.luminousCore : palette.coreB;
      ctx.strokeStyle = rgbToCss(
        tone,
        b.alpha * (isDarkMap ? 0.68 : 0.56) * params.highlightIntensity * (0.55 + 0.45 * params.artIntensity),
      );
      ctx.stroke();
    }
  }

  // Only 3–5 quiet drifting luminous motes near the dissolving tail (never firework spam)
  const moteBudget = restrained ? 3 : 5;
  const step = Math.max(4, Math.floor((samples.length * 0.72) / moteBudget));
  for (let i = 1; i < Math.floor(samples.length * 0.76); i += step) {
    const p = samples[i];
    if (p.alpha < 0.05) continue;
    const h = hash12(i + seed, 5.3);
    const curl = curl2D(p.arcLen * 0.02 + seed, timeSec * 0.45);
    const mx = p.x + p.nx * (h - 0.5) * p.width * 2.4 + curl.x * (1 - p.u) * 14;
    const my = p.y + p.ny * (h - 0.5) * p.width * 2.4 + curl.y * (1 - p.u) * 12;
    const r = 1.6 + hash11(i * 3.1) * 1.4;
    ctx.beginPath();
    ctx.arc(mx, my, r, 0, Math.PI * 2);
    ctx.fillStyle = rgbToCss(palette.luminousCore, p.alpha * 0.75);
    ctx.fill();
    if (!isDarkMap) {
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = rgbToCss(palette.edgeInk, p.alpha * 0.42);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Scheme B / D: directional calligraphic dry-brush flicks & curved ink droplets (Spirit Blossom × Splatoon 3). */
function drawInkBrushLayer(
  ctx: CanvasRenderingContext2D,
  subjectId: string,
  samples: TrailV3Sample[],
  palette: DerivedTrailPalette,
  params: TrailV3Params,
  timeSec: number,
  restrained: boolean,
  isDarkMap: boolean,
): void {
  if (samples.length < 4 || params.edgeBreakup <= 0.04) return;
  const seed = hashString(subjectId);
  const stride = restrained
    ? Math.max(4, Math.round(7 - params.artIntensity * 2.5))
    : Math.max(2, Math.round(4.5 - params.artIntensity * 2.0));

  for (let i = 1; i < samples.length - 2; i += stride) {
    const s = samples[i];
    if (s.alpha < 0.05) continue;
    const h1 = hash12(i * 1.7 + seed, 3.1);
    const h2 = hash12(i * 2.9 + seed, 7.7);

    // Favor outer curve edge & dissolving tail for true calligraphic composition
    const curveSign = Math.abs(s.curvature) > 0.002 ? Math.sign(s.curvature) : h1 > 0.5 ? 1 : -1;
    const dist = s.width * (0.95 + h1 * 0.55) + (1 - s.u) * 8;
    const curl = curl2D(s.arcLen * 0.018, timeSec * 0.35 + seed * 0.05);
    const fx = s.x + s.nx * curveSign * dist + curl.x * (1 - s.u) * 7;
    const fy = s.y + s.ny * curveSign * dist + curl.y * (1 - s.u) * 7;

    const angle = Math.atan2(s.ty, s.tx) + (h2 - 0.5) * 0.28 + s.curvature * 12;
    const len = (restrained ? 10 : 14) + h1 * (restrained ? 10 : 16);
    const width = (restrained ? 2.6 : 3.8) + h2 * (restrained ? 1.8 : 3.0);
    const fill = h1 > 0.48 ? palette.coreA : palette.coreB;
    drawCalligraphicFlick(
      ctx,
      fx,
      fy,
      angle,
      len * (0.55 + 0.45 * s.u),
      width * (0.55 + 0.45 * s.u),
      rgbToCss(fill, 0.92),
      rgbToCss(palette.edgeInk, isDarkMap ? 0.45 : 0.65),
      s.alpha * (restrained ? 0.62 : 0.85) * params.opacity,
    );
  }
}

/** Scheme C: aerodynamic slipstream arcs & subtle MK8-inspired kinematic telemetry (NO cartoon flames!). */
function drawVelocityArcsLayer(
  ctx: CanvasRenderingContext2D,
  samples: TrailV3Sample[],
  palette: DerivedTrailPalette,
  params: TrailV3Params,
  speedKmh: number,
  isDarkMap: boolean,
): void {
  const mode = classifyKinematicMode(speedKmh);
  if (samples.length < 5 || mode === 'stopped') return;
  ctx.save();
  ctx.lineCap = 'round';

  if (mode === 'walk') {
    // Gentle rhythmic pulse ripple tucked near head
    const head = samples[samples.length - 1];
    ctx.beginPath();
    ctx.arc(head.x, head.y, head.width * 1.45, 0, Math.PI * 2);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = rgbToCss(palette.coreB, head.alpha * 0.42);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Sleek outer-bank energy arcs along tight curves & high speed (Cycle / Drive)
  const stride = mode === 'drive' ? 6 : 9;
  for (let i = 3; i < samples.length - 2; i += stride) {
    const s = samples[i];
    if (s.alpha < 0.08) continue;
    const turnDir = Math.abs(s.curvature) > 0.0025 ? Math.sign(s.curvature) : i % 2 === 0 ? 1 : -1;
    const prev = samples[Math.max(0, i - 3)];
    const lat = turnDir * s.width * (mode === 'drive' ? 1.18 : 1.06);
    ctx.beginPath();
    ctx.moveTo(prev.x + prev.nx * lat, prev.y + prev.ny * lat);
    ctx.lineTo(s.x + s.nx * lat, s.y + s.ny * lat);
    ctx.lineWidth = (mode === 'drive' ? 2.0 : 1.4) * (0.4 + 0.6 * params.highlightIntensity);
    const tone = mode === 'drive' && Math.abs(s.curvature) > 0.003 ? palette.accentSpark : palette.luminousCore;
    ctx.strokeStyle = rgbToCss(tone, s.alpha * (isDarkMap ? 0.78 : 0.68));
    ctx.stroke();
  }
  ctx.restore();
}

/** Graceful Canvas2D fallback when WebGL context is unavailable. */
function drawCanvas2DFallbackRibbon(
  ctx: CanvasRenderingContext2D,
  samples: TrailV3Sample[],
  palette: DerivedTrailPalette,
  params: TrailV3Params,
): void {
  if (samples.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineWidth = a.width * 2.0;
    ctx.strokeStyle = rgbToCss(a.u > 0.5 ? palette.coreB : palette.coreA, a.alpha * params.opacity * 0.9);
    ctx.stroke();
  }
  ctx.restore();
}

export class LivingMotionEngine {
  private glCanvas: HTMLCanvasElement;
  private overlayCanvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private prog: WebGLProgram | null = null;
  private vbo: WebGLBuffer | null = null;
  private attrs: Record<string, number> = {};
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private ctx2d: CanvasRenderingContext2D | null = null;
  private frameTimes: number[] = [];

  constructor(container?: HTMLElement) {
    this.glCanvas = document.createElement('canvas');
    this.glCanvas.className = 'zen-art-trail-gl';
    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.className = 'zen-art-trail-2d';
    if (container) {
      container.appendChild(this.glCanvas);
      container.appendChild(this.overlayCanvas);
    }
    this.ctx2d = this.overlayCanvas.getContext('2d');
    this.initWebGL();
  }

  getCanvases(): { glCanvas: HTMLCanvasElement; overlayCanvas: HTMLCanvasElement } {
    return { glCanvas: this.glCanvas, overlayCanvas: this.overlayCanvas };
  }

  isWebGLActive(): boolean {
    return this.gl !== null && this.prog !== null;
  }

  private initWebGL(): void {
    try {
      const gl = this.glCanvas.getContext('webgl', {
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
        preserveDrawingBuffer: true,
      });
      if (!gl) return;
      const vs = compileShader(gl, gl.VERTEX_SHADER, TRAIL_V3_VS);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, TRAIL_V3_FS);
      if (!vs || !fs) return;
      const prog = gl.createProgram();
      if (!prog) return;
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

      this.gl = gl;
      this.prog = prog;
      this.vbo = gl.createBuffer();

      for (const name of ['a_pos', 'a_uv', 'a_alpha', 'a_dissolve', 'a_curvature', 'a_speed']) {
        this.attrs[name] = gl.getAttribLocation(prog, name);
      }
      for (const name of [
        'u_resolution',
        'u_time',
        'u_mode',
        'u_isDark',
        'u_opacity',
        'u_textureDensity',
        'u_highlight',
        'u_edgeBreakup',
        'u_artIntensity',
        'u_accelNorm',
        'u_coreA',
        'u_coreB',
        'u_luminousCore',
        'u_edgeInk',
        'u_accentSpark',
      ]) {
        this.uniforms[name] = gl.getUniformLocation(prog, name);
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    } catch {
      this.gl = null;
      this.prog = null;
    }
  }

  render(
    width: number,
    height: number,
    subjects: TrailV3Subject[],
    params: TrailV3Params,
    timeSec: number,
    isDarkMap: boolean,
    project: (lng: number, lat: number) => ScreenPt,
  ): TrailV3PerfMetrics {
    const t0 = performance.now();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const tw = Math.max(1, Math.round(width * dpr));
    const th = Math.max(1, Math.round(height * dpr));

    if (this.glCanvas.width !== tw || this.glCanvas.height !== th) {
      this.glCanvas.width = tw;
      this.glCanvas.height = th;
    }
    if (this.overlayCanvas.width !== tw || this.overlayCanvas.height !== th) {
      this.overlayCanvas.width = tw;
      this.overlayCanvas.height = th;
    }

    const gl = this.gl;
    const prog = this.prog;
    if (gl) {
      gl.viewport(0, 0, tw, th);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }

    const ctx = this.ctx2d;
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
    }

    let vertexCount = 0;
    let drawCalls = 0;

    for (const subj of subjects) {
      const asset = getTrailV3Asset(subj.schemeId);
      const samples = buildTrailV3Samples(
        subj.id,
        subj.geoPoints,
        subj.currentCoord,
        subj.speedKmh,
        subj.accelKmhPerSec,
        subj.stoppedSec,
        timeSec,
        params,
        asset.bodyWidthScale,
        project,
      );
      if (samples.length < 2) continue;

      // Avoid sharp hard triangular stubs right after page load when trail has < 22px arc length
      const totalArc = samples[samples.length - 1].arcLen;
      if (totalArc < 16) continue;
      const stubFade = Math.min(1, (totalArc - 16) / 34);

      const palette = deriveTrailPalette(subj.primaryHex, subj.secondaryHex, isDarkMap);

      if (gl && prog && this.vbo) {
        // 8 floats per vertex: x, y, u, v, alpha, dissolve, curvature, speed
        const floats = new Float32Array(samples.length * 2 * 8);
        let ptr = 0;
        for (let i = 0; i < samples.length; i++) {
          const s = samples[i];
          const hw = s.width;
          floats[ptr++] = s.x + s.nx * hw;
          floats[ptr++] = s.y + s.ny * hw;
          floats[ptr++] = s.u;
          floats[ptr++] = 0;
          floats[ptr++] = s.alpha;
          floats[ptr++] = s.dissolveMask;
          floats[ptr++] = s.curvature;
          floats[ptr++] = s.speedNorm;

          floats[ptr++] = s.x - s.nx * hw;
          floats[ptr++] = s.y - s.ny * hw;
          floats[ptr++] = s.u;
          floats[ptr++] = 1;
          floats[ptr++] = s.alpha;
          floats[ptr++] = s.dissolveMask;
          floats[ptr++] = s.curvature;
          floats[ptr++] = s.speedNorm;
        }

        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
        gl.bufferData(gl.ARRAY_BUFFER, floats, gl.STREAM_DRAW);
        const stride = 8 * 4;
        const bind = (name: string, size: number, offsetFloats: number) => {
          const loc = this.attrs[name];
          if (loc === undefined || loc < 0) return;
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offsetFloats * 4);
        };
        bind('a_pos', 2, 0);
        bind('a_uv', 2, 2);
        bind('a_alpha', 1, 4);
        bind('a_dissolve', 1, 5);
        bind('a_curvature', 1, 6);
        bind('a_speed', 1, 7);

        const u = this.uniforms;
        gl.uniform2f(u.u_resolution, width, height);
        gl.uniform1f(u.u_time, timeSec);
        gl.uniform1f(u.u_mode, asset.shaderMode);
        gl.uniform1f(u.u_isDark, isDarkMap ? 1.0 : 0.0);
        gl.uniform1f(u.u_opacity, params.opacity * stubFade);
        gl.uniform1f(u.u_textureDensity, params.textureDensity);
        gl.uniform1f(u.u_highlight, params.highlightIntensity);
        gl.uniform1f(u.u_edgeBreakup, params.edgeBreakup);
        gl.uniform1f(u.u_artIntensity, params.artIntensity);
        gl.uniform1f(u.u_accelNorm, Math.max(-1, Math.min(1, subj.accelKmhPerSec / 14)));
        gl.uniform3f(u.u_coreA, palette.coreA[0], palette.coreA[1], palette.coreA[2]);
        gl.uniform3f(u.u_coreB, palette.coreB[0], palette.coreB[1], palette.coreB[2]);
        gl.uniform3f(u.u_luminousCore, palette.luminousCore[0], palette.luminousCore[1], palette.luminousCore[2]);
        gl.uniform3f(u.u_edgeInk, palette.edgeInk[0], palette.edgeInk[1], palette.edgeInk[2]);
        gl.uniform3f(u.u_accentSpark, palette.accentSpark[0], palette.accentSpark[1], palette.accentSpark[2]);

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, samples.length * 2);
        vertexCount += samples.length * 2;
        drawCalls += 1;
      } else if (ctx) {
        drawCanvas2DFallbackRibbon(ctx, samples, palette, params);
        drawCalls += 1;
      }

      if (ctx) {
        const head = samples[samples.length - 1];
        drawAvatarWakeCollar(ctx, head, palette, head.alpha * params.opacity, isDarkMap);
        if (asset.hasSilkFilaments) {
          drawSilkFilamentLayer(
            ctx,
            subj.id,
            samples,
            palette,
            params,
            timeSec,
            asset.id === 'living-motion',
            isDarkMap,
          );
        }
        if (asset.hasInkBrushLayer) {
          drawInkBrushLayer(
            ctx,
            subj.id,
            samples,
            palette,
            params,
            timeSec,
            asset.id === 'living-motion',
            isDarkMap,
          );
        }
        if (asset.hasVelocityArcs) {
          drawVelocityArcsLayer(ctx, samples, palette, params, subj.speedKmh, isDarkMap);
        }
      }
    }

    const frameMs = performance.now() - t0;
    this.frameTimes.push(frameMs);
    if (this.frameTimes.length > 60) this.frameTimes.shift();
    const sorted = this.frameTimes.slice().sort((a, b) => a - b);
    const avgMs = this.frameTimes.reduce((s, v) => s + v, 0) / this.frameTimes.length;
    const p95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? frameMs;

    return {
      fps: Math.round(Math.min(60, 1000 / Math.max(16.6, avgMs + 1))),
      frameMs: Number(frameMs.toFixed(2)),
      p95FrameMs: Number(p95Ms.toFixed(2)),
      vertexCount,
      drawCalls,
      rendererMode: gl && prog ? 'WebGL' : 'Canvas2D',
    };
  }

  dispose(): void {
    if (this.gl) {
      if (this.vbo) this.gl.deleteBuffer(this.vbo);
      if (this.prog) this.gl.deleteProgram(this.prog);
    }
    this.gl = null;
    this.prog = null;
    this.vbo = null;
    this.glCanvas.remove();
    this.overlayCanvas.remove();
  }
}
