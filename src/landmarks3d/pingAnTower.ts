import {
  ARCH_MAT,
  type ArchitecturalAsset,
  type ArchitecturalLodBundle,
  type ArchLodTier,
} from './types';
import {
  ArchitecturalMeshBuilder,
  buildGroundShadowQuad,
  rotateZ,
  type Vec3,
} from './meshBuilder';

const TOTAL_HEIGHT = 599.1;
const PODIUM_TOP = 48.0;
const SHAFT_TOP = 522.0;
const OBSERVATION_TOP = 562.5;
const STONE_TRANSITION_Z = 76.0;

/** Exact aerodynamic shaft half-width & corner chamfer at any elevation z ∈ [48, 522]. */
function shaftHalfWidth(z: number): number {
  const t = Math.max(0, Math.min(1, (z - PODIUM_TOP) / (SHAFT_TOP - PODIUM_TOP)));
  // Subtle taut convex curve reminiscent of KPF's "taut steel cable" taper
  const curve = Math.pow(t, 0.92);
  return 29.0 - curve * 9.5; // 58m wide at podium -> 39m wide at observation deck
}

function shaftChamfer(z: number): number {
  const t = Math.max(0, Math.min(1, (z - PODIUM_TOP) / (SHAFT_TOP - PODIUM_TOP)));
  return 5.4 + t * 1.4; // chamfer widens slightly relative to face as corners soften upward
}

/** Lateral offset of the 2 mega-columns on each cardinal face at elevation z. */
function megaColLateral(z: number): number {
  const hw = shaftHalfWidth(z);
  const cut = shaftChamfer(z);
  // Keep columns solidly planted inside the cardinal face between corner chamfers
  return (hw - cut) * 0.62;
}

function megaColWidth(z: number): number {
  const t = Math.max(0, Math.min(1, z / SHAFT_TOP));
  return 5.4 - t * 1.8; // 5.4m monumental pier at base -> 3.6m near crown
}

function megaColDepth(z: number): number {
  const t = Math.max(0, Math.min(1, z / SHAFT_TOP));
  return 3.1 - t * 1.1; // proud architectural relief casting crisp shadows
}

// 7 double-story mechanical / refuge belt-truss elevations matching KPF's structural rhythm
const REFUGE_BANDS_Z = [96, 158, 220, 282, 344, 406, 468];
const REFUGE_BAND_HEIGHT = 6.8;

