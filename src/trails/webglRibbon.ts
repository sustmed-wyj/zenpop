import type { TrailSample, TrailStyleParams } from './types';
import type { ArtPalette } from './palettes';

const VERTEX_SHADER = `
  attribute vec2 a_pos;
  attribute vec2 a_uv;
  attribute float a_twist;
  attribute float a_curvature;
  attribute float a_alpha;

  uniform vec2 u_resolution;

  varying vec2 v_uv;
  varying float v_twist;
  varying float v_curvature;
  varying float v_alpha;

  void main() {
    vec2 clip = (a_pos / u_resolution) * 2.0 - 1.0;
    gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
    v_uv = a_uv;
    v_twist = a_twist;
    v_curvature = a_curvature;
    v_alpha = a_alpha;
  }
`;

const FRAGMENT_SHADER = `
  precision mediump float;

  uniform float u_time;
  uniform float u_glossiness;
  uniform float u_saturation;
  uniform float u_isDark;
  uniform float u_mode; // 0 = Holographic Silk, 1 = Bubble Memory, 2 = Iridescent Impression
  uniform float u_filmShift;
  uniform vec3 u_baseColor;
  uniform vec3 u_tintA;
  uniform vec3 u_tintB;
  uniform vec3 u_accentColor;

  varying vec2 v_uv;
  varying float v_twist;
  varying float v_curvature;
  varying float v_alpha;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = p * 2.07 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  // Physical thin-film interference spectral approximation (nm -> pearlescent RGB)
  vec3 evalThinFilm(float thicknessNm, float cosTheta) {
    float ior = 1.42;
    float c = clamp(cosTheta, 0.14, 1.0);
    float sin2T = (1.0 - c * c) / (ior * ior);
    float cosT = sqrt(max(0.04, 1.0 - sin2T));
    float opd = 2.0 * ior * thicknessNm * cosT;

    vec3 wave = 0.5 + 0.5 * cos(6.283185 * opd / vec3(635.0, 530.0, 460.0) + vec3(0.25, -0.15, -0.65));
    float luma = dot(wave, vec3(0.299, 0.587, 0.114));
    vec3 mixed = mix(vec3(luma), wave, clamp(u_saturation * 0.85, 0.0, 1.35));
    return mix(u_baseColor, mixed, 0.62);
  }

  void main() {
    float u = v_uv.x; // 0 = oldest tail, 1 = newest head
    float v = v_uv.y * 2.0 - 1.0; // -1 .. +1 across ribbon width
    float absV = abs(v);

    // Continuous organic surface ripple (no hard static stripes)
    float flowA = fbm(vec2(u * 5.2 - u_time * 0.55, v * 2.1 + u_time * 0.18));
    float flowB = fbm(vec2(u * 10.5 - u_time * 0.9, v * 3.8 - 2.4));

    // Curved 3D silk/glass normal twisted continuously along the ribbon
    float twistCos = cos(v_twist);
    float twistSin = sin(v_twist);
    float nX = v * twistCos + (flowA - 0.5) * 0.42;
    float nY = v * twistSin * 0.65 + (flowB - 0.5) * 0.35;
    float nZ = sqrt(max(0.08, 1.0 - clamp(nX * nX + nY * nY, 0.0, 0.92)));
    vec3 N = normalize(vec3(nX, nY, nZ));
    vec3 V = vec3(0.0, 0.0, 1.0);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.2);

    // Dynamic film thickness modulated by twist, curvature, and fluid ripples
    float thickness = u_filmShift
      + 165.0 * (flowA - 0.5)
      + 95.0 * sin(v_twist * 1.4 + v * 1.8)
      + clamp(v_curvature * 1900.0, -140.0, 140.0)
      + 48.0 * sin(u * 9.0 - u_time * 1.4);

    vec3 irid = evalThinFilm(thickness, ndotv);

    // Two opposing studio lights for liquid-chrome silk sheen
    vec3 L1 = normalize(vec3(-0.45, -0.58, 0.78));
    vec3 L2 = normalize(vec3(0.62, 0.42, 0.66));
    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);
    float spec1 = pow(max(dot(N, H1), 0.0), mix(14.0, 42.0, u_glossiness));
    float spec2 = pow(max(dot(N, H2), 0.0), 22.0);
    float diffuse = 0.55 + 0.45 * max(dot(N, L1), 0.0);

    // Soft organic ribbon edge with noise-eroded tail (Layer 4 disintegration!)
    float edgeNoise = (flowB - 0.5) * mix(0.28, 0.08, u);
    float edgeDist = absV + edgeNoise;
    float edgeSoft = smoothstep(1.02, 0.66, edgeDist);

    // Internal fluid translucency pockets so ribbon breathes rather than looking flat
    float pockets = 0.58 + 0.42 * smoothstep(0.25, 0.78, flowA + 0.25 * absV);

    vec3 col = irid;
    float alpha = edgeSoft * v_alpha;

    if (u_mode < 0.5) {
      // === MODE 0: A. HOLOGRAPHIC SILK ===
      // Liquid chrome + pearlescent mother-of-pearl twisting silk folds
      vec3 foldTone = mix(u_tintA, u_tintB, 0.5 + 0.5 * twistSin);
      col = mix(foldTone, irid, 0.68) * diffuse;
      // Chromatic dispersion rim along edges
      col = mix(col, mix(u_tintA, u_accentColor, 0.5 + 0.5 * v), fresnel * 0.62);
      // Liquid silver metallic crest running smoothly along the twisted fold
      float ridge = pow(max(0.0, 1.0 - abs(v - twistSin * 0.48) * 3.1), 2.8);
      vec3 chrome = mix(vec3(0.97, 0.98, 1.0), u_accentColor, 0.25);
      col += chrome * (spec1 * (0.72 + 0.65 * u_glossiness) + ridge * 0.44 * u_glossiness + spec2 * 0.34);
      alpha *= (0.50 + 0.46 * pockets + fresnel * 0.32);
      // Silk tail feathers out into wispy translucent ribbons
      float tailBreak = smoothstep(0.0, 0.36, u + (flowA - 0.5) * 0.34);
      alpha *= tailBreak;
    } else if (u_mode < 1.5) {
      // === MODE 1: C. BUBBLE MEMORY ===
      // Ultra-sheer opalescent soap-film membrane: glassy hollow interior, iridescent Fresnel rim
      float rimBand = smoothstep(0.30, 0.86, edgeDist) * smoothstep(1.04, 0.76, edgeDist);
      vec3 dispersionShift = evalThinFilm(thickness + v * 145.0, ndotv * 0.80);
      col = mix(u_baseColor, dispersionShift, 0.82);
      col += vec3(1.0) * (spec1 * 0.82 * u_glossiness + spec2 * 0.40);
      float membraneFill = 0.08 + 0.14 * flowA;
      alpha = (membraneFill + rimBand * (0.76 + 0.26 * u_glossiness)) * edgeSoft * v_alpha;
      // Gentle evaporative breakup at tail
      alpha *= smoothstep(0.05, 0.40, u + (flowB - 0.5) * 0.38);
    } else {
      // === MODE 2: D. IRIDESCENT IMPRESSION ===
      // Pearlescent fluid core transitioning organically into broken painterly edge texture at tail
      vec3 baseMix = mix(mix(u_tintA, u_tintB, 0.5 + 0.5 * sin(u * 4.8 + flowA * 2.6)), irid, 0.68);
      col = baseMix * diffuse;
      col = mix(col, u_accentColor, fresnel * 0.46);
      // Controlled iridescent specular glint (editorial, never blown-out neon)
      col += mix(vec3(0.99, 0.99, 1.0), u_accentColor, 0.32) * (spec1 * 0.64 * u_glossiness + spec2 * 0.26);
      // Organic erosion: solid fluid near head -> fractured painterly wisps at tail
      float erosionThreshold = mix(0.58, 0.06, smoothstep(0.10, 0.72, u));
      float breakup = smoothstep(erosionThreshold - 0.16, erosionThreshold + 0.16, flowA * 0.65 + flowB * 0.35);
      alpha *= (0.42 + 0.52 * pockets + fresnel * 0.28) * breakup;
    }

    // Separate exposure calibration for Light Map vs Dark Map
    if (u_isDark > 0.5) {
      col = mix(col, col * 1.12 + vec3(0.03, 0.03, 0.06), 0.44);
      alpha *= 0.94;
    } else {
      // On pale daytime map tiles, preserve luminous opalescent chroma instead of graying out
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 rich = mix(vec3(luma), col, 1.42);
      // Subtle cool-violet tint near edges anchors pearlescent glass cleanly over white streets
      vec3 edgeAnchor = mix(rich * 0.94, mix(u_tintA, u_tintB, 0.5 + 0.5 * v) * 0.86, fresnel * 0.38);
      col = mix(edgeAnchor, vec3(1.0), spec1 * 0.34 * u_glossiness);
      alpha *= 0.92;
    }

    // Slight gentle head fade to merge harmoniously under avatar marker
    alpha *= smoothstep(1.01, 0.955, u) * 0.95 + 0.05;

    if (alpha < 0.01) discard;
    gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

export class WebGLRibbonRenderer {
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private vbo: WebGLBuffer | null = null;
  private attrs: Record<string, number> = {};
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private failed = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.init();
  }

  private init(): void {
    try {
      const gl = this.canvas.getContext('webgl', {
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
        preserveDrawingBuffer: false,
      });
      if (!gl) {
        this.failed = true;
        return;
      }
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      if (!vs || !fs) {
        this.failed = true;
        return;
      }
      const prog = gl.createProgram();
      if (!prog) {
        this.failed = true;
        return;
      }
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        this.failed = true;
        return;
      }

      this.gl = gl;
      this.program = prog;
      this.vbo = gl.createBuffer();

      for (const name of ['a_pos', 'a_uv', 'a_twist', 'a_curvature', 'a_alpha']) {
        this.attrs[name] = gl.getAttribLocation(prog, name);
      }
      for (const name of [
        'u_resolution',
        'u_time',
        'u_glossiness',
        'u_saturation',
        'u_isDark',
        'u_mode',
        'u_filmShift',
        'u_baseColor',
        'u_tintA',
        'u_tintB',
        'u_accentColor',
      ]) {
        this.uniforms[name] = gl.getUniformLocation(prog, name);
      }

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    } catch {
      this.failed = true;
    }
  }

  isAvailable(): boolean {
    return !this.failed && this.gl !== null && this.program !== null;
  }

  clear(width: number, height: number, dpr: number): void {
    const gl = this.gl;
    if (!gl) return;
    const tw = Math.max(1, Math.round(width * dpr));
    const th = Math.max(1, Math.round(height * dpr));
    if (this.canvas.width !== tw || this.canvas.height !== th) {
      this.canvas.width = tw;
      this.canvas.height = th;
    }
    gl.viewport(0, 0, tw, th);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  drawRibbon(
    samples: TrailSample[],
    palette: ArtPalette,
    mode: 0 | 1 | 2,
    width: number,
    height: number,
    timeSec: number,
    params: TrailStyleParams,
    isDarkMap: boolean,
    widthMultiplier: number = 1,
  ): void {
    const gl = this.gl;
    const prog = this.program;
    if (!gl || !prog || !this.vbo || samples.length < 2) return;

    // 7 floats per vertex: x, y, u, v, twist, curvature, alpha
    const floats = new Float32Array(samples.length * 2 * 7);
    let ptr = 0;

    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const hw = s.width * widthMultiplier;
      // Left edge vertex (v = 0)
      floats[ptr++] = s.x + s.nx * hw;
      floats[ptr++] = s.y + s.ny * hw;
      floats[ptr++] = s.u;
      floats[ptr++] = 0;
      floats[ptr++] = s.twist;
      floats[ptr++] = s.curvature;
      floats[ptr++] = s.alpha;

      // Right edge vertex (v = 1)
      floats[ptr++] = s.x - s.nx * hw;
      floats[ptr++] = s.y - s.ny * hw;
      floats[ptr++] = s.u;
      floats[ptr++] = 1;
      floats[ptr++] = s.twist;
      floats[ptr++] = s.curvature;
      floats[ptr++] = s.alpha;
    }

    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, floats, gl.STREAM_DRAW);

    const stride = 7 * 4;
    const bindAttr = (name: string, size: number, offsetBytes: number) => {
      const loc = this.attrs[name];
      if (loc === undefined || loc < 0) return;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offsetBytes);
    };
    bindAttr('a_pos', 2, 0);
    bindAttr('a_uv', 2, 8);
    bindAttr('a_twist', 1, 16);
    bindAttr('a_curvature', 1, 20);
    bindAttr('a_alpha', 1, 24);

    gl.uniform2f(this.uniforms.u_resolution, width, height);
    gl.uniform1f(this.uniforms.u_time, timeSec);
    gl.uniform1f(this.uniforms.u_glossiness, params.glossiness);
    gl.uniform1f(this.uniforms.u_saturation, params.saturation);
    gl.uniform1f(this.uniforms.u_isDark, isDarkMap ? 1.0 : 0.0);
    gl.uniform1f(this.uniforms.u_mode, mode);
    gl.uniform1f(this.uniforms.u_filmShift, palette.filmShiftNm);
    gl.uniform3f(this.uniforms.u_baseColor, palette.base[0], palette.base[1], palette.base[2]);
    gl.uniform3f(this.uniforms.u_tintA, palette.tintA[0], palette.tintA[1], palette.tintA[2]);
    gl.uniform3f(this.uniforms.u_tintB, palette.tintB[0], palette.tintB[1], palette.tintB[2]);
    gl.uniform3f(
      this.uniforms.u_accentColor,
      palette.accent[0],
      palette.accent[1],
      palette.accent[2],
    );

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, samples.length * 2);
  }

  dispose(): void {
    const gl = this.gl;
    if (!gl) return;
    if (this.vbo) gl.deleteBuffer(this.vbo);
    if (this.program) gl.deleteProgram(this.program);
    this.gl = null;
    this.program = null;
    this.vbo = null;
  }
}
