import maplibregl, {
  type CustomLayerInterface,
  type CustomRenderMethodInput,
} from 'maplibre-gl';
import type { MapStyleId } from '../types';
import { toMapCoord } from '../utils/coordTransform';
import {
  ARCH_VERTEX_STRIDE_FLOATS,
  type ArchitecturalAsset,
  type ArchitecturalLodBundle,
  type ArchLightingId,
  type ArchLodTier,
  type ArchStyleId,
  type ArchTimeOfDay,
} from './types';
import { getArchLightingConfig, resolveAutoTimeOfDay } from './lighting';
import { ARCH_SHADOW_FS, ARCH_SHADOW_VS, ARCH_SOLID_FS, ARCH_SOLID_VS } from './shader';

interface GpuLodBuffers {
  solidVbo: WebGLBuffer;
  solidIbo: WebGLBuffer;
  solidIndexCount: number;
  shadowVbo: WebGLBuffer;
  shadowIbo: WebGLBuffer;
  shadowIndexCount: number;
}

export interface ArchLayerConfig {
  styleId: ArchStyleId;
  lightingId: ArchLightingId;
  mapStyle: MapStyleId;
  visible: boolean;
}

function compileShader(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.warn('[Arch3D] Shader compile error:', gl.getShaderInfoLog(s));
    gl.deleteShader(s);
    return null;
  }
  return s;
}

function linkProgram(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  vsSrc: string,
  fsSrc: string,
): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn('[Arch3D] Program link error:', gl.getProgramInfoLog(prog));
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

