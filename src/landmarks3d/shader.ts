/**
 * WebGL1-compatible architectural GLSL shaders for Architectural Impressionism landmarks.
 * Zero derivatives (no dFdx/fwidth extension dependency), zero noisy textures, zero neon/bloom.
 */

export const ARCH_SOLID_VS = `
  attribute vec3 a_pos;
  attribute vec3 a_normal;
  attribute vec2 a_uv;
  attribute float a_matId;
  attribute float a_ao;
  attribute float a_facadePhase;

  uniform mat4 u_mvp;

  varying vec3 v_localPos;
  varying vec3 v_normal;
  varying vec2 v_uv;
  varying float v_matId;
  varying float v_ao;
  varying float v_facadePhase;

  void main() {
    gl_Position = u_mvp * vec4(a_pos, 1.0);
    v_localPos = a_pos;
    v_normal = a_normal;
    v_uv = a_uv;
    v_matId = a_matId;
    v_ao = a_ao;
    v_facadePhase = a_facadePhase;
  }
`;

export const ARCH_SOLID_FS = `
  precision mediump float;

  uniform vec3 u_sunDir;
  uniform vec3 u_sunColor;
  uniform vec3 u_shadowColor;
  uniform vec3 u_skyColor;
  uniform vec3 u_groundBounce;
  uniform vec3 u_atmosphereTint;
  uniform vec3 u_viewDir;

  uniform float u_keyStrength;
  uniform float u_ambientStrength;
  uniform float u_impressionistMix;
  uniform float u_mullionStrength;
  uniform float u_specularStrength;
  uniform float u_nightWindowStrength;
  uniform float u_saturation;
  uniform float u_opacity;
  uniform float u_heightMeters;
  uniform float u_darkCssFilter;

  uniform vec3 u_matGlass;
  uniform vec3 u_matSteel;
  uniform vec3 u_matStone;
  uniform vec3 u_matConcrete;
  uniform vec3 u_matLouver;
  uniform vec3 u_matSkylight;
  uniform vec3 u_matPlinth;
  uniform vec3 u_matTerracotta;
  uniform vec3 u_matGlazedGold;
  uniform vec3 u_matCobaltTile;
  uniform vec3 u_matRosePearl;

  varying vec3 v_localPos;
  varying vec3 v_normal;
  varying vec2 v_uv;
  varying float v_matId;
  varying float v_ao;
  varying float v_facadePhase;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  // Exact inverse of .zen-map-dark CSS filter:
  // invert(0.93) hue-rotate(198deg) saturate(0.34) brightness(0.82) contrast(1.08)
  vec3 undoDarkMapCssFilter(vec3 target) {
    vec3 c = (target - 0.5) / 1.08 + 0.5;
    c = c / 0.82;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(l), c, 1.0 / 0.34);
    float cosA = -0.9510565;
    float sinA = 0.3090170;
    mat3 hueInv = mat3(
      0.213 + cosA * 0.787 - sinA * 0.213, 0.213 - cosA * 0.213 + sinA * 0.143, 0.213 - cosA * 0.213 - sinA * 0.787,
      0.715 - cosA * 0.715 - sinA * 0.715, 0.715 + cosA * 0.285 + sinA * 0.140, 0.715 - cosA * 0.715 + sinA * 0.715,
      0.072 - cosA * 0.072 + sinA * 0.928, 0.072 - cosA * 0.072 - sinA * 0.283, 0.072 + cosA * 0.928 + sinA * 0.072
    );
    c = hueInv * c;
    c = (0.93 - c) / 0.86;
    return clamp(c, 0.0, 1.0);
  }

  void main() {
    vec3 N = normalize(v_normal);
    vec3 L = normalize(u_sunDir);
    vec3 V = normalize(u_viewDir);
    vec3 H = normalize(L + V);

    float ndotl = dot(N, L);
    float diffuseTerm = max(ndotl, 0.0);
    // Soft half-Lambert wrap for refined miniature architectural light transition
    float wrapDiffuse = clamp((ndotl + 0.28) / 1.28, 0.0, 1.0);
    float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 3.0);
    float upFactor = clamp(N.z * 0.5 + 0.5, 0.0, 1.0);
    float hNorm = clamp(v_localPos.z / max(u_heightMeters, 1.0), 0.0, 1.0);

    // Select restrained architectural material albedo
    vec3 baseColor = u_matConcrete;
    float roughness = 0.78;
    float isGlass = 0.0;
    float isSteel = 0.0;
    float isLouver = 0.0;
    float isSkylight = 0.0;
    float isTileRoof = 0.0;
    float isTerracotta = 0.0;
    float isRosePearl = 0.0;

    if (v_matId < 0.5) {
      baseColor = u_matGlass;
      roughness = 0.26;
      isGlass = 1.0;
    } else if (v_matId < 1.5) {
      baseColor = u_matSteel;
      roughness = 0.36;
      isSteel = 1.0;
    } else if (v_matId < 2.5) {
      baseColor = u_matStone;
      roughness = 0.72;
    } else if (v_matId < 3.5) {
      baseColor = u_matConcrete;
      roughness = 0.86;
    } else if (v_matId < 4.5) {
      baseColor = u_matLouver;
      roughness = 0.65;
      isLouver = 1.0;
    } else if (v_matId < 5.5) {
      baseColor = u_matSkylight;
      roughness = 0.22;
      isSkylight = 1.0;
    } else if (v_matId < 6.5) {
      baseColor = u_matPlinth;
      roughness = 0.88;
    } else if (v_matId < 7.5) {
      baseColor = u_matTerracotta;
      roughness = 0.78;
      isTerracotta = 1.0;
    } else if (v_matId < 8.5) {
      baseColor = u_matGlazedGold;
      roughness = 0.38;
      isTileRoof = 1.0;
    } else if (v_matId < 9.5) {
      baseColor = u_matCobaltTile;
      roughness = 0.34;
      isTileRoof = 1.0;
    } else {
      baseColor = u_matRosePearl;
      roughness = 0.30;
      isRosePearl = 1.0;
    }

    // Subtle procedural variation per facade / floor (never blotchy oil paint!)
    float verticalTone = 0.96 + 0.08 * hNorm;
    baseColor *= verticalTone;

    vec3 emissiveNight = vec3(0.0);

    // Procedural architectural curtain-wall glazing (zero moiré, height-gentle mullions)
    if (isGlass > 0.5 && abs(N.z) < 0.75) {
      float floorH = 4.5;   // realistic Shenzhen supertall office floor height (~4.5m)
      float bayW = 3.0;     // curtain-wall module width (~3.0m)
      float fy = fract(v_uv.y / floorH);
      float fx = fract(v_uv.x / bayW + v_facadePhase);

      float floorSlab = 1.0 - smoothstep(0.0, 0.24, fy) * smoothstep(1.0, 0.86, fy);
      float mullionLine = 1.0 - smoothstep(0.0, 0.14, fx) * smoothstep(1.0, 0.88, fx);
      float spandrel = smoothstep(0.80, 0.95, fy);

      vec2 cellId = vec2(floor(v_uv.x / bayW + v_facadePhase * 11.0), floor(v_uv.y / floorH));
      float cellRand = hash21(cellId);
      float stripRand = hash21(vec2(floor(cellId.x * 0.25), cellId.y));

      // Gentle optical variation across adjacent panes (like real low-iron glass bays)
      baseColor *= 0.91 + 0.16 * (cellRand * 0.5 + stripRand * 0.5);

      // Subtle architectural mullion & spandrel relief scaled by style
      float gridDarken = (spandrel * 0.18 + mullionLine * 0.12 + floorSlab * 0.06) * u_mullionStrength;
      baseColor = mix(baseColor, u_matLouver * 0.92, clamp(gridDarken, 0.0, 0.42));

      // Restrained warm interior office lights at dusk/night (ZERO neon/cyberpunk!)
      if (u_nightWindowStrength > 0.01) {
        float litMask = step(0.68, stripRand * 0.65 + cellRand * 0.45);
        float windowInterior = (1.0 - spandrel) * smoothstep(0.08, 0.22, fx) * smoothstep(0.92, 0.78, fx) * smoothstep(0.10, 0.24, fy);
        // Sky-deck / observation gallery band receives a quiet continuous warm glow on supertalls
        float isGallery = smoothstep(0.86, 0.885, hNorm) * (1.0 - smoothstep(0.93, 0.955, hNorm));
        float galleryBand = isGallery * 0.68 * windowInterior;
        float officeBand = litMask * windowInterior * (0.35 + 0.65 * cellRand);
        vec3 warmIvory = mix(vec3(0.98, 0.87, 0.68), vec3(0.99, 0.94, 0.84), cellRand);
        emissiveNight += warmIvory * (officeBand + galleryBand) * u_nightWindowStrength * 0.82;
      }
    }

    // Subtle horizontal louvers on mechanical / refuge belt-truss bands
    if (isLouver > 0.5 && abs(N.z) < 0.75) {
      float louverStripe = 0.82 + 0.18 * sin(v_uv.y * 2.8);
      baseColor *= louverStripe;
    }

    // Satin brushed 316L stainless-steel micro-sheen (subtle vertical grain + chamfer edge highlight)
    if (isSteel > 0.5) {
      float brushGrain = 0.965 + 0.035 * sin(v_uv.x * 2.2 + v_facadePhase * 17.0);
      baseColor *= brushGrain;
      float edgeGlint = fresnel * 0.24 * (0.35 + 0.65 * diffuseTerm);
      baseColor = mix(baseColor, mix(u_sunColor, vec3(0.98), 0.45), edgeGlint);
    }

    // Subtle skylight roof pane grid
    if (isSkylight > 0.5) {
      float gx = smoothstep(0.0, 0.08, fract(v_uv.x / 4.2)) * smoothstep(1.0, 0.92, fract(v_uv.x / 4.2));
      float gy = smoothstep(0.0, 0.08, fract(v_uv.y / 4.2)) * smoothstep(1.0, 0.92, fract(v_uv.y / 4.2));
      baseColor = mix(u_matSteel * 0.82, baseColor, gx * gy * 0.65 + 0.35);
      if (u_nightWindowStrength > 0.01) {
        emissiveNight += vec3(0.95, 0.86, 0.70) * u_nightWindowStrength * 0.24;
      }
    }

    // === Impressionist Light & Color Model ===
    // Warm sunlit planes vs luminous cool slate-blue/lavender shadow planes
    vec3 skyFill = mix(u_groundBounce, u_skyColor, upFactor);
    vec3 shadowFill = mix(skyFill, u_shadowColor, 0.46 + 0.50 * u_impressionistMix);
    float shadowFactor = 1.0 - wrapDiffuse;
    vec3 ambientTerm = baseColor * shadowFill * u_ambientStrength * (0.76 + 0.34 * shadowFactor);
    vec3 keyTerm = baseColor * u_sunColor * wrapDiffuse * u_keyStrength;

    // Subtle heritage brick / plaster horizontal course bands
    if (isTerracotta > 0.5 && abs(N.z) < 0.75) {
      float course = 0.93 + 0.07 * sin(v_uv.y * 1.9 + v_facadePhase * 12.0);
      baseColor *= course;
    }

    // Subtle glazed imperial roof tile flutes
    if (isTileRoof > 0.5) {
      float tileRib = 0.89 + 0.11 * sin(v_uv.x * 2.4 + v_facadePhase * 9.0);
      baseColor *= tileRib;
    }

    // Satin anodized rose-pearl architectural shell (e.g. Oriental Pearl spheres)
    if (isRosePearl > 0.5) {
      float pearlSheen = fresnel * 0.34 * (0.4 + 0.6 * diffuseTerm);
      baseColor = mix(baseColor, mix(u_sunColor, vec3(0.99, 0.95, 0.96), 0.55), pearlSheen);
      if (u_nightWindowStrength > 0.01) {
        emissiveNight += vec3(0.98, 0.84, 0.88) * u_nightWindowStrength * 0.18;
      }
    }

    // Gentle sky-dome Fresnel reflection on glass, satin steel, glazed tile & rose-pearl shells
    float reflStrength = (isGlass * 0.42 + isSkylight * 0.44 + isSteel * 0.24 + isTileRoof * 0.18 + isRosePearl * 0.28) * fresnel;
    vec3 reflectionTerm = mix(u_skyColor, u_sunColor, diffuseTerm * 0.35) * reflStrength;

    // Soft restrained specular highlight (architectural brushed steel / low-iron glass)
    float specPower = mix(28.0, 12.0, roughness);
    float specRaw = pow(max(dot(N, H), 0.0), specPower);
    float specMask = isGlass * 0.85 + isSkylight * 0.9 + isSteel * 0.74 + isTileRoof * 0.52 + isRosePearl * 0.66 + (1.0 - isGlass - isSteel - isSkylight - isTileRoof - isRosePearl) * 0.12;
    vec3 specTerm = u_sunColor * specRaw * specMask * u_specularStrength * (0.45 + 0.55 * diffuseTerm);

    // Subtle vertical Impressionist atmospheric gradient (base slightly grounded, crown kissed by sky light)
    vec3 color = (ambientTerm + keyTerm) * mix(0.74, 1.05, clamp(v_ao, 0.0, 1.0)) + reflectionTerm + specTerm + emissiveNight;
    color = mix(color, u_atmosphereTint * (0.80 + 0.20 * wrapDiffuse), hNorm * 0.20 * u_impressionistMix);

    // Gentle ground contact softening on plinth edge
    float baseGroundAO = smoothstep(-0.2, 16.0, v_localPos.z);
    color *= mix(0.86, 1.0, baseGroundAO);

    // Desaturate slightly toward editorial architectural palette
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    color = mix(vec3(luma), color, u_saturation);
    color = clamp(color, 0.0, 1.0);

    if (u_darkCssFilter > 0.5) {
      color = min(color, vec3(0.82));
      color = undoDarkMapCssFilter(color);
    }

    gl_FragColor = vec4(color * u_opacity, u_opacity);
  }
`;