function addPodiumAndPlinth(mb: ArchitecturalMeshBuilder, tier: ArchLodTier): void {
  // Architectural plaza plinth grounding the whole block into Futian
  mb.addBeveledBox(0, 0, -2.5, 3.5, 126, 108, 6.5, ARCH_MAT.PLINTH, {
    aoBottom: 0.62,
    aoTop: 0.90,
    capBottom: false,
    facadePhaseOffset: 0.1,
  });

  if (tier === 'far') {
    mb.addBeveledBox(0, 0, 3.5, PODIUM_TOP, 96, 84, 5.0, ARCH_MAT.CONCRETE, {
      aoBottom: 0.72,
      aoTop: 0.94,
    });
    return;
  }

  // Stepped 11-story podium base (ivory concrete & warm honed stone arcade)
  mb.addBeveledBox(0, 0, 3.5, 14.0, 106, 90, 4.5, ARCH_MAT.STONE, {
    aoBottom: 0.68,
    aoTop: 0.88,
  });
  // Recessed dark retail glazing colonnade band
  mb.addBeveledBox(0, 0, 5.0, 12.2, 107.2, 91.2, 4.8, ARCH_MAT.GLASS, {
    aoBottom: 0.64,
    aoTop: 0.86,
    facadePhaseOffset: 0.31,
  });

  // Main retail terrace (steps down gracefully toward the SE public plaza)
  mb.addBeveledBox(-2.0, 2.0, 14.0, 27.5, 100, 84, 4.2, ARCH_MAT.CONCRETE, {
    aoBottom: 0.78,
    aoTop: 0.96,
  });
  // Mid terrace step
  mb.addBeveledBox(-4.5, 4.0, 27.5, 38.5, 88, 75, 4.0, ARCH_MAT.CONCRETE, {
    aoBottom: 0.82,
    aoTop: 0.98,
  });
  // Upper podium collar hugging the tower base
  mb.addBeveledBox(-2.0, 1.5, 38.5, PODIUM_TOP, 76, 66, 4.5, ARCH_MAT.CONCRETE, {
    aoBottom: 0.84,
    aoTop: 0.98,
  });

  if (tier === 'near') {
    // Crisp recessed glazing ribbons across podium terraces
    mb.addBeveledBox(-2.0, 2.0, 18.0, 24.0, 100.8, 84.8, 4.3, ARCH_MAT.GLASS, {
      aoBottom: 0.78,
      aoTop: 0.90,
      facadePhaseOffset: 0.42,
    });
    mb.addBeveledBox(-4.5, 4.0, 31.0, 35.8, 88.8, 75.8, 4.1, ARCH_MAT.GLASS, {
      aoBottom: 0.80,
      aoTop: 0.92,
      facadePhaseOffset: 0.58,
    });
    // Sunlit central public atrium skylight on the south-east retail terrace
    mb.addBeveledBox(24.0, -21.0, 27.5, 30.2, 34, 24, 2.5, ARCH_MAT.STEEL, {
      aoBottom: 0.86,
      aoTop: 0.98,
    });
    mb.addBeveledBox(24.0, -21.0, 30.2, 31.6, 30, 20, 2.0, ARCH_MAT.SKYLIGHT, {
      aoBottom: 0.92,
      aoTop: 1.0,
    });
    // Museum-model ground-plane craft: South double-height entrance canopy & reflecting forecourt curb
    mb.addBeveledBox(0, -49.0, 12.2, 13.8, 36, 12, 1.2, ARCH_MAT.STEEL, {
      aoBottom: 0.80,
      aoTop: 0.96,
      capBottom: true,
    });
    mb.addBeveledBox(-29.0, -48.5, 3.5, 5.2, 26, 6.5, 0.8, ARCH_MAT.CONCRETE, {
      aoBottom: 0.78,
      aoTop: 0.96,
    });
    mb.addBeveledBox(29.0, -48.5, 3.5, 5.2, 26, 6.5, 0.8, ARCH_MAT.CONCRETE, {
      aoBottom: 0.78,
      aoTop: 0.96,
    });
    mb.addBeveledBox(29.0, -48.5, 5.2, 5.8, 22, 4.2, 0.5, ARCH_MAT.SKYLIGHT, {
      aoBottom: 0.88,
      aoTop: 1.0,
    });
  }
}

function addTowerShaft(mb: ArchitecturalMeshBuilder, tier: ArchLodTier): void {
  if (tier === 'far') {
    mb.addOctagonalPrism(
      PODIUM_TOP,
      SHAFT_TOP,
      shaftHalfWidth(PODIUM_TOP),
      shaftHalfWidth(PODIUM_TOP),
      shaftChamfer(PODIUM_TOP),
      shaftHalfWidth(SHAFT_TOP),
      shaftHalfWidth(SHAFT_TOP),
      shaftChamfer(SHAFT_TOP),
      ARCH_MAT.GLASS,
      { aoBottom: 0.82, aoTop: 1.0, capTop: true },
    );
    return;
  }

  // Split shaft cleanly into glazed bays separated by recessed louvered mechanical/refuge bands
  const bands = tier === 'near' ? REFUGE_BANDS_Z : [158, 282, 406];
  let cursor = PODIUM_TOP;

  for (const bandCenter of bands) {
    const bandBot = bandCenter - REFUGE_BAND_HEIGHT * 0.5;
    const bandTop = bandCenter + REFUGE_BAND_HEIGHT * 0.5;
    // Glazed office bay below band
    mb.addOctagonalPrism(
      cursor,
      bandBot,
      shaftHalfWidth(cursor),
      shaftHalfWidth(cursor),
      shaftChamfer(cursor),
      shaftHalfWidth(bandBot),
      shaftHalfWidth(bandBot),
      shaftChamfer(bandBot),
      ARCH_MAT.GLASS,
      {
        aoBottom: 0.82 + (cursor / SHAFT_TOP) * 0.14,
        aoTop: 0.96,
        facadePhaseOffset: cursor * 0.002,
      },
    );

    // Recessed louvered mechanical/refuge belt-truss band (inset 0.95m for crisp shadow line!)
    const inset = tier === 'near' ? 0.95 : 0.65;
    mb.addOctagonalPrism(
      bandBot,
      bandTop,
      shaftHalfWidth(bandBot) - inset,
      shaftHalfWidth(bandBot) - inset,
      shaftChamfer(bandBot),
      shaftHalfWidth(bandTop) - inset,
      shaftHalfWidth(bandTop) - inset,
      shaftChamfer(bandTop),
      ARCH_MAT.LOUVER,
      {
        aoBottom: 0.68,
        aoTop: 0.78,
        capBottom: true,
        capTop: true,
        topMatId: ARCH_MAT.LOUVER,
      },
    );
    cursor = bandTop;
  }

  // Final glazed bay up to Free Sky observation deck
  mb.addOctagonalPrism(
    cursor,
    SHAFT_TOP,
    shaftHalfWidth(cursor),
    shaftHalfWidth(cursor),
    shaftChamfer(cursor),
    shaftHalfWidth(SHAFT_TOP),
    shaftHalfWidth(SHAFT_TOP),
    shaftChamfer(SHAFT_TOP),
    ARCH_MAT.GLASS,
    {
      aoBottom: 0.94,
      aoTop: 1.0,
      capTop: true,
    },
  );
}

