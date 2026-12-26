/**
 * Living Motion V3.0 GLSL Shaders (WebGL1 compatible).
 * ZERO bumpy plastic-film Phong specular!
 * ZERO muddy gray troughs!
 * 4 genuinely distinct material & geometry rendering modes:
 *   Mode 0: Celestial Silk  (Sky × Journey)
 *   Mode 1: Spirit Ink      (Spirit Blossom × Splatoon 3)
 *   Mode 2: Velocity Bloom  (Mario Kart 8 × Strava)
 *   Mode 3: Living Motion   (Original Flagship Candidate)
 */

export const TRAIL_V3_VS = `
  attribute vec2 a_pos;
  attribute vec2 a_uv;        // u: 0 tail -> 1 head, v: 0 left edge -> 1 right edge
  attribute float a_alpha;
  attribute float a_dissolve;
  attribute float a_curvature;
  attribute float a_speed;

  uniform vec2 u_resolution;

  varying vec2 v_uv;
  varying float v_alpha;
  varying float v_dissolve;
  varying float v_curvature;
  varying float v_speed;

  void main() {
    vec2 clip = (a_pos / u_resolution) * 2.0 - 1.0;
    gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
    v_uv = a_uv;
    v_alpha = a_alpha;
    v_dissolve = a_dissolve;
    v_curvature = a_curvature;
    v_speed = a_speed;
  }
`;

