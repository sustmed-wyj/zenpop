import type { ArchStyleId, ArchTimeOfDay } from './types';

export type RGB = [number, number, number]; // linear-ish sRGB 0..1

export interface ArchLightingConfig {
  styleId: ArchStyleId;
  timeOfDay: ArchTimeOfDay;
  sunDir: [number, number, number];     // unit vector in local (East, North, Up)
  sunColor: RGB;                        // warm directional sunlit face tint
  shadowColor: RGB;                     // cool chromatic ambient/shadow fill
  skyColor: RGB;                        // upper hemisphere sky reflection
  groundBounce: RGB;                    // warm subtle lower-bounce fill
  keyStrength: number;
  ambientStrength: number;
  impressionistMix: number;             // 0..1 warm/cool color-play & vertical atmospheric shift
  mullionStrength: number;              // 0..1 architectural curtain-wall window grid relief
  specularStrength: number;             // 0..1 satin metal / glass highlight (restrained!)
  nightWindowStrength: number;          // 0..1 warm architectural interior bay lighting
  saturation: number;                   // overall material saturation multiplier
  shadowOpacity: number;                // ground contact & directional shadow opacity
  shadowStretch: number;                // how far sun shadow stretches along -sunDir.xy
  matGlass: RGB;
  matSteel: RGB;
  matStone: RGB;
  matConcrete: RGB;
  matLouver: RGB;
  matSkylight: RGB;
  matPlinth: RGB;
  matTerracotta: RGB;
  matGlazedGold: RGB;
  matCobaltTile: RGB;
  matRosePearl: RGB;
  atmosphereTint: RGB;
}

function normalize3(v: [number, number, number]): [number, number, number] {
  const m = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / m, v[1] / m, v[2] / m];
}

// Base material palettes obeying strict architectural restraint (zero neon/plastic)
const STYLE_MATERIALS: Record<
  ArchStyleId,
  {
    glass: RGB;
    steel: RGB;
    stone: RGB;
    concrete: RGB;
    louver: RGB;
    skylight: RGB;
    plinth: RGB;
    terracotta: RGB;
    glazedGold: RGB;
    cobaltTile: RGB;
    rosePearl: RGB;
    mullion: number;
    spec: number;
    sat: number;
    impressionistMix: number;
  }
> = {
  // A. Pure Architectural Miniaturism: faithful KPF material distinction & museum model crispness
  miniaturism: {
    glass: [0.46, 0.56, 0.66],      // refined blue-gray curtain wall
    steel: [0.76, 0.78, 0.80],      // satin 316L brushed silver-gray
    stone: [0.70, 0.67, 0.62],      // honed warm-gray stone lower zone
    concrete: [0.87, 0.84, 0.79],   // warm ivory-limestone podium
    louver: [0.27, 0.30, 0.34],     // crisp recessed dark slate louvers
    skylight: [0.68, 0.77, 0.83],   // pale sky-reflecting atrium glazing
    plinth: [0.58, 0.56, 0.53],     // grounding warm granite plinth
    terracotta: [0.66, 0.36, 0.31], // restrained heritage vermilion / brick
    glazedGold: [0.76, 0.61, 0.33], // muted museum imperial ochre roof tile
    cobaltTile: [0.27, 0.39, 0.58], // calm Prussian-cobalt temple tile
    rosePearl: [0.78, 0.56, 0.63],  // refined dusty-rose anodized sphere shell
    mullion: 0.92,
    spec: 0.52,
    sat: 0.96,
    impressionistMix: 0.10,
  },
  // B. Miniaturism × Scandinavian Minimalism: serene ivory, mist blue-gray, dove metal
  'scandi-minimal': {
    glass: [0.66, 0.73, 0.78],      // pale Nordic misty blue-gray glass
    steel: [0.84, 0.84, 0.83],      // matte dove-silver aluminum/steel
    stone: [0.82, 0.80, 0.76],      // pale travertine warm-gray
    concrete: [0.93, 0.91, 0.87],   // luminous ivory-birch matte concrete
    louver: [0.46, 0.49, 0.52],     // soft calm recessed gray bands
    skylight: [0.82, 0.87, 0.90],   // frosty diffused skylight
    plinth: [0.76, 0.74, 0.71],     // subtle linen-stone plaza
    terracotta: [0.74, 0.51, 0.46], // pale Nordic clay terracotta
    glazedGold: [0.83, 0.73, 0.51], // soft brushed champagne ochre
    cobaltTile: [0.43, 0.52, 0.66], // calm Nordic slate-blue tile
    rosePearl: [0.85, 0.69, 0.73],  // muted frosted rose quartz aluminum
    mullion: 0.44,
    spec: 0.26,
    sat: 0.66,
    impressionistMix: 0.18,
  },
  // C. Architectural Impressionism (50% Miniaturism · 30% Scandi · 20% Impressionist Lighting)
  'architectural-impressionism': {
    glass: [0.52, 0.62, 0.72],      // calm architectural blue-gray glass
    steel: [0.81, 0.81, 0.79],      // brushed warm-silver 316L stainless steel
    stone: [0.76, 0.73, 0.68],      // honed warm sandstone-gray base
    concrete: [0.91, 0.88, 0.83],   // soft ivory-white matte concrete podium
    louver: [0.34, 0.38, 0.44],     // restrained slate-blue refuge louvers
    skylight: [0.76, 0.83, 0.88],   // soft airy atrium roof
    plinth: [0.66, 0.64, 0.61],     // anchored warm plaza granite
    terracotta: [0.69, 0.39, 0.34], // warm muted vermilion plaster / Minnan brick
    glazedGold: [0.79, 0.64, 0.35], // luminous warm imperial ochre / bronze roof
    cobaltTile: [0.29, 0.42, 0.63], // mineral cobalt glazed roof tile
    rosePearl: [0.81, 0.59, 0.66],  // restrained pearlescent rose-mauve shell
    mullion: 0.70,
    spec: 0.44,
    sat: 0.88,
    impressionistMix: 0.92,
  },
};