function addMegaColumnsAndBracing(mb: ArchitecturalMeshBuilder, tier: ArchLodTier): void {
  if (tier === 'far') return;

  const faceAngles = [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5];
  // 8 iconic exterior composite mega-columns (2 per facade)
  const zBreaks =
    tier === 'near'
      ? [3.5, PODIUM_TOP, STONE_TRANSITION_Z, 158, 282, 406, SHAFT_TOP]
      : [3.5, STONE_TRANSITION_Z, SHAFT_TOP];

  for (let f = 0; f < 4; f++) {
    const angle = faceAngles[f];
    for (const sign of [-1, 1]) {
      for (let i = 0; i < zBreaks.length - 1; i++) {
        const z0 = zBreaks[i];
        const z1 = zBreaks[i + 1];
        const mat = z1 <= STONE_TRANSITION_Z + 0.5 ? ARCH_MAT.STONE : ARCH_MAT.STEEL;
        const aoB = z0 < 50 ? 0.74 : 0.88 + (z0 / SHAFT_TOP) * 0.1;
        const aoT = 0.92 + (z1 / SHAFT_TOP) * 0.08;
        mb.addFacadePierSegment(
          z0,
          z1,
          angle,
          sign * megaColLateral(z0),
          sign * megaColLateral(z1),
          shaftHalfWidth(z0),
          shaftHalfWidth(z1),
          megaColWidth(z0),
          megaColWidth(z1),
          megaColDepth(z0),
          megaColDepth(z1),
          mat,
          aoB,
          aoT,
          0.75,
          f * 0.19 + (sign > 0 ? 0.05 : 0),
        );
      }

      // Subtle vertical stainless-steel corner chevron frames flanking chamfered edges
      if (tier === 'near') {
        const cornerLat0 = shaftHalfWidth(PODIUM_TOP) - shaftChamfer(PODIUM_TOP) * 0.96;
        const cornerLat1 = shaftHalfWidth(SHAFT_TOP) - shaftChamfer(SHAFT_TOP) * 0.96;
        mb.addFacadePierSegment(
          PODIUM_TOP,
          SHAFT_TOP,
          angle,
          sign * cornerLat0,
          sign * cornerLat1,
          shaftHalfWidth(PODIUM_TOP) - 0.1,
          shaftHalfWidth(SHAFT_TOP) - 0.1,
          2.0,
          1.45,
          1.4,
          1.0,
          ARCH_MAT.STEEL,
          0.86,
          0.98,
          0.4,
          f * 0.27,
        );
      }
    }
  }

  // Prominent 8-story diagonal braces across chamfered corners & lower chevron nodes (near LOD)
  if (tier === 'near') {
    const braceZones: Array<[number, number]> = [
      [PODIUM_TOP + 2, 158],
      [158, 282],
      [282, 406],
    ];
    for (let c = 0; c < 4; c++) {
      const cornerAngle = Math.PI * 0.25 + c * Math.PI * 0.5;
      const outDir: Vec3 = [Math.cos(cornerAngle), Math.sin(cornerAngle), 0];
      for (const [za, zb] of braceZones) {
        const zm = (za + zb) * 0.5;
        const rA = shaftHalfWidth(za) * Math.SQRT2 - shaftChamfer(za) * 0.72;
        const rM = shaftHalfWidth(zm) * Math.SQRT2 - shaftChamfer(zm) * 0.72;
        const rB = shaftHalfWidth(zb) * Math.SQRT2 - shaftChamfer(zb) * 0.72;
        const sideDir: Vec3 = [-Math.sin(cornerAngle), Math.cos(cornerAngle), 0];
        const leftA: Vec3 = [outDir[0] * (rA - 0.4) - sideDir[0] * 4.2, outDir[1] * (rA - 0.4) - sideDir[1] * 4.2, za];
        const rightA: Vec3 = [outDir[0] * (rA - 0.4) + sideDir[0] * 4.2, outDir[1] * (rA - 0.4) + sideDir[1] * 4.2, za];
        const midCenter: Vec3 = [outDir[0] * (rM + 0.45), outDir[1] * (rM + 0.45), zm];
        const leftB: Vec3 = [outDir[0] * (rB - 0.4) - sideDir[0] * 3.8, outDir[1] * (rB - 0.4) - sideDir[1] * 3.8, zb];
        const rightB: Vec3 = [outDir[0] * (rB - 0.4) + sideDir[0] * 3.8, outDir[1] * (rB - 0.4) + sideDir[1] * 3.8, zb];
        // Clean understated chevron X-node hugging each chamfered corner
        mb.addStrut(leftA, midCenter, 0.72, 0.88, outDir, ARCH_MAT.STEEL, 0.88, 0.96, c * 0.17);
        mb.addStrut(rightA, midCenter, 0.72, 0.88, outDir, ARCH_MAT.STEEL, 0.88, 0.96, c * 0.17);
        mb.addStrut(midCenter, leftB, 0.65, 0.82, outDir, ARCH_MAT.STEEL, 0.92, 0.98, c * 0.17);
        mb.addStrut(midCenter, rightB, 0.65, 0.82, outDir, ARCH_MAT.STEEL, 0.92, 0.98, c * 0.17);
      }
    }
  }
}