export const TRAIL_V3_FS = `
  precision mediump float;

  uniform float u_time;
  uniform float u_mode;             // 0 Silk, 1 Ink, 2 Velocity, 3 Living Motion
  uniform float u_isDark;
  uniform float u_opacity;
  uniform float u_textureDensity;
  uniform float u_highlight;
  uniform float u_edgeBreakup;
  uniform float u_artIntensity;
  uniform float u_accelNorm;

  uniform vec3 u_coreA;
  uniform vec3 u_coreB;
  uniform vec3 u_luminousCore;
  uniform vec3 u_edgeInk;
  uniform vec3 u_accentSpark;

  varying vec2 v_uv;
  varying float v_alpha;
  varying float v_dissolve;
  varying float v_curvature;
  varying float v_speed;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.53);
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
      p = p * 2.03 + vec2(3.1, 7.4);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float u = v_uv.x;                 // 0 tail -> 1 head
    float v = v_uv.y * 2.0 - 1.0;     // -1 .. +1 across width
    float absV = abs(v);

    // Theme gradient harmonized smoothly with avatar ring (head = coreB, mid/tail = coreA)
    float gradT = clamp(u * 0.85 + 0.15 * sin(u * 3.1 + v * 0.6), 0.0, 1.0);
    vec3 themeHue = mix(u_coreA, u_coreB, gradT);

    // Continuous directional flow coordinates along the trajectory tangent
    float flowPhase = u * 8.0 - u_time * (1.8 + v_speed * 2.4);
    float grainA = fbm(vec2(u * 9.5 - u_time * 1.15, v * 2.6 + 1.3));
    float grainB = fbm(vec2(u * 18.0 - u_time * 1.85, v * 5.2 + 5.7));

    vec3 col = themeHue;
    float mask = 1.0;
    float bodyAlpha = 1.0;

    if (u_mode < 0.5) {
      // === MODE 0: A. CELESTIAL SILK (Sky × Journey) ===
      // Pure luminous woven silk: ivory center spine, flowing longitudinal fabric fibers, zero plastic bumps
      float edgeWave = (grainA - 0.5) * 0.16 * u_edgeBreakup * (1.0 - u * 0.45);
      float sdf = absV + edgeWave;
      mask = smoothstep(1.0, 0.72, sdf);

      // Smooth woven silk-thread fibers streaming along tangent
      float waveOffset = sin(u * 11.0 - u_time * 2.6) * 0.18 * u_artIntensity;
      float fiberFreq = mix(5.0, 15.0, u_textureDensity);
      float silkThreads = 0.5 + 0.5 * sin((v - waveOffset) * fiberFreq + grainA * 1.8);
      silkThreads = pow(silkThreads, 1.5);

      // Crisp warm-ivory luminous spine (Sky cape light core — distinctly broader & airier!)
      float spine = exp(-pow((v - waveOffset * 0.45) * 2.15, 2.0));
      col = mix(themeHue, mix(themeHue, u_luminousCore, 0.55), silkThreads * 0.56 * u_textureDensity);
      col = mix(col, u_luminousCore, spine * (0.62 + 0.36 * u_highlight));

      // Gentle cloth fold tonal warmth along side wings (NOT sharp plastic Phong!)
      float wingDepth = smoothstep(0.42, 0.92, absV);
      col = mix(col, u_edgeInk, wingDepth * (u_isDark > 0.5 ? 0.16 : 0.24));

      // Longitudinal strand erosion during stop dissolution
      float strandErode = smoothstep(1.0 - v_dissolve - 0.22, 1.0 - v_dissolve + 0.18, grainA * 0.55 + (1.0 - absV) * 0.45);
      bodyAlpha = mask * (0.66 + 0.32 * (1.0 - absV)) * strandErode;

    } else if (u_mode < 1.5) {
      // === MODE 1: B. SPIRIT INK (Spirit Blossom × Splatoon 3) ===
      // Crisp SDF organic ink silhouette, high pigment opacity, authentic watercolor edge pooling!
      float inkWave = (grainA - 0.5) * 0.34 * u_edgeBreakup * (1.0 - u * 0.30);
      float dryBrush = (grainB - 0.5) * 0.20 * u_edgeBreakup * (1.0 - u * 0.50);
      float sdf = absV + inkWave + dryBrush;

      // Crisp painterly edge (NOT blurry fog!)
      float edgeSoft = mix(0.045, 0.095, 1.0 - u_edgeBreakup * 0.4);
      mask = smoothstep(0.94, 0.94 - edgeSoft, sdf);

      // Dry-brush directional striations running along the stroke
      float brushStreaks = fbm(vec2(u * 4.5 - u_time * 0.4, v * 12.5 * (0.5 + 0.7 * u_textureDensity)));
      float flyingWhite = smoothstep(0.28, 0.48, brushStreaks + u * 0.32 - (1.0 - v_dissolve) * 0.52);

      // Authentic watercolor pigment-pooling darkened edge ring (Riot Spirit Blossom technique!)
      float poolBand = smoothstep(0.42, 0.84, sdf) * mask;
      col = mix(themeHue * 1.06, u_coreB, smoothstep(0.2, 0.8, grainA));
      col = mix(col, u_edgeInk, poolBand * (u_isDark > 0.5 ? 0.42 : 0.72));

      // Subtle inner bright wash accent near head shoulder
      float innerWash = (1.0 - smoothstep(0.0, 0.54, absV)) * (0.5 + 0.5 * u);
      col = mix(col, u_luminousCore, innerWash * 0.24 * u_highlight);

      // Clean Splatoon-like glossy meniscus glint strictly hugging ONE sunlit edge
      float meniscus = smoothstep(0.60, 0.76, v) * smoothstep(0.90, 0.78, v) * u_highlight;
      col = mix(col, u_luminousCore, meniscus * 0.58);

      // Tail & dissolution break cleanly into tapered dry-brush streaks
      float tailErode = smoothstep(0.04, 0.44, u * 0.85 + brushStreaks * 0.58 - (1.0 - v_dissolve) * 0.72);
      bodyAlpha = mask * mix(0.62, 1.0, flyingWhite) * tailErode;

    } else if (u_mode < 2.5) {
      // === MODE 2: C. VELOCITY BLOOM (Mario Kart 8 × Strava) ===
      // Crisp aerodynamic twin-rail drafting channel reacting cleanly to speed, braking & turns!
      float tighten = mix(0.92, 0.78, v_speed);
      float sdf = absV / tighten;
      mask = smoothstep(1.0, 0.86, sdf);

      // Signature twin-rail drafting geometry with sleek recessed dark center channel
      float railMask = smoothstep(0.26, 0.46, absV) * smoothstep(0.82, 0.62, absV);
      float centerChannel = 1.0 - smoothstep(0.0, 0.24, absV);
      float slipPulse = 0.5 + 0.5 * sin(flowPhase * 2.8 - absV * 5.0);
      float speedStreaks = smoothstep(0.25, 0.85, slipPulse * (0.4 + 0.6 * v_speed)) * u_textureDensity;

      // Turn banking shifts energy smoothly toward the outer curve edge
      float turnSide = clamp(v_curvature * 28.0, -1.0, 1.0);
      float outerBank = smoothstep(0.15, 0.85, v * turnSide);

      // Crisp dark/deep-tinted anchor margin so twin rails pop sharply on busy streets
      float border = smoothstep(0.76, 0.96, sdf);
      col = mix(themeHue, u_edgeInk, centerChannel * (u_isDark > 0.5 ? 0.58 : 0.45));
      col = mix(col, u_accentSpark, outerBank * 0.65 + max(0.0, u_accelNorm) * 0.35);
      col = mix(col, u_luminousCore, railMask * (0.48 + 0.46 * speedStreaks * u_highlight));
      col = mix(col, u_edgeInk, border * (u_isDark > 0.5 ? 0.28 : 0.50));

      float tailFade = smoothstep(0.0, 0.26, u * 0.92 + railMask * 0.16 - (1.0 - v_dissolve) * 0.65);
      bodyAlpha = mask * (0.88 - centerChannel * 0.24 + railMask * 0.12) * tailFade;

    } else {
      // === MODE 3: D. LIVING MOTION (Flagship Original Default Candidate) ===
      // Curated balance: pure high-clarity body + flowing silk core + gentle ink pooling edge + kinematic life
      float edgeWave = (grainA - 0.5) * 0.20 * u_edgeBreakup * (1.0 - u * 0.48);
      float sdf = absV + edgeWave;
      mask = smoothstep(0.96, 0.84, sdf);

      // Crisp directional inner silk fibers
      float silkWave = sin(u * 9.5 - u_time * 2.1) * 0.12 * u_artIntensity;
      float threadFreq = mix(4.0, 11.0, u_textureDensity);
      float threads = pow(0.5 + 0.5 * sin((v - silkWave) * threadFreq + grainA * 1.4), 1.6);

      // Watercolor edge pooling & contrast rim anchored cleanly on light & dark maps
      float rimPool = smoothstep(0.56, 0.90, sdf);
      float spine = exp(-pow((v - silkWave * 0.4) * 3.1, 2.0));

      // Subtle outer-curve luminous warmth
      float turnAccent = smoothstep(0.2, 0.88, v * clamp(v_curvature * 24.0, -1.0, 1.0));

      col = mix(themeHue, u_accentSpark, turnAccent * 0.28 * u_artIntensity);
      col = mix(col, mix(themeHue, u_luminousCore, 0.42), threads * 0.34 * u_textureDensity);
      col = mix(col, u_luminousCore, spine * (0.42 + 0.40 * u_highlight));
      col = mix(col, u_edgeInk, rimPool * (u_isDark > 0.5 ? 0.28 : 0.54));

      // 5-stage artistic erosion near tail and during stop dissolution
      float brushMask = fbm(vec2(u * 5.8 - u_time * 0.65, v * 8.5));
      float tailErode = smoothstep(
        0.04,
        0.38,
        u * 0.92 + brushMask * 0.44 * u_edgeBreakup - (1.0 - v_dissolve) * 0.72
      );
      bodyAlpha = mask * (0.88 + 0.12 * spine) * tailErode;
    }

    // Head softens gracefully right underneath the avatar collar (never pops above ring)
    float headCap = smoothstep(1.01, 0.96, u) * 0.88 + 0.12;
    float finalAlpha = clamp(bodyAlpha * v_alpha * u_opacity * headCap, 0.0, 1.0);
    if (finalAlpha < 0.01) discard;

    // Premultiplied alpha output matching standard WebGL compositing
    gl_FragColor = vec4(clamp(col, 0.0, 1.0) * finalAlpha, finalAlpha);
  }
`;