interface TodPreset {
  sunDir: [number, number, number];
  sunColor: RGB;
  shadowColor: RGB;
  skyColor: RGB;
  groundBounce: RGB;
  atmosphereTint: RGB;
  keyStrength: number;
  ambientStrength: number;
  nightWindowStrength: number;
  shadowOpacity: number;
  shadowStretch: number;
}

const TOD_PRESETS: Record<ArchTimeOfDay, TodPreset> = {
  // 清晨：清透、柔和、略带暖色受光 + 淡青紫阴影
  dawn: {
    sunDir: normalize3([0.84, -0.34, 0.46]),
    sunColor: [1.0, 0.91, 0.80],
    shadowColor: [0.68, 0.75, 0.92],
    skyColor: [0.84, 0.88, 0.95],
    groundBounce: [0.80, 0.74, 0.70],
    atmosphereTint: [0.95, 0.89, 0.88],
    keyStrength: 0.95,
    ambientStrength: 0.62,
    nightWindowStrength: 0.10,
    shadowOpacity: 0.28,
    shadowStretch: 1.05,
  },
  // 白天：明亮、清晰、低饱和度
  day: {
    sunDir: normalize3([0.68, -0.52, 0.62]),
    sunColor: [1.0, 0.96, 0.88],
    shadowColor: [0.62, 0.73, 0.90],
    skyColor: [0.80, 0.88, 0.96],
    groundBounce: [0.83, 0.80, 0.75],
    atmosphereTint: [0.88, 0.91, 0.96],
    keyStrength: 1.08,
    ambientStrength: 0.56,
    nightWindowStrength: 0.0,
    shadowOpacity: 0.34,
    shadowStretch: 0.72,
  },
  // 黄昏：暖金色斜射光照与明亮蓝紫色阴影（不发黑）
  dusk: {
    sunDir: normalize3([-0.86, -0.44, 0.40]),
    sunColor: [1.0, 0.78, 0.52],
    shadowColor: [0.56, 0.62, 0.86],
    skyColor: [0.78, 0.72, 0.86],
    groundBounce: [0.72, 0.62, 0.64],
    atmosphereTint: [0.88, 0.78, 0.84],
    keyStrength: 1.18,
    ambientStrength: 0.64,
    nightWindowStrength: 0.40,
    shadowOpacity: 0.32,
    shadowStretch: 1.35,
  },
  // 夜晚：克制的暖色窗户灯光与柔和蓝靛月光，严禁赛博霓虹
  night: {
    sunDir: normalize3([0.52, -0.58, 0.64]),
    sunColor: [0.72, 0.80, 0.96],
    shadowColor: [0.30, 0.36, 0.52],
    skyColor: [0.34, 0.42, 0.58],
    groundBounce: [0.30, 0.30, 0.35],
    atmosphereTint: [0.30, 0.36, 0.52],
    keyStrength: 0.62,
    ambientStrength: 0.56,
    nightWindowStrength: 0.88,
    shadowOpacity: 0.34,
    shadowStretch: 0.48,
  },
};