/** Double-precision column-major 4x4 matrix multiply to prevent high-zoom WebGL jitter. */
function mat4MultiplyD(
  a: ArrayLike<number>,
  b: ArrayLike<number>,
  out: Float32Array,
): Float32Array {
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4];
    const b1 = b[col * 4 + 1];
    const b2 = b[col * 4 + 2];
    const b3 = b[col * 4 + 3];
    out[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

/**
 * Transforms local right-handed architectural meters (+X=East, +Y=North, +Z=Up)
 * into MapLibre spherical Mercator coordinates (x=East, y=South, z=Up).
 */
function buildModelMatrixD(
  tx: number,
  ty: number,
  tz: number,
  scale: number,
  bearingRad: number,
  out: Float64Array,
): Float64Array {
  const c = Math.cos(bearingRad);
  const s = Math.sin(bearingRad);
  // Column 0: East axis rotated clockwise by bearing
  out[0] = c * scale;
  out[1] = s * scale;
  out[2] = 0;
  out[3] = 0;
  // Column 1: North axis rotated clockwise by bearing (negated because Mercator +Y points South)
  out[4] = s * scale;
  out[5] = -c * scale;
  out[6] = 0;
  out[7] = 0;
  // Column 2: Up axis
  out[8] = 0;
  out[9] = 0;
  out[10] = scale;
  out[11] = 0;
  // Column 3: Mercator anchor translation
  out[12] = tx;
  out[13] = ty;
  out[14] = tz;
  out[15] = 1;
  return out;
}

export function selectArchLod(zoom: number): ArchLodTier {
  if (zoom < 12.2) return 'far';
  if (zoom < 14.3) return 'mid';
  return 'near';
}

function typedArraysEqual(
  a: Float32Array | Uint16Array,
  b: Float32Array | Uint16Array,
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/** Exact equality check so byte-identical LOD tiers share a single CPU bundle & GPU VBO/IBO. */
export function areLodBundlesEqual(
  a: ArchitecturalLodBundle,
  b: ArchitecturalLodBundle,
): boolean {
  return (
    typedArraysEqual(a.solid.vertices, b.solid.vertices) &&
    typedArraysEqual(a.solid.indices, b.solid.indices) &&
    typedArraysEqual(a.shadowVertices, b.shadowVertices) &&
    typedArraysEqual(a.shadowIndices, b.shadowIndices)
  );
}

export class ArchitecturalLandmarkLayer implements CustomLayerInterface {
  readonly id = 'zen-3d-landmarks';
  readonly type = 'custom' as const;
  readonly renderingMode = '3d' as const;

  private map: maplibregl.Map | null = null;
  private solidProg: WebGLProgram | null = null;
  private shadowProg: WebGLProgram | null = null;
  private solidAttrs: Record<string, number> = {};
  private solidUniforms: Record<string, WebGLUniformLocation | null> = {};
  private shadowAttrs: Record<string, number> = {};
  private shadowUniforms: Record<string, WebGLUniformLocation | null> = {};

  private cpuCache = new Map<string, ArchitecturalLodBundle>();
  private gpuCache = new Map<string, GpuLodBuffers>();
  private modelMat = new Float64Array(16);
  private mvpMat = new Float32Array(16);
  private config: ArchLayerConfig;
  private activeLod: ArchLodTier = 'near';

  constructor(
    private assets: ArchitecturalAsset[],
    initialConfig: ArchLayerConfig,
  ) {
    this.config = { ...initialConfig };
  }

  getActiveLod(): ArchLodTier {
    return this.activeLod;
  }

  /** True only when the WebGL solid shader program successfully compiled and linked. */
  isReady(): boolean {
    return Boolean(this.solidProg);
  }

  getGpuCacheStats(): { entries: number; uniqueBuffers: number } {
    return {
      entries: this.gpuCache.size,
      uniqueBuffers: new Set(this.gpuCache.values()).size,
    };
  }

  updateConfig(partial: Partial<ArchLayerConfig>): void {
    this.config = { ...this.config, ...partial };
    this.map?.triggerRepaint();
  }

  onAdd(map: maplibregl.Map, gl: WebGLRenderingContext | WebGL2RenderingContext): void {
    this.map = map;
    this.gpuCache.clear();

    this.solidProg = linkProgram(gl, ARCH_SOLID_VS, ARCH_SOLID_FS);
    this.shadowProg = linkProgram(gl, ARCH_SHADOW_VS, ARCH_SHADOW_FS);

    if (this.solidProg) {
      for (const name of ['a_pos', 'a_normal', 'a_uv', 'a_matId', 'a_ao', 'a_facadePhase']) {
        this.solidAttrs[name] = gl.getAttribLocation(this.solidProg, name);
      }
      for (const name of [
        'u_mvp',
        'u_sunDir',
        'u_sunColor',
        'u_shadowColor',
        'u_skyColor',
        'u_groundBounce',
        'u_atmosphereTint',
        'u_viewDir',
        'u_keyStrength',
        'u_ambientStrength',
        'u_impressionistMix',
        'u_mullionStrength',
        'u_specularStrength',
        'u_nightWindowStrength',
        'u_saturation',
        'u_opacity',
        'u_heightMeters',
        'u_darkCssFilter',
        'u_matGlass',
        'u_matSteel',
        'u_matStone',
        'u_matConcrete',
        'u_matLouver',
        'u_matSkylight',
        'u_matPlinth',
        'u_matTerracotta',
        'u_matGlazedGold',
        'u_matCobaltTile',
        'u_matRosePearl',
      ]) {
        this.solidUniforms[name] = gl.getUniformLocation(this.solidProg, name);
      }
    }

    if (this.shadowProg) {
      for (const name of ['a_pos', 'a_uv']) {
        this.shadowAttrs[name] = gl.getAttribLocation(this.shadowProg, name);
      }
      for (const name of ['u_mvp', 'u_shadowOffset', 'u_shadowStretch', 'u_shadowTint', 'u_shadowOpacity', 'u_darkCssFilter']) {
        this.shadowUniforms[name] = gl.getUniformLocation(this.shadowProg, name);
      }
    }
  }

  private getOrBuildGpuBuffers(
    gl: WebGLRenderingContext | WebGL2RenderingContext,
    asset: ArchitecturalAsset,
    tier: ArchLodTier,
  ): GpuLodBuffers | null {
    const key = `${asset.landmarkId}:${tier}`;
    const existing = this.gpuCache.get(key);
    if (existing) return existing;

    let bundle = this.cpuCache.get(key);
    const otherTiers: ArchLodTier[] = ['far', 'mid', 'near'].filter(
      (t) => t !== tier,
    ) as ArchLodTier[];

    if (!bundle) {
      bundle = asset.buildLod(tier);
      // Reuse byte-identical sibling tier (e.g. mid === near on 19/33 assets) to eliminate duplicate GPU memory
      for (const otherTier of otherTiers) {
        const otherKey = `${asset.landmarkId}:${otherTier}`;
        const otherBundle = this.cpuCache.get(otherKey);
        if (otherBundle && areLodBundlesEqual(otherBundle, bundle)) {
          bundle = otherBundle;
          break;
        }
      }
      this.cpuCache.set(key, bundle);
    }

    // Even after a style reload clears gpuCache, reuse sibling GPU buffers if cpuCache already shares the same bundle
    for (const otherTier of otherTiers) {
      const otherKey = `${asset.landmarkId}:${otherTier}`;
      if (this.cpuCache.get(otherKey) === bundle) {
        const otherGpu = this.gpuCache.get(otherKey);
        if (otherGpu) {
          this.gpuCache.set(key, otherGpu);
          return otherGpu;
        }
      }
    }

    const solidVbo = gl.createBuffer();
    const solidIbo = gl.createBuffer();
    const shadowVbo = gl.createBuffer();
    const shadowIbo = gl.createBuffer();
    if (!solidVbo || !solidIbo || !shadowVbo || !shadowIbo) return null;

    gl.bindBuffer(gl.ARRAY_BUFFER, solidVbo);
    gl.bufferData(gl.ARRAY_BUFFER, bundle.solid.vertices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, solidIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, bundle.solid.indices, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, shadowVbo);
    gl.bufferData(gl.ARRAY_BUFFER, bundle.shadowVertices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, shadowIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, bundle.shadowIndices, gl.STATIC_DRAW);

    const gpu: GpuLodBuffers = {
      solidVbo,
      solidIbo,
      solidIndexCount: bundle.solid.indices.length,
      shadowVbo,
      shadowIbo,
      shadowIndexCount: bundle.shadowIndices.length,
    };
    this.gpuCache.set(key, gpu);
    return gpu;
  }

  render(
    gl: WebGLRenderingContext | WebGL2RenderingContext,
    options: CustomRenderMethodInput,
  ): void {
    const map = this.map;
    if (!map || !this.config.visible || !this.solidProg) return;

    const zoom = map.getZoom();
    if (zoom < 10.0) return;

    const tier = selectArchLod(zoom);
    this.activeLod = tier;

    // Gentle opacity fade-in between zoom 10.0 and 11.0 so distant landmarks hand off cleanly from 2D SVG
    const opacity = Math.max(0, Math.min(1, (zoom - 10.0) / 1.0));
    if (opacity < 0.02) return;

    // Viewport bounds culling padded by ±0.15° so tall skyscrapers never pop at viewport edges
    const bounds = map.getBounds();
    const minLng = bounds.getWest() - 0.15;
    const maxLng = bounds.getEast() + 0.15;
    const minLat = bounds.getSouth() - 0.15;
    const maxLat = bounds.getNorth() + 0.15;

    const isDarkMap = this.config.mapStyle === 'amap-dark';
    const tod: ArchTimeOfDay =
      this.config.lightingId === 'auto'
        ? resolveAutoTimeOfDay(isDarkMap)
        : this.config.lightingId;
    const lighting = getArchLightingConfig(this.config.styleId, tod);

    const baseMatrix =
      options.defaultProjectionData?.mainMatrix ?? options.modelViewProjectionMatrix;

    // Compute camera look-back direction in world (East, North, Up) for accurate Fresnel reflection
    const mapBearingRad = (map.getBearing() * Math.PI) / 180;
    const mapPitchRad = (map.getPitch() * Math.PI) / 180;
    const worldViewDir: [number, number, number] = [
      -Math.sin(mapBearingRad) * Math.sin(mapPitchRad),
      -Math.cos(mapBearingRad) * Math.sin(mapPitchRad),
      Math.max(0.18, Math.cos(mapPitchRad)),
    ];

    // Standard MapLibre premultiplied alpha blending + depth testing
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);

    for (const asset of this.assets) {
      const anchored = toMapCoord(asset.coord, this.config.mapStyle);
      if (
        anchored.lng < minLng ||
        anchored.lng > maxLng ||
        anchored.lat < minLat ||
        anchored.lat > maxLat
      ) {
        continue;
      }

      const gpu = this.getOrBuildGpuBuffers(gl, asset, tier);
      if (!gpu) continue;

      const mc = maplibregl.MercatorCoordinate.fromLngLat([anchored.lng, anchored.lat], 0);
      const scale = mc.meterInMercatorCoordinateUnits() * (asset.miniatureScale ?? 1.0);
      const bearingRad = (asset.bearingDeg * Math.PI) / 180;

      buildModelMatrixD(mc.x, mc.y, mc.z, scale, bearingRad, this.modelMat);
      mat4MultiplyD(baseMatrix, this.modelMat, this.mvpMat);

      // 1) Soft grounded architectural contact shadow (depth write off so tower sits cleanly on top)
      if (this.shadowProg) {
        gl.depthMask(false);
        gl.useProgram(this.shadowProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, gpu.shadowVbo);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gpu.shadowIbo);

        const sPos = this.shadowAttrs.a_pos;
        const sUv = this.shadowAttrs.a_uv;
        if (sPos >= 0) {
          gl.enableVertexAttribArray(sPos);
          gl.vertexAttribPointer(sPos, 3, gl.FLOAT, false, 20, 0);
        }
        if (sUv >= 0) {
          gl.enableVertexAttribArray(sUv);
          gl.vertexAttribPointer(sUv, 2, gl.FLOAT, false, 20, 12);
        }

        const sunHoriz = Math.hypot(lighting.sunDir[0], lighting.sunDir[1]) || 1;
        const offX = (-lighting.sunDir[0] / sunHoriz) * 64;
        const offY = (-lighting.sunDir[1] / sunHoriz) * 64;

        gl.uniformMatrix4fv(this.shadowUniforms.u_mvp, false, this.mvpMat);
        gl.uniform2f(this.shadowUniforms.u_shadowOffset, offX, offY);
        gl.uniform1f(this.shadowUniforms.u_shadowStretch, lighting.shadowStretch);
        gl.uniform3f(
          this.shadowUniforms.u_shadowTint,
          lighting.shadowColor[0] * 0.22,
          lighting.shadowColor[1] * 0.26,
          lighting.shadowColor[2] * 0.44,
        );
        gl.uniform1f(this.shadowUniforms.u_shadowOpacity, lighting.shadowOpacity * opacity);
        gl.uniform1f(this.shadowUniforms.u_darkCssFilter, isDarkMap ? 1.0 : 0.0);
        gl.drawElements(gl.TRIANGLES, gpu.shadowIndexCount, gl.UNSIGNED_SHORT, 0);
      }

      // 2) Solid 3D architectural miniature geometry
      gl.depthMask(true);
      gl.useProgram(this.solidProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, gpu.solidVbo);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gpu.solidIbo);

      const strideBytes = ARCH_VERTEX_STRIDE_FLOATS * 4;
      const bind = (name: string, size: number, offsetFloats: number) => {
        const loc = this.solidAttrs[name];
        if (loc === undefined || loc < 0) return;
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, strideBytes, offsetFloats * 4);
      };
      bind('a_pos', 3, 0);
      bind('a_normal', 3, 3);
      bind('a_uv', 2, 6);
      bind('a_matId', 1, 8);
      bind('a_ao', 1, 9);
      bind('a_facadePhase', 1, 10);

      // Rotate view vector into asset local space
      const cb = Math.cos(-bearingRad);
      const sb = Math.sin(-bearingRad);
      const localVx = worldViewDir[0] * cb - worldViewDir[1] * sb;
      const localVy = worldViewDir[0] * sb + worldViewDir[1] * cb;

      const u = this.solidUniforms;
      gl.uniformMatrix4fv(u.u_mvp, false, this.mvpMat);
      gl.uniform3f(u.u_sunDir, lighting.sunDir[0], lighting.sunDir[1], lighting.sunDir[2]);
      gl.uniform3f(u.u_sunColor, lighting.sunColor[0], lighting.sunColor[1], lighting.sunColor[2]);
      gl.uniform3f(u.u_shadowColor, lighting.shadowColor[0], lighting.shadowColor[1], lighting.shadowColor[2]);
      gl.uniform3f(u.u_skyColor, lighting.skyColor[0], lighting.skyColor[1], lighting.skyColor[2]);
      gl.uniform3f(u.u_groundBounce, lighting.groundBounce[0], lighting.groundBounce[1], lighting.groundBounce[2]);
      gl.uniform3f(u.u_atmosphereTint, lighting.atmosphereTint[0], lighting.atmosphereTint[1], lighting.atmosphereTint[2]);
      gl.uniform3f(u.u_viewDir, localVx, localVy, worldViewDir[2]);

      gl.uniform1f(u.u_keyStrength, lighting.keyStrength);
      gl.uniform1f(u.u_ambientStrength, lighting.ambientStrength);
      gl.uniform1f(u.u_impressionistMix, lighting.impressionistMix);
      gl.uniform1f(u.u_mullionStrength, lighting.mullionStrength);
      gl.uniform1f(u.u_specularStrength, lighting.specularStrength);
      gl.uniform1f(u.u_nightWindowStrength, lighting.nightWindowStrength);
      gl.uniform1f(u.u_saturation, lighting.saturation);
      gl.uniform1f(u.u_opacity, opacity);
      gl.uniform1f(u.u_heightMeters, asset.realHeightMeters);
      gl.uniform1f(u.u_darkCssFilter, isDarkMap ? 1.0 : 0.0);

      const tint = asset.paletteTint;
      const gCol = tint?.glass ?? lighting.matGlass;
      const stCol = tint?.steel ?? lighting.matSteel;
      const snCol = tint?.stone ?? lighting.matStone;
      const tcCol = tint?.terracotta ?? lighting.matTerracotta;
      const ggCol = tint?.glazedGold ?? lighting.matGlazedGold;
      const ctCol = tint?.cobaltTile ?? lighting.matCobaltTile;
      const rpCol = tint?.rosePearl ?? lighting.matRosePearl;

      gl.uniform3f(u.u_matGlass, gCol[0], gCol[1], gCol[2]);
      gl.uniform3f(u.u_matSteel, stCol[0], stCol[1], stCol[2]);
      gl.uniform3f(u.u_matStone, snCol[0], snCol[1], snCol[2]);
      gl.uniform3f(u.u_matConcrete, lighting.matConcrete[0], lighting.matConcrete[1], lighting.matConcrete[2]);
      gl.uniform3f(u.u_matLouver, lighting.matLouver[0], lighting.matLouver[1], lighting.matLouver[2]);
      gl.uniform3f(u.u_matSkylight, lighting.matSkylight[0], lighting.matSkylight[1], lighting.matSkylight[2]);
      gl.uniform3f(u.u_matPlinth, lighting.matPlinth[0], lighting.matPlinth[1], lighting.matPlinth[2]);
      gl.uniform3f(u.u_matTerracotta, tcCol[0], tcCol[1], tcCol[2]);
      gl.uniform3f(u.u_matGlazedGold, ggCol[0], ggCol[1], ggCol[2]);
      gl.uniform3f(u.u_matCobaltTile, ctCol[0], ctCol[1], ctCol[2]);
      gl.uniform3f(u.u_matRosePearl, rpCol[0], rpCol[1], rpCol[2]);

      gl.drawElements(gl.TRIANGLES, gpu.solidIndexCount, gl.UNSIGNED_SHORT, 0);
    }

    gl.depthMask(true);
  }

  onRemove(_map: maplibregl.Map, gl: WebGLRenderingContext | WebGL2RenderingContext): void {
    const uniqueGpu = new Set(this.gpuCache.values());
    uniqueGpu.forEach((gpu) => {
      gl.deleteBuffer(gpu.solidVbo);
      gl.deleteBuffer(gpu.solidIbo);
      gl.deleteBuffer(gpu.shadowVbo);
      gl.deleteBuffer(gpu.shadowIbo);
    });
    this.gpuCache.clear();
    if (this.solidProg) gl.deleteProgram(this.solidProg);
    if (this.shadowProg) gl.deleteProgram(this.shadowProg);
    this.solidProg = null;
    this.shadowProg = null;
    this.map = null;
  }
}
