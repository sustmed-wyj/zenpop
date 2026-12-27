import { distanceMeters } from '../utils/coordTransform';
import {
  DEFAULT_MOTION_V4_PARAMS,
  type MotionParticleV4,
  type MotionV4Params,
  type MotionV4Subject,
  type ResolvedMotionSkinV4Id,
  resolveAvatarMotionSkin,
} from './types';

interface SubjectTrackState {
  lastCoord: { lat: number; lng: number };
  lastScreen: { x: number; y: number };
  lastSpawnCoord: { lat: number; lng: number };
  lastSpawnMs: number;
  nextSpawnDelayMs: number;
  sideSign: 1 | -1;
  spawnSeq: number;
  lastHeadingRad: number;
  /** Timestamp of the most recent real geographic displacement (>= 0.4 m) */
  lastGeoMoveMs: number;
  /** Accumulated real geographic displacement (meters) since last spawn */
  accumGeoMeters: number;
  /** Filtered unit velocity direction in screen space */
  moveDirX: number;
  moveDirY: number;
}

/** Cohesive 2-color signature palettes per skin (prevents scattered confetti noise) */
const SKIN_PALETTES: Record<
  ResolvedMotionSkinV4Id,
  Array<{ main: string; accent: string }>
> = {
  stardust: [
    { main: '#f5c84c', accent: '#fff7d6' },
    { main: '#818cf8', accent: '#e0e7ff' },
  ],
  impression: [
    { main: '#3b82f6', accent: '#bfdbfe' },
    { main: '#f59e0b', accent: '#fef3c7' },
  ],
  petal: [
    { main: '#fb7185', accent: '#ffe4e6' },
    { main: '#fda4af', accent: '#fff1f2' },
  ],
  pop: [
    { main: '#ff476f', accent: '#ffffff' },
    { main: '#facc15', accent: '#18181b' },
  ],
  pixel: [
    { main: '#38bdf8', accent: '#e0f2fe' },
    { main: '#a78bfa', accent: '#ede9fe' },
  ],
  pawprints: [
    { main: '#fb7185', accent: '#ffe4e6' },
    { main: '#c084fc', accent: '#f3e8ff' },
  ],
  'fox-ember': [
    { main: '#ea580c', accent: '#ffedd5' },
    { main: '#f59e0b', accent: '#fef3c7' },
  ],
  'bamboo-ink': [
    { main: '#059669', accent: '#d1fae5' },
    { main: '#334155', accent: '#cbd5e1' },
  ],
};