export function resolveAutoTimeOfDay(isDarkMap: boolean): ArchTimeOfDay {
  // Always harmonize with the active map basemap theme so daylight maps show daylight architecture
  // and dark maps show serene evening/night architecture. (Users can manually override Dawn/Dusk.)
  return isDarkMap ? 'night' : 'day';
}

export function getArchLightingConfig(
  styleId: ArchStyleId,
  timeOfDay: ArchTimeOfDay,
): ArchLightingConfig {
  const mat = STYLE_MATERIALS[styleId];
  const tod = TOD_PRESETS[timeOfDay];

  let sunColor: RGB = tod.sunColor;
  let shadowColor: RGB = tod.shadowColor;
  let keyStrength = tod.keyStrength;
  let ambientStrength = tod.ambientStrength;
  let shadowOpacity = tod.shadowOpacity;

  if (styleId === 'miniaturism') {
    if (timeOfDay === 'day') {
      sunColor = [0.99, 0.98, 0.96];
      shadowColor = [0.68, 0.71, 0.75];
    } else if (timeOfDay === 'dusk') {
      sunColor = [0.98, 0.85, 0.70];
      shadowColor = [0.56, 0.58, 0.68];
    }
    keyStrength *= 1.06;
    ambientStrength *= 0.90;
    shadowOpacity *= 1.08;
  } else if (styleId === 'scandi-minimal') {
    sunColor = [
      tod.sunColor[0] * 0.65 + 0.96 * 0.35,
      tod.sunColor[1] * 0.65 + 0.96 * 0.35,
      tod.sunColor[2] * 0.65 + 0.95 * 0.35,
    ];
    shadowColor = [
      tod.shadowColor[0] * 0.6 + 0.78 * 0.4,
      tod.shadowColor[1] * 0.6 + 0.81 * 0.4,
      tod.shadowColor[2] * 0.6 + 0.84 * 0.4,
    ];
    keyStrength *= 0.72;
    ambientStrength *= 1.24;
    shadowOpacity *= 0.72;
  } else if (styleId === 'architectural-impressionism') {
    if (timeOfDay === 'day') {
      sunColor = [1.0, 0.94, 0.82];
      shadowColor = [0.54, 0.67, 0.92];
    } else if (timeOfDay === 'dusk') {
      sunColor = [1.0, 0.74, 0.46];
      shadowColor = [0.50, 0.56, 0.88];
    } else if (timeOfDay === 'dawn') {
      sunColor = [1.0, 0.88, 0.78];
      shadowColor = [0.60, 0.68, 0.92];
    } else {
      sunColor = [0.76, 0.82, 0.98];
      shadowColor = [0.34, 0.38, 0.58];
    }
    keyStrength *= 1.04;
    ambientStrength *= 1.06;
  }

  return {
    styleId,
    timeOfDay,
    sunDir: tod.sunDir,
    sunColor,
    shadowColor,
    skyColor: tod.skyColor,
    groundBounce: tod.groundBounce,
    atmosphereTint: tod.atmosphereTint,
    keyStrength,
    ambientStrength,
    impressionistMix: mat.impressionistMix,
    mullionStrength: mat.mullion,
    specularStrength: mat.spec,
    nightWindowStrength: tod.nightWindowStrength,
    saturation: mat.sat,
    shadowOpacity,
    shadowStretch: tod.shadowStretch,
    matGlass: mat.glass,
    matSteel: mat.steel,
    matStone: mat.stone,
    matConcrete: mat.concrete,
    matLouver: mat.louver,
    matSkylight: mat.skylight,
    matPlinth: mat.plinth,
    matTerracotta: mat.terracotta,
    matGlazedGold: mat.glazedGold,
    matCobaltTile: mat.cobaltTile,
    matRosePearl: mat.rosePearl,
  };
}