function addObservationAndCrown(mb: ArchitecturalMeshBuilder, tier: ArchLodTier): void {
  const hwBase = shaftHalfWidth(SHAFT_TOP);
  const cutBase = shaftChamfer(SHAFT_TOP);
  const hwObs = 16.4;
  const cutObs = 6.2;

  // Recessed Free Sky observation lantern (522m -> 562.5m)
  mb.addOctagonalPrism(
    SHAFT_TOP,
    OBSERVATION_TOP,
    hwBase - 0.9,
    hwBase - 0.9,
    cutBase,
    hwObs,
    hwObs,
    cutObs,
    ARCH_MAT.GLASS,
    { aoBottom: 0.92, aoTop: 1.0, capTop: true, topMatId: ARCH_MAT.LOUVER },
  );

  // Subtle horizontal observation crown collar
  if (tier !== 'far') {
    mb.addOctagonalPrism(
      SHAFT_TOP - 1.2,
      SHAFT_TOP + 3.2,
      hwBase + 0.5,
      hwBase + 0.5,
      cutBase,
      hwBase + 0.2,
      hwBase + 0.2,
      cutBase,
      ARCH_MAT.STEEL,
      { aoBottom: 0.86, aoTop: 1.0, capTop: true, capBottom: true },
    );
  }

  // Sculpted stainless-steel triangular chevron gables rising from the 8 mega-columns
  // into the signature notched pyramidal crown (522m -> 562.5m)
  const faceAngles = [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5];
  if (tier !== 'far') {
    const latBase = megaColLateral(SHAFT_TOP);
    for (let f = 0; f < 4; f++) {
      const ang = faceAngles[f];
      const outDir = rotateZ([1, 0, 0], ang);
      const pLeft = rotateZ([hwBase + 1.5, -latBase, SHAFT_TOP], ang);
      const pRight = rotateZ([hwBase + 1.5, latBase, SHAFT_TOP], ang);
      const pApex = rotateZ([hwObs + 1.15, 0, OBSERVATION_TOP + 2.5], ang);
      mb.addStrut(pLeft, pApex, 1.4, 1.65, outDir, ARCH_MAT.STEEL, 0.94, 1.02, f * 0.21);
      mb.addStrut(pRight, pApex, 1.4, 1.65, outDir, ARCH_MAT.STEEL, 0.94, 1.02, f * 0.21);
    }
  }

  // Iconic truncated prismatic pyramidal crown (562.5m -> 599.1m, NO cancelled 660m spire)
  const hwCap = 2.4;
  const cutCap = 0.8;
  mb.addOctagonalPrism(
    OBSERVATION_TOP,
    TOTAL_HEIGHT,
    hwObs + 0.2,
    hwObs + 0.2,
    cutObs,
    hwCap,
    hwCap,
    cutCap,
    ARCH_MAT.GLASS,
    {
      cornerMatId: ARCH_MAT.STEEL,
      aoBottom: 0.96,
      aoTop: 1.04,
      capTop: true,
      topMatId: ARCH_MAT.STEEL,
    },
  );

  // 8 crisp converging brushed-steel crown ridges meeting at the 599.1m apex
  if (tier !== 'far') {
    for (let f = 0; f < 4; f++) {
      const ang = faceAngles[f];
      const outDir = rotateZ([1, 0, 0], ang);
      // Cardinal peak chevron spine (capped slightly inside crown apex so tip stays <= 599.1m)
      const pPeakBase = rotateZ([hwObs + 0.8, 0, OBSERVATION_TOP + 1.0], ang);
      const pPeakTop = rotateZ([hwCap * 0.8, 0, TOTAL_HEIGHT - 0.55], ang);
      mb.addStrut(pPeakBase, pPeakTop, 1.05, 1.15, outDir, ARCH_MAT.STEEL, 0.95, 1.04, f * 0.11);

      // Diagonal corner steel hip ridges
      const cAng = ang + Math.PI * 0.25;
      const cOut = rotateZ([1, 0, 0], cAng);
      const cDistBase = (hwObs - cutObs * 0.45) * Math.SQRT2;
      const cDistTop = (hwCap - cutCap * 0.45) * Math.SQRT2;
      const pCornerBase = rotateZ([cDistBase, 0, OBSERVATION_TOP - 0.5], cAng);
      const pCornerTop = rotateZ([cDistTop, 0, TOTAL_HEIGHT - 0.55], cAng);
      mb.addStrut(pCornerBase, pCornerTop, 0.9, 1.0, cOut, ARCH_MAT.STEEL, 0.94, 1.04, f * 0.13);
    }
  }
}

