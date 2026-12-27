import {
  ARCH_MAT,
  type ArchitecturalAsset,
  type ArchitecturalLodBundle,
  type ArchLodTier,
} from '../types';
import {
  ArchitecturalMeshBuilder,
  buildGroundShadowQuad,
  type Vec3,
} from '../meshBuilder';

/** 1. 东方明珠广播电视塔 (468m) — tripod diagonal legs, 3 vertical shafts, 3 rose-pearl spheres & antenna */
export const ORIENTAL_PEARL_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-oriental-pearl',
  name: '东方明珠塔',
  city: '上海',
  coord: { lat: 31.24195, lng: 121.49526 },
  bearingDeg: 0,
  realHeightMeters: 468,
  footprintRadiusMeters: 62,
  category: 'tower',
  architectNote: '三柱斜撑巨腿 · 大小玫瑰珍珠球体与玻璃观光带 · 太空舱及阶梯钢桅',
  paletteTint: {
    rosePearl: [0.85, 0.44, 0.58],
  },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    const seg = tier === 'near' ? 20 : tier === 'mid' ? 14 : 10;
    const latS = tier === 'near' ? 12 : tier === 'mid' ? 8 : 6;

    // Circular terrace plinth grounding the tripod
    mb.addCylinderFrustum(0, 0, -2, 6, 56, 56, 52, 52, seg, ARCH_MAT.PLINTH, { capTop: true, aoBottom: 0.68, aoTop: 0.92 });
    mb.addCylinderFrustum(0, 0, 6, 15, 42, 42, 38, 38, seg, ARCH_MAT.CONCRETE, { capTop: true, aoBottom: 0.8, aoTop: 0.96 });

    // Central core elevator cylinder
    mb.addCylinderFrustum(0, 0, 15, 86, 10, 10, 9.5, 9.5, Math.max(8, seg - 4), ARCH_MAT.CONCRETE, { capTop: true });

    // 3 iconic splayed tripod diagonal columns + 3 vertical columns holding the lower & upper spheres
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Outer diagonal mega-strut meeting lower sphere (z=90)
      const pBase: Vec3 = [ca * 40, sa * 40, 12];
      const pTop: Vec3 = [ca * 11, sa * 11, 88];
      mb.addStrut(pBase, pTop, 4.4, 4.4, [ca, sa, 0.25], ARCH_MAT.CONCRETE, 0.78, 0.95, i * 0.2);

      // Vertical elevator column rising through both spheres (z=15..263)
      const vx = ca * 13.5;
      const vy = sa * 13.5;
      mb.addCylinderFrustum(vx, vy, 15, 258, 4.3, 4.3, 3.8, 3.8, tier === 'near' ? 10 : 6, ARCH_MAT.STEEL, {
        aoBottom: 0.8,
        aoTop: 0.98,
      });

      if (tier !== 'far') {
        // Horizontal truss cross-braces linking the 3 columns at 3 elevations
        for (const bz of [56, 146, 198, 232]) {
          const nextA = ((i + 1) / 3) * Math.PI * 2 + Math.PI / 6;
          const pA: Vec3 = [ca * 13.5, sa * 13.5, bz];
          const pB: Vec3 = [Math.cos(nextA) * 13.5, Math.sin(nextA) * 13.5, bz];
          mb.addStrut(pA, pB, 1.5, 1.5, [0, 0, 1], ARCH_MAT.STEEL, 0.85, 0.95);
        }
        // Small side sight-seeing sphere pods attached to the tripod
        const pPod: Vec3 = [ca * 26, sa * 26, 60];
        mb.addSphere(pPod[0], pPod[1], pPod[2], 7.0, Math.max(4, latS - 4), Math.max(6, seg - 8), ARCH_MAT.ROSE_PEARL);
      }
    }

    // Lower giant pearl sphere (50m diameter, centered at z=90)
    mb.addSphere(0, 0, 92, 25.5, latS, seg, ARCH_MAT.ROSE_PEARL, {
      bandMatId: ARCH_MAT.GLASS,
      bandLatMin: 0.42,
      bandLatMax: 0.58,
      aoBase: 0.84,
    });

    // Upper pearl sphere (45m diameter, centered at z=263)
    mb.addSphere(0, 0, 263, 22.5, latS, seg, ARCH_MAT.ROSE_PEARL, {
      bandMatId: ARCH_MAT.GLASS,
      bandLatMin: 0.43,
      bandLatMax: 0.57,
      aoBase: 0.88,
    });

    // Neck cylinder connecting upper sphere to space capsule
    mb.addCylinderFrustum(0, 0, 282, 342, 6.2, 6.2, 4.4, 4.4, Math.max(8, seg - 4), ARCH_MAT.STEEL);

    // Space capsule upper sphere (14m diameter at z=346)
    mb.addSphere(0, 0, 346, 8.2, Math.max(6, latS - 2), Math.max(8, seg - 4), ARCH_MAT.ROSE_PEARL, {
      bandMatId: ARCH_MAT.SKYLIGHT,
      bandLatMin: 0.4,
      bandLatMax: 0.6,
    });

    // Stepped tapered steel antenna spire (354..468m)
    mb.addCylinderFrustum(0, 0, 353, 392, 3.6, 3.6, 2.2, 2.2, 8, ARCH_MAT.STEEL, { capTop: true });
    mb.addCylinderFrustum(0, 0, 392, 468, 2.0, 2.0, 0.5, 0.5, 8, ARCH_MAT.STEEL, { capTop: true, aoTop: 1.0 });

    const shadow = buildGroundShadowQuad(90);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 2. 上海中心大厦 (632m) — 120° twisting rounded-triangle double-skin glass shaft */