function hashSeed(input: string, seq: number): number {
  let h = 2166136261 ^ seq;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

const GPS_JUMP_REJECT_METERS = 1200;

export class DiscreteMotionEmitter {
  private particles: MotionParticleV4[] = [];
  private tracks = new Map<string, SubjectTrackState>();
  private nextParticleId = 1;
  private lastAvgSpacingD = 0;
  private lastMaxSpanD = 0;

  public clear(): void {
    this.particles = [];
    this.tracks.clear();
    this.lastAvgSpacingD = 0;
    this.lastMaxSpanD = 0;
  }

  public hasActiveParticles(): boolean {
    return this.particles.length > 0;
  }

  public getParticles(subjectId?: string): MotionParticleV4[] {
    if (!subjectId) return this.particles;
    return this.particles.filter((p) => p.subjectId === subjectId);
  }

  public getSpatialStats(): { avgSpacingD: number; maxSpanD: number } {
    return {
      avgSpacingD: this.lastAvgSpacingD,
      maxSpanD: this.lastMaxSpanD,
    };
  }

  public update(
    subjects: MotionV4Subject[],
    nowMs: number,
    project: (lng: number, lat: number) => { x: number; y: number },
    paramsInput: Partial<MotionV4Params> = {},
  ): MotionParticleV4[] {
    const params: MotionV4Params = {
      ...DEFAULT_MOTION_V4_PARAMS,
      ...paramsInput,
    };
    const D = Math.max(24, params.avatarDiameterPx);
    const maxSpanPx = Math.max(D * 1.0, params.spanD * D);
    const minSpacingPx = params.minSpacingD * D;

    const subjectMap = new Map<string, { subject: MotionV4Subject; screen: { x: number; y: number } }>();
    for (const s of subjects) {
      const screen = project(s.coord.lng, s.coord.lat);
      subjectMap.set(s.id, { subject: s, screen });
    }

    // Drop stale track records for removed subjects
    for (const id of Array.from(this.tracks.keys())) {
      if (!subjectMap.has(id)) {
        this.tracks.delete(id);
      }
    }

    // 1. Advance existing particles, project their real geo anchors, and cull expired or out-of-span charms
    const surviving: MotionParticleV4[] = [];
    let maxObservedSpanPx = 0;

    for (const p of this.particles) {
      const ageMs = nowMs - p.spawnTimeMs;
      if (ageMs < 0 || ageMs >= p.lifeMs) continue;

      const anchor = project(p.lng, p.lat);
      const ageSec = ageMs / 1000;
      const sx = anchor.x + p.offsetPxX + p.driftVx * ageSec;
      const sy = anchor.y + p.offsetPxY + p.driftVy * ageSec;

      let effectiveProgress = ageMs / p.lifeMs;
      const owner = subjectMap.get(p.subjectId);
      let distFromAvatar = 0;
      if (owner) {
        distFromAvatar = Math.hypot(sx - owner.screen.x, sy - owner.screen.y);
        // Strict anti-line high-speed clamp: fade rapidly once beyond spanD * D
        const fadeStart = maxSpanPx * 0.84;
        if (distFromAvatar > fadeStart) {
          const spanProgress = (distFromAvatar - fadeStart) / Math.max(12, maxSpanPx * 0.24);
          effectiveProgress = Math.max(effectiveProgress, spanProgress);
        }
      }

      if (effectiveProgress >= 1) continue;
      if (distFromAvatar > maxObservedSpanPx) {
        maxObservedSpanPx = distFromAvatar;
      }

      p.effectiveProgress = effectiveProgress;
      p.screenX = sx;
      p.screenY = sy;
      surviving.push(p);
    }

    this.particles = surviving;

    // 2. Process movement & spawn discrete charms for each active subject
    for (const { subject, screen } of subjectMap.values()) {
      const resolvedSkin = resolveAvatarMotionSkin(subject.emoji, subject.skin);
      let track = this.tracks.get(subject.id);

      const headingRad = ((subject.headingDeg - 90) * Math.PI) / 180;
      const fallbackUx = Math.cos(headingRad);
      const fallbackUy = Math.sin(headingRad);

      if (!track) {
        track = {
          lastCoord: { lat: subject.coord.lat, lng: subject.coord.lng },
          lastScreen: { x: screen.x, y: screen.y },
          lastSpawnCoord: { lat: subject.coord.lat, lng: subject.coord.lng },
          lastSpawnMs: nowMs - 240,
          nextSpawnDelayMs: 180,
          sideSign: hashSeed(subject.id, 0) % 2 === 0 ? 1 : -1,
          spawnSeq: 1,
          lastHeadingRad: headingRad,
          lastGeoMoveMs: Number.NEGATIVE_INFINITY,
          accumGeoMeters: 0,
          moveDirX: fallbackUx,
          moveDirY: fallbackUy,
        };
        this.tracks.set(subject.id, track);
      }

      const geoJumpMeters = distanceMeters(track.lastCoord, subject.coord);
      if (geoJumpMeters > GPS_JUMP_REJECT_METERS) {
        // Reject abnormal GPS jumps cleanly: reset anchor, never bridge across cities/blocks
        track.lastCoord = { lat: subject.coord.lat, lng: subject.coord.lng };
        track.lastSpawnCoord = { lat: subject.coord.lat, lng: subject.coord.lng };
        track.lastScreen = { x: screen.x, y: screen.y };
        track.lastSpawnMs = nowMs;
        track.lastGeoMoveMs = Number.NEGATIVE_INFINITY;
        track.accumGeoMeters = 0;
        continue;
      }

      // Compute direction strictly from SAME-FRAME projected geographic delta so camera pan never fakes motion
      if (geoJumpMeters >= 0.4) {
        const prevScreenNow = project(track.lastCoord.lng, track.lastCoord.lat);
        const geoDx = screen.x - prevScreenNow.x;
        const geoDy = screen.y - prevScreenNow.y;
        const geoScreenDist = Math.hypot(geoDx, geoDy);
        if (geoScreenDist >= 0.6) {
          const ndx = geoDx / geoScreenDist;
          const ndy = geoDy / geoScreenDist;
          track.moveDirX = track.moveDirX * 0.65 + ndx * 0.35;
          track.moveDirY = track.moveDirY * 0.65 + ndy * 0.35;
          const norm = Math.hypot(track.moveDirX, track.moveDirY) || 1;
          track.moveDirX /= norm;
          track.moveDirY /= norm;
          track.lastHeadingRad = Math.atan2(track.moveDirY, track.moveDirX);
        } else if (Math.abs(headingRad - track.lastHeadingRad) > 0.08) {
          track.moveDirX = fallbackUx;
          track.moveDirY = fallbackUy;
          track.lastHeadingRad = headingRad;
        }
        track.lastGeoMoveMs = nowMs;
        track.accumGeoMeters += geoJumpMeters;
      }

      track.lastCoord = { lat: subject.coord.lat, lng: subject.coord.lng };
      track.lastScreen = { x: screen.x, y: screen.y };

      // Strict anti-fake-motion gate: stop spawning on paused, stale fix, cached speed without recent geo displacement
      const freshnessLimit = subject.maxFreshnessAgeMs ?? 45_000;
      const isStaleFix =
        subject.capturedAtMs != null && nowMs - subject.capturedAtMs > freshnessLimit;
      const hasRecentGeoMotion = nowMs - track.lastGeoMoveMs <= 1600;
      if (
        subject.isPausedOrStopped ||
        subject.speedKmh < 1.5 ||
        isStaleFix ||
        !hasRecentGeoMotion
      ) {
        continue;
      }

      const subjectParticles = this.particles.filter((p) => p.subjectId === subject.id);
      if (subjectParticles.length >= params.maxAlivePerChar) {
        continue;
      }

      const elapsedMs = nowMs - track.lastSpawnMs;
      if (elapsedMs < track.nextSpawnDelayMs) {
        continue;
      }

      const lastSpawnScreen = project(track.lastSpawnCoord.lng, track.lastSpawnCoord.lat);
      const distSinceSpawnPx = Math.hypot(screen.x - lastSpawnScreen.x, screen.y - lastSpawnScreen.y);

      // Spawn strictly when real projected step OR accumulated real geo movement crosses threshold
      const minStepPx = subject.speedKmh < 8 ? 0.05 * D : 0.10 * D;
      if (distSinceSpawnPx < minStepPx && track.accumGeoMeters < 2.0) {
        continue;
      }

      // Deterministic PRNG seeded by subject + spawn index
      const seed = hashSeed(subject.id, track.spawnSeq);
      const rand = makeMulberry32(seed);
      track.spawnSeq += 1;

      const ux = track.moveDirX;
      const uy = track.moveDirY;
      const nx = -uy;
      const ny = ux;

      // Alternate left/right side with slight organic irregularity so scatter never aligns collinearly
      const flip = rand() < 0.82;
      const nextSide: 1 | -1 = flip ? (track.sideSign === 1 ? -1 : 1) : track.sideSign;
      track.sideSign = nextSide;

      // Controlled Poisson-like candidate search (up to 10 tries) in the clean open wake behind avatar
      let chosenOffsetX = 0;
      let chosenOffsetY = 0;
      let bestMinDist = -1;
      let foundGood = false;

      for (let attempt = 0; attempt < 10; attempt++) {
        const trySide = attempt % 2 === 0 ? nextSide : (nextSide === 1 ? -1 : 1);
        // Spawn compactly right behind avatar (0.54D–0.98D) so 2–4 crisp charms stay inside spanD
        const backDistPx = lerp(0.54 * D, Math.min(0.98 * D, maxSpanPx * 0.62), rand());
        const latDistPx = trySide * lerp(params.spreadMinD * D, params.spreadMaxD * D, rand());

        const ox = -ux * backDistPx + nx * latDistPx;
        const oy = -uy * backDistPx + ny * latDistPx;
        const candX = screen.x + ox;
        const candY = screen.y + oy;

        let minSiblingDist = Number.POSITIVE_INFINITY;
        for (const existing of subjectParticles) {
          const d = Math.hypot(candX - existing.screenX, candY - existing.screenY);
          if (d < minSiblingDist) minSiblingDist = d;
        }

        if (minSiblingDist >= minSpacingPx) {
          chosenOffsetX = ox;
          chosenOffsetY = oy;
          bestMinDist = minSiblingDist;
          foundGood = true;
          break;
        }

        if (minSiblingDist > bestMinDist) {
          bestMinDist = minSiblingDist;
          chosenOffsetX = ox;
          chosenOffsetY = oy;
        }
      }

      if (!foundGood && subjectParticles.length > 0 && bestMinDist < minSpacingPx * 0.72) {
        // Respect negative space — skip spawning rather than clustering into a messy clump
        track.lastSpawnMs = nowMs;
        track.nextSpawnDelayMs = 130;
        continue;
      }

      const palette = SKIN_PALETTES[resolvedSkin] ?? SKIN_PALETTES.stardust;
      const swatch = palette[Math.floor(rand() * palette.length)];

      // Use subtle avatar tint on the occasional particle for personal continuity
      const useSubjectTint =
        (resolvedSkin === 'impression' || resolvedSkin === 'stardust') && rand() < 0.25;
      const colorHex = useSubjectTint ? subject.primaryHex : swatch.main;
      const accentHex = useSubjectTint ? subject.secondaryHex : swatch.accent;

      const sizeD = lerp(params.sizeMinD, params.sizeMaxD, rand());
      const lifeMs = lerp(params.lifeMinMs, params.lifeMaxMs, rand());
      const shapeVariant = Math.floor(rand() * 4);

      // Brushstrokes align closer to movement tangent; other charms tumble playfully
      const baseAngle =
        resolvedSkin === 'impression' || resolvedSkin === 'bamboo-ink'
          ? Math.atan2(uy, ux) + (rand() - 0.5) * 0.85
          : (rand() - 0.5) * Math.PI * 2;
      const rotSpeedRad =
        resolvedSkin === 'pixel'
          ? 0
          : resolvedSkin === 'impression'
            ? (rand() - 0.5) * 0.22
            : (rand() - 0.5) * 1.45;

      // Subtle lateral float drift away from centerline (never stretches behind infinitely)
      const driftSpeed = lerp(5, 14, rand());
      const driftAngle = Math.atan2(ny * nextSide, nx * nextSide) + (rand() - 0.5) * 1.2;

      const particle: MotionParticleV4 = {
        id: this.nextParticleId++,
        subjectId: subject.id,
        skin: resolvedSkin,
        lat: subject.coord.lat,
        lng: subject.coord.lng,
        offsetPxX: chosenOffsetX,
        offsetPxY: chosenOffsetY,
        driftVx: Math.cos(driftAngle) * driftSpeed,
        driftVy: Math.sin(driftAngle) * driftSpeed - (resolvedSkin === 'petal' ? 2 : 0),
        spawnTimeMs: nowMs,
        lifeMs,
        shapeVariant,
        sizeD,
        rotationRad: baseAngle,
        rotSpeedRad,
        colorHex,
        accentHex,
        seed,
        flutterPhase: rand() * Math.PI * 2,
        effectiveProgress: 0,
        screenX: screen.x + chosenOffsetX,
        screenY: screen.y + chosenOffsetY,
      };

      this.particles.push(particle);
      track.lastSpawnCoord = { lat: subject.coord.lat, lng: subject.coord.lng };
      track.lastSpawnMs = nowMs;
      track.accumGeoMeters = 0;

      // Speed-adaptive rhythmic interval with organic jitter (4–6 discrete charms stay alive cleanly)
      const speedNorm = Math.min(1, Math.max(0, (subject.speedKmh - 3) / 42));
      const baseDelay = lerp(220, 145, speedNorm);
      track.nextSpawnDelayMs = baseDelay * lerp(0.84, 1.24, rand());
    }

    // 3. Compute lightweight spatial telemetry (avg nearest-neighbor spacing in D, max span in D)
    let nnSum = 0;
    let nnCount = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const a = this.particles[i];
      let nearest = Number.POSITIVE_INFINITY;
      for (let j = 0; j < this.particles.length; j++) {
        if (i === j) continue;
        const b = this.particles[j];
        if (a.subjectId !== b.subjectId) continue;
        const d = Math.hypot(a.screenX - b.screenX, a.screenY - b.screenY);
        if (d < nearest) nearest = d;
      }
      if (Number.isFinite(nearest)) {
        nnSum += nearest;
        nnCount += 1;
      }
    }

    this.lastAvgSpacingD = nnCount > 0 ? nnSum / nnCount / D : 0;
    this.lastMaxSpanD = maxObservedSpanPx / D;

    return this.particles;
  }
}