export function buildPingAnLod(tier: ArchLodTier): ArchitecturalLodBundle {
  const mb = new ArchitecturalMeshBuilder();
  addPodiumAndPlinth(mb, tier);
  addTowerShaft(mb, tier);
  addMegaColumnsAndBracing(mb, tier);
  addObservationAndCrown(mb, tier);

  const solid = mb.build();
  const shadow = buildGroundShadowQuad(tier === 'far' ? 115 : 148, 0.45);
  return {
    solid,
    shadowVertices: shadow.vertices,
    shadowIndices: shadow.indices,
  };
}

export const PING_AN_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-pingan-fc',
  name: '平安金融中心',
  city: '深圳',
  coord: { lat: 22.53641, lng: 114.05047 },
  bearingDeg: 0,
  realHeightMeters: TOTAL_HEIGHT,
  footprintRadiusMeters: 64,
  buildLod: buildPingAnLod,
};

/** Extensible registry of real 3D architectural landmarks rendered via MapLibre WebGL CustomLayer. */
export const ARCHITECTURAL_ASSETS: ArchitecturalAsset[] = [PING_AN_ASSET];

export const ARCHITECTURAL_LANDMARK_IDS = new Set<string>(
  ARCHITECTURAL_ASSETS.map((a) => a.landmarkId),
);
