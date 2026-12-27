export type MotionSkinV4Id =
  | 'auto'
  | 'stardust'
  | 'impression'
  | 'petal'
  | 'pop'
  | 'pixel'
  | 'pawprints';

export type ResolvedMotionSkinV4Id =
  | 'stardust'
  | 'impression'
  | 'petal'
  | 'pop'
  | 'pixel'
  | 'pawprints'
  | 'fox-ember'
  | 'bamboo-ink';

export interface MotionV4Params {
  /** Base avatar diameter D in CSS pixels (matches .zen-avatar-bubble = 48px) */
  avatarDiameterPx: number;
  /** Minimum glyph size as a fraction of D (0.06D – 0.20D) */
  sizeMinD: number;
  /** Maximum glyph size as a fraction of D (0.12D – 0.28D) */
  sizeMaxD: number;
  /** Hard cap on simultaneously alive particles per character (4 – 10) */
  maxAlivePerChar: number;
  /** Maximum scatter distance behind avatar in D units (1.0D – 2.5D) */
  spanD: number;
  /** Minimum element lifecycle in ms */
  lifeMinMs: number;
  /** Maximum element lifecycle in ms */
  lifeMaxMs: number;
  /** Minimum lateral scatter off movement centerline in D units */
  spreadMinD: number;
  /** Maximum lateral scatter off movement centerline in D units */
  spreadMaxD: number;
  /** Minimum Poisson-like sibling spacing in D units */
  minSpacingD: number;
}

export const DEFAULT_MOTION_V4_PARAMS: MotionV4Params = {
  avatarDiameterPx: 48,
  sizeMinD: 0.125,
  sizeMaxD: 0.24,
  maxAlivePerChar: 5,
  spanD: 1.85,
  lifeMinMs: 680,
  lifeMaxMs: 980,
  spreadMinD: 0.30,
  spreadMaxD: 0.68,
  minSpacingD: 0.36,
};

export interface MotionParticleV4 {
  id: number;
  subjectId: string;
  skin: ResolvedMotionSkinV4Id;
  /** True geographic anchor where the charm was dropped */
  lat: number;
  lng: number;
  /** Bounded decorative screen offset frozen at spawn (in CSS px) */
  offsetPxX: number;
  offsetPxY: number;
  /** Subtle ambient drift velocity frozen at spawn (CSS px/s) */
  driftVx: number;
  driftVy: number;
  spawnTimeMs: number;
  lifeMs: number;
  /** Frozen visual attributes — never re-randomized per frame */
  shapeVariant: number;
  sizeD: number;
  rotationRad: number;
  rotSpeedRad: number;
  colorHex: string;
  accentHex: string;
  seed: number;
  flutterPhase: number;
  /** Effective normalized progress [0..1] updated each frame (accounts for span culling) */
  effectiveProgress: number;
  /** Projected screen x/y cached on update */
  screenX: number;
  screenY: number;
}

export interface MotionV4Subject {
  id: string;
  name: string;
  emoji: string;
  skin: MotionSkinV4Id;
  primaryHex: string;
  secondaryHex: string;
  coord: { lat: number; lng: number };
  headingDeg: number;
  speedKmh: number;
  /** Timestamp of the actual geographic fix; stale fixes never emit new particles */
  capturedAtMs?: number | null;
  /** Max allowed age (ms) for a coordinate fix to be considered moving (default 45s) */
  maxFreshnessAgeMs?: number;
  isPausedOrStopped?: boolean;
}

export interface MotionV4Telemetry {
  fps: number;
  renderMs: number;
  activeParticles: number;
  avgSpacingD: number;
  maxSpanD: number;
}

export interface MotionSkinV4Meta {
  id: MotionSkinV4Id;
  code: string;
  name: string;
  enName: string;
  previewGlyph: string;
  referenceNote: string;
  swatches: [string, string, string];
}

export const MOTION_SKIN_V4_META: MotionSkinV4Meta[] = [
  {
    id: 'auto',
    code: 'AUTO',
    name: '随头像定制',
    enName: 'Identity',
    previewGlyph: '🎭',
    referenceNote: '猫爪/暖叶/花瓣/竹叶墨点自动匹配',
    swatches: ['#f472b6', '#f59e0b', '#10b981'],
  },
  {
    id: 'stardust',
    code: 'A',
    name: '星屑漫步',
    enName: 'Stardust',
    previewGlyph: '✦',
    referenceNote: '四芒星与微型星屑闪烁',
    swatches: ['#f5c84c', '#818cf8', '#f472b6'],
  },
  {
    id: 'impression',
    code: 'B',
    name: '印象碎片',
    enName: 'Impression',
    previewGlyph: '▰',
    referenceNote: '方向性短笔触与分离色块',
    swatches: ['#3b82f6', '#fb7185', '#f59e0b'],
  },
  {
    id: 'petal',
    code: 'C',
    name: '花瓣残影',
    enName: 'Petal',
    previewGlyph: '❀',
    referenceNote: '轻盈花瓣与嫩叶微颤飘落',
    swatches: ['#fb7185', '#fb923c', '#22c55e'],
  },
  {
    id: 'pop',
    code: 'D',
    name: '波普符号',
    enName: 'Pop',
    previewGlyph: '⚡',
    referenceNote: '手绘小闪电与波普涂鸦贴纸',
    swatches: ['#ff476f', '#facc15', '#06b6d4'],
  },
  {
    id: 'pixel',
    code: 'E',
    name: '像素记忆',
    enName: 'Pixel',
    previewGlyph: '▪',
    referenceNote: '复古整数像素块与小十字',
    swatches: ['#38bdf8', '#34d399', '#f472b6'],
  },
  {
    id: 'pawprints',
    code: 'F',
    name: '猫爪星屑',
    enName: 'Pawprints',
    previewGlyph: '🐾',
    referenceNote: '极简小肉垫搭配微星闪烁',
    swatches: ['#fb7185', '#c084fc', '#f5c84c'],
  },
];

export const CORE_COMPARE_SKINS_V4: MotionSkinV4Id[] = [
  'stardust',
  'impression',
  'petal',
  'pop',
  'pixel',
];

export function getMotionSkinV4Meta(id: MotionSkinV4Id): MotionSkinV4Meta {
  return MOTION_SKIN_V4_META.find((m) => m.id === id) ?? MOTION_SKIN_V4_META[0];
}

export function resolveAvatarMotionSkin(
  emoji: string,
  selectedSkin: MotionSkinV4Id,
): ResolvedMotionSkinV4Id {
  if (selectedSkin !== 'auto') {
    return selectedSkin;
  }
  const e = (emoji || '').trim();
  if (e === '🐱' || e === '🐈' || e === '😺' || e === '😸' || e === '😹') {
    return 'pawprints';
  }
  if (e === '🦊') {
    return 'fox-ember';
  }
  if (e === '🐰' || e === '🐇') {
    return 'petal';
  }
  if (e === '🐼') {
    return 'bamboo-ink';
  }
  if (e === '🐻' || e === '🧸') {
    return 'impression';
  }
  if (e === '🐶' || e === '🐕' || e === '🦄') {
    return 'pop';
  }
  return 'stardust';
}