export const ARCH_SHADOW_VS = `
  attribute vec3 a_pos;
  attribute vec2 a_uv;

  uniform mat4 u_mvp;
  uniform vec2 u_shadowOffset;
  uniform float u_shadowStretch;

  varying vec2 v_uv;

  void main() {
    // Stretch tail slightly opposite sun direction while keeping footprint anchored
    vec2 stretched = a_pos.xy + u_shadowOffset * (0.45 + 0.55 * u_shadowStretch);
    gl_Position = u_mvp * vec4(stretched, a_pos.z, 1.0);
    v_uv = a_uv;
  }
`;

export const ARCH_SHADOW_FS = `
  precision mediump float;

  uniform vec3 u_shadowTint;
  uniform float u_shadowOpacity;
  uniform float u_darkCssFilter;

  varying vec2 v_uv;

  vec3 undoDarkMapCssFilter(vec3 target) {
    vec3 c = (target - 0.5) / 1.08 + 0.5;
    c = c / 0.82;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(l), c, 1.0 / 0.34);
    float cosA = -0.9510565;
    float sinA = 0.3090170;
    mat3 hueInv = mat3(
      0.213 + cosA * 0.787 - sinA * 0.213, 0.213 - cosA * 0.213 + sinA * 0.143, 0.213 - cosA * 0.213 - sinA * 0.787,
      0.715 - cosA * 0.715 - sinA * 0.715, 0.715 + cosA * 0.285 + sinA * 0.140, 0.715 - cosA * 0.715 + sinA * 0.715,
      0.072 - cosA * 0.072 + sinA * 0.928, 0.072 - cosA * 0.072 - sinA * 0.283, 0.072 + cosA * 0.928 + sinA * 0.072
    );
    c = hueInv * c;
    c = (0.93 - c) / 0.86;
    return clamp(c, 0.0, 1.0);
  }

  void main() {
    // Soft radial contact shadow grounded softly onto the city block
    float d = length(v_uv);
    float falloff = smoothstep(1.0, 0.08, d);
    float a = falloff * falloff * u_shadowOpacity;
    if (a < 0.005) discard;
    vec3 tint = u_darkCssFilter > 0.5 ? undoDarkMapCssFilter(u_shadowTint) : u_shadowTint;
    gl_FragColor = vec4(tint * a, a);
  }
`;