export const SHANGHAI_TOWER_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-shanghai-tower',
  name: '上海中心大厦',
  city: '上海',
  coord: { lat: 31.23565, lng: 121.50125 },
  bearingDeg: 18,
  realHeightMeters: 632,
  footprintRadiusMeters: 52,
  category: 'supertall',
  architectNote: '9 大功能区 120° 螺旋旋转收分 · 圆角三角双层玻璃幕墙与斜切天窗冠顶',
  paletteTint: { glass: [0.46, 0.60, 0.72] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    const zones = tier === 'near' ? 9 : tier === 'mid' ? 6 : 4;
    const sub = tier === 'near' ? 5 : tier === 'mid' ? 3 : 2;
    const totalH = 602;
    const podiumH = 38;
    const totalTwist = (120 * Math.PI) / 180;

    // Podium plaza
    mb.addCylinderFrustum(0, 0, -2, 4, 62, 62, 59, 59, 18, ARCH_MAT.PLINTH, { capTop: true, aoBottom: 0.68 });
    mb.addBeveledBox(0, 0, 4, podiumH, 86, 76, 8, ARCH_MAT.CONCRETE, { aoBottom: 0.78, aoTop: 0.96 });
    if (tier === 'near') {
      mb.addBeveledBox(0, 0, 12, 30, 87, 77, 8.2, ARCH_MAT.GLASS, { facadePhaseOffset: 0.25 });
    }

    // 9 vertically stacked zones twisting smoothly upward 120° with sky-lobby belt louvers
    for (let i = 0; i < zones; i++) {
      const t0 = i / zones;
      const t1 = (i + 1) / zones;
      const z0 = podiumH + (totalH - podiumH) * t0;
      const z1 = podiumH + (totalH - podiumH) * t1;
      const zBelt = z1 - (tier === 'far' ? 0 : 4.2);
      const r0 = 38 - Math.pow(t0, 0.92) * 18.5;
      const r1 = 38 - Math.pow(t1, 0.92) * 18.5;
      const rot0 = t0 * totalTwist;
      const rot1 = t1 * totalTwist;

      mb.addTwistedPolygonPrism(z0, zBelt, r0, r1, 3, rot0, rot1, ARCH_MAT.GLASS, {
        bulge: 0.24,
        subPerSide: sub,
        aoBottom: 0.84 + t0 * 0.12,
        aoTop: 0.96,
        capTop: i === zones - 1,
        facadePhase: i * 0.19,
      });

      if (tier !== 'far' && i < zones - 1) {
        mb.addTwistedPolygonPrism(zBelt, z1, r1 - 0.8, r1 - 0.8, 3, rot1, rot1, ARCH_MAT.LOUVER, {
          bulge: 0.24,
          subPerSide: Math.max(2, sub - 1),
          aoBottom: 0.70,
          aoTop: 0.80,
          capTop: true,
        });
      }
    }

    // Sculpted ascending crown parapet lip reaching 632m
    const crownRot = totalTwist;
    const crownZ = totalH;
    const cR = 19.5;
    mb.addTwistedPolygonPrism(crownZ - 6, crownZ + 30, cR, cR * 0.88, 3, crownRot, crownRot + 0.09, ARCH_MAT.STEEL, {
      bulge: 0.22,
      subPerSide: Math.max(2, sub - 1),
      aoBottom: 0.9,
      aoTop: 1.0,
      capTop: false,
    });
    // Recessed open sky-well roof
    mb.addCylinderFrustum(0, 0, crownZ - 4, crownZ + 8, cR * 0.65, cR * 0.65, cR * 0.62, cR * 0.62, 12, ARCH_MAT.SKYLIGHT, {
      capTop: true,
      aoTop: 1.0,
    });

    const shadow = buildGroundShadowQuad(105);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 3. 上海环球金融中心 (492m) — chisel profile with TRUE open trapezoidal summit aperture */
export const SWFC_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-swfc',
  name: '上海环球金融中心',
  city: '上海',
  coord: { lat: 31.23667, lng: 121.50278 },
  bearingDeg: -10,
  realHeightMeters: 492,
  footprintRadiusMeters: 42,
  category: 'supertall',
  architectNote: '双弧斜切凿形立面 · 顶部贯通式梯形风洞天门与钢构天桥',
  paletteTint: { glass: [0.40, 0.52, 0.66], steel: [0.76, 0.80, 0.84] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    // Podium
    mb.addBeveledBox(0, 0, -2, 4, 88, 88, 5, ARCH_MAT.PLINTH, { aoBottom: 0.66 });
    mb.addBeveledBox(0, 0, 4, 34, 68, 68, 4, ARCH_MAT.CONCRETE, { aoBottom: 0.78 });

    // Lower solid square-to-chisel lofted body (34..395m)
    const steps = tier === 'near' ? 6 : tier === 'mid' ? 4 : 2;
    const baseHw = 29;
    const apertureBot = 395;
    const apertureTop = 468;
    const totalH = 492;

    const hwXAt = (z: number) => {
      const t = Math.max(0, Math.min(1, (z - 34) / (totalH - 34)));
      return baseHw * (1 - 0.14 * t);
    };
    const hwYAt = (z: number) => {
      const t = Math.max(0, Math.min(1, (z - 34) / (totalH - 34)));
      // Dramatic diagonal chisel taper along Y axis producing the razor peak
      return baseHw * (1 - 0.74 * Math.pow(t, 1.35));
    };

    for (let i = 0; i < steps; i++) {
      const z0 = 34 + ((apertureBot - 34) * i) / steps;
      const z1 = 34 + ((apertureBot - 34) * (i + 1)) / steps;
      mb.addOctagonalPrism(
        z0,
        z1,
        hwXAt(z0),
        hwYAt(z0),
        3.2,
        hwXAt(z1),
        hwYAt(z1),
        2.8,
        ARCH_MAT.GLASS,
        { aoBottom: 0.8 + i * 0.03, aoTop: 0.94, capTop: i === steps - 1 },
      );
      if (tier === 'near' && (i === 1 || i === 3)) {
        // Horizontal steel structural trim lines
        mb.addOctagonalPrism(z1 - 3.5, z1, hwXAt(z1) + 0.5, hwYAt(z1) + 0.5, 3.0, hwXAt(z1) + 0.5, hwYAt(z1) + 0.5, 3.0, ARCH_MAT.LOUVER);
      }
    }

    // Two flanking vertical legs around the OPEN through-cut trapezoidal aperture (395..468m)
    const legYBot = hwYAt(apertureBot);
    const legYTop = hwYAt(apertureTop);
    const legXBot = hwXAt(apertureBot);
    const legXTop = hwXAt(apertureTop);
    const innerBot = 14.2;
    const innerTop = 17.0;

    for (const sign of [-1, 1]) {
      const xOuter0 = sign * legXBot;
      const xInner0 = sign * innerBot;
      const xOuter1 = sign * legXTop;
      const xInner1 = sign * innerTop;
      const xMin0 = Math.min(xOuter0, xInner0);
      const xMax0 = Math.max(xOuter0, xInner0);
      const xMin1 = Math.min(xOuter1, xInner1);
      const xMax1 = Math.max(xOuter1, xInner1);

      const bot: Vec3[] = [
        [xMin0, -legYBot, apertureBot],
        [xMax0, -legYBot, apertureBot],
        [xMax0, legYBot, apertureBot],
        [xMin0, legYBot, apertureBot],
      ];
      const top: Vec3[] = [
        [xMin1, -legYTop, apertureTop],
        [xMax1, -legYTop, apertureTop],
        [xMax1, legYTop, apertureTop],
        [xMin1, legYTop, apertureTop],
      ];
      mb.addLoftedRing(bot, top, ARCH_MAT.STEEL, { aoBottom: 0.9, aoTop: 1.0, capTop: true });
    }

    // Crisp recessed horizontal steel lintel collar framing the bottom of the sky portal
    mb.addLoftedRing(
      [
        [-legXBot, -legYBot - 0.5, apertureBot - 3],
        [legXBot, -legYBot - 0.5, apertureBot - 3],
        [legXBot, legYBot + 0.5, apertureBot - 3],
        [-legXBot, legYBot + 0.5, apertureBot - 3],
      ],
      [
        [-legXBot, -legYBot - 0.5, apertureBot + 1.5],
        [legXBot, -legYBot - 0.5, apertureBot + 1.5],
        [legXBot, legYBot + 0.5, apertureBot + 1.5],
        [-legXBot, legYBot + 0.5, apertureBot + 1.5],
      ],
      ARCH_MAT.LOUVER,
      { aoBottom: 0.8, aoTop: 0.92, capTop: true },
    );

    // Top skybridge beam spanning cleanly across the trapezoidal aperture (468..492m)
    const topY = hwYAt(totalH);
    const topX = hwXAt(totalH);
    const bridgeBot: Vec3[] = [
      [-legXTop, -legYTop, apertureTop],
      [legXTop, -legYTop, apertureTop],
      [legXTop, legYTop, apertureTop],
      [-legXTop, legYTop, apertureTop],
    ];
    const bridgeTop: Vec3[] = [
      [-topX, -topY, totalH],
      [topX, -topY, totalH],
      [topX, topY, totalH],
      [-topX, topY, totalH],
    ];
    mb.addLoftedRing(bridgeBot, bridgeTop, ARCH_MAT.STEEL, {
      aoBottom: 0.92,
      aoTop: 1.0,
      capBottom: true,
      capTop: true,
    });

    const shadow = buildGroundShadowQuad(90);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 4. 金茂大厦 (420.5m) — 8 diminishing pagoda-inspired Art Deco setbacks + lattice spire */
export const JIN_MAO_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-jinmao',
  name: '金茂大厦',
  city: '上海',
  coord: { lat: 31.23725, lng: 121.50142 },
  bearingDeg: 0,
  realHeightMeters: 420.5,
  footprintRadiusMeters: 40,
  category: 'supertall',
  architectNote: '传统宝塔八段递增收分 · 银铝竖向肋骨与阶梯钢塔尖',
  paletteTint: { glass: [0.44, 0.50, 0.58], steel: [0.80, 0.81, 0.82] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 4, 86, 86, 5, ARCH_MAT.PLINTH, { aoBottom: 0.66 });
    mb.addBeveledBox(0, 0, 4, 30, 68, 62, 4, ARCH_MAT.STONE, { aoBottom: 0.78 });

    // 8 classic diminishing pagoda tiers (Fibonacci-inspired rhythm shrinking upward)
    const tiers: Array<[number, number, number]> = [
      [30, 96, 26],
      [96, 152, 23.6],
      [152, 200, 21.3],
      [200, 240, 19.0],
      [240, 274, 16.8],
      [274, 304, 14.7],
      [304, 330, 12.6],
      [330, 354, 10.6],
    ];

    for (let i = 0; i < tiers.length; i++) {
      const [z0, z1, hw] = tiers[i];
      // Main glazed octagonal shaft
      mb.addOctagonalPrism(z0, z1, hw, hw, hw * 0.22, hw, hw, hw * 0.22, ARCH_MAT.GLASS, {
        aoBottom: 0.8 + i * 0.025,
        aoTop: 0.96,
        capTop: true,
        topMatId: ARCH_MAT.STEEL,
        facadePhaseOffset: i * 0.14,
      });

      // Signature cruciform projecting aluminum wing fins on 4 cardinal faces
      if (tier !== 'far') {
        const wingW = hw * 0.96;
        const wingD = hw * 2.18;
        mb.addBeveledBox(0, 0, z0, z1 - 1.5, wingD, wingW, 1.8, ARCH_MAT.STEEL, {
          aoBottom: 0.84,
          aoTop: 0.98,
          topMatId: ARCH_MAT.STEEL,
        });
        mb.addBeveledBox(0, 0, z0, z1 - 1.5, wingW, wingD, 1.8, ARCH_MAT.STEEL, {
          aoBottom: 0.84,
          aoTop: 0.98,
          topMatId: ARCH_MAT.STEEL,
        });
      }
      // Subtle recessed cornice band marking each setback
      mb.addOctagonalPrism(z1 - 2.6, z1 + 0.5, hw * 1.04, hw * 1.04, hw * 0.2, hw * 1.04, hw * 1.04, hw * 0.2, ARCH_MAT.LOUVER);
    }

    // Stepped Art Deco steel crown & needle spire reaching 420.5m
    mb.addOctagonalPrism(354, 372, 8.2, 8.2, 1.8, 5.2, 5.2, 1.2, ARCH_MAT.STEEL, { capTop: true });
    mb.addCylinderFrustum(0, 0, 372, 394, 4.0, 4.0, 2.2, 2.2, 8, ARCH_MAT.STEEL, { capTop: true });
    mb.addCylinderFrustum(0, 0, 394, 420.5, 1.8, 1.8, 0.45, 0.45, 8, ARCH_MAT.STEEL, { capTop: true, aoTop: 1.0 });

    const shadow = buildGroundShadowQuad(82);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 5. 外滩海关钟楼 (79m, miniatureScale 1.55) — Neoclassical granite riverside hall & pyramidal clock tower */
export const BUND_CLOCK_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-bund-clock',
  name: '外滩海关钟楼',
  city: '上海',
  coord: { lat: 31.23864, lng: 121.48564 },
  bearingDeg: 18,
  realHeightMeters: 79,
  footprintRadiusMeters: 38,
  category: 'cultural',
  miniatureScale: 1.55,
  architectNote: '新古典主义花岗岩外滩立面 · 柱廊门庭 · 四面大钟与铜顶方尖钟塔',
  paletteTint: { stone: [0.76, 0.72, 0.65], steel: [0.36, 0.42, 0.42] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    // Base granite plinth
    mb.addBeveledBox(0, 0, -2, 3.5, 68, 52, 2.5, ARCH_MAT.PLINTH);
    // Main neoclassical limestone block
    mb.addBeveledBox(0, 0, 3.5, 34, 58, 42, 1.8, ARCH_MAT.STONE, { aoBottom: 0.78, aoTop: 0.96, topMatId: ARCH_MAT.CONCRETE });
    // Recessed window ribbons
    if (tier !== 'far') {
      mb.addBeveledBox(0, 0, 9, 28, 58.8, 36, 1.8, ARCH_MAT.GLASS);
      // Front Doric colonnade portico pillars
      for (let i = -2; i <= 2; i++) {
        mb.addCylinderFrustum(i * 5.2, -22, 3.5, 22, 1.4, 1.4, 1.25, 1.25, 8, ARCH_MAT.CONCRETE, { capTop: true });
      }
      mb.addBeveledBox(0, -21.5, 22, 26, 26, 6, 0.8, ARCH_MAT.STONE);
    }

    // Stepped clock tower shaft rising from roof center
    mb.addBeveledBox(0, -2, 34, 58, 18, 18, 1.2, ARCH_MAT.STONE, { aoBottom: 0.84, aoTop: 0.98 });
    // Glowing recessed clock dials on all 4 cardinal faces
    mb.addBeveledBox(0, -2, 47, 54, 18.8, 7.6, 0.5, ARCH_MAT.SKYLIGHT);
    mb.addBeveledBox(0, -2, 47, 54, 7.6, 18.8, 0.5, ARCH_MAT.SKYLIGHT);
    // Belfry lantern stage
    mb.addBeveledBox(0, -2, 58, 66, 13, 13, 1.0, ARCH_MAT.CONCRETE, { aoBottom: 0.88, aoTop: 1.0 });
    // Dark bronze-slate pyramidal roof spire
    mb.addGableRoof(0, -2, 66, 13, 14.5, 14.5, ARCH_MAT.STEEL, { hipInset: 7.0 });

    const shadow = buildGroundShadowQuad(66);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

export const SHANGHAI_ASSETS: ArchitecturalAsset[] = [
  ORIENTAL_PEARL_ASSET,
  SHANGHAI_TOWER_ASSET,
  SWFC_ASSET,
  JIN_MAO_ASSET,
  BUND_CLOCK_ASSET,
];
