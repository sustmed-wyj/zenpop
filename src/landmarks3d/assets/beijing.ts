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

/** 1. 中央电视台总部大楼 (234m) — authentic 3D continuous closed-loop cantilevered sculpture */
export const CCTV_HQ_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-cctv-hq',
  name: '中央电视台总部',
  city: '北京',
  coord: { lat: 39.91347, lng: 116.45805 },
  bearingDeg: 0,
  realHeightMeters: 234,
  footprintRadiusMeters: 92,
  category: 'civic',
  architectNote: '三维连续闭合悬挑巨环 · 6° 倾角双塔身与 75m 悬空 L 形钢构转角',
  paletteTint: { glass: [0.36, 0.42, 0.50], steel: [0.68, 0.72, 0.76] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 3.5, 198, 176, 6, ARCH_MAT.PLINTH);

    // Base L-shaped horizontal podium linking Tower 1 (SE) & Tower 2 (NW)
    mb.addBeveledBox(-32, -32, 3.5, 36, 64, 128, 3, ARCH_MAT.GLASS, { aoBottom: 0.74, aoTop: 0.92 });
    mb.addBeveledBox(20, -64, 3.5, 36, 128, 64, 3, ARCH_MAT.GLASS, { aoBottom: 0.74, aoTop: 0.92 });

    // Tower 1 (taller East leaning inward toward West-North)
    const t1Bot: Vec3[] = [
      [34, -46, 36], [76, -46, 36], [76, 14, 36], [34, 14, 36],
    ];
    const t1Top: Vec3[] = [
      [14, -28, 206], [56, -28, 206], [56, 32, 206], [14, 32, 206],
    ];
    mb.addLoftedRing(t1Bot, t1Top, ARCH_MAT.GLASS, { aoBottom: 0.8, aoTop: 0.98, capTop: true });

    // Tower 2 (leaning inward toward East-South)
    const t2Bot: Vec3[] = [
      [-62, 12, 36], [-20, 12, 36], [-20, 62, 36], [-62, 62, 36],
    ];
    const t2Top: Vec3[] = [
      [-42, -12, 206], [0, -12, 206], [0, 38, 206], [-42, 38, 206],
    ];
    mb.addLoftedRing(t2Bot, t2Top, ARCH_MAT.GLASS, { aoBottom: 0.8, aoTop: 0.98, capTop: true });

    // Dramatic overhanging L-shaped skybridge deck uniting both towers seamlessly at z=184..234m!
    mb.addBeveledBox(6, -10, 184, 234, 114, 48, 2.5, ARCH_MAT.GLASS, { aoBottom: 0.86, aoTop: 1.0, topMatId: ARCH_MAT.LOUVER });
    mb.addBeveledBox(-24, 12, 184, 234, 52, 82, 2.5, ARCH_MAT.GLASS, { aoBottom: 0.86, aoTop: 1.0, topMatId: ARCH_MAT.LOUVER });

    // OMA signature irregular exterior steel diagrid framing across both leaning towers & cantilever
    if (tier !== 'far') {
      const diagSegs = tier === 'near' ? 4 : 2;
      for (let i = 0; i < diagSegs; i++) {
        const f0 = i / diagSegs;
        const f1 = (i + 1) / diagSegs;
        const lerpPt = (a: Vec3, b: Vec3, t: number): Vec3 => [
          a[0] + (b[0] - a[0]) * t,
          a[1] + (b[1] - a[1]) * t,
          a[2] + (b[2] - a[2]) * t,
        ];
        // South & East faces of Tower 1
        mb.addStrut(lerpPt(t1Bot[0], t1Top[0], f0), lerpPt(t1Bot[1], t1Top[1], f1), 1.05, 1.05, [0, -1, 0], ARCH_MAT.STEEL, 0.9, 1.0);
        mb.addStrut(lerpPt(t1Bot[1], t1Top[1], f0), lerpPt(t1Bot[0], t1Top[0], f1), 1.05, 1.05, [0, -1, 0], ARCH_MAT.STEEL, 0.9, 1.0);
        mb.addStrut(lerpPt(t1Bot[1], t1Top[1], f0), lerpPt(t1Bot[2], t1Top[2], f1), 1.05, 1.05, [1, 0, 0], ARCH_MAT.STEEL, 0.9, 1.0);
        // West & South faces of Tower 2
        mb.addStrut(lerpPt(t2Bot[3], t2Top[3], f0), lerpPt(t2Bot[0], t2Top[0], f1), 1.05, 1.05, [-1, 0, 0], ARCH_MAT.STEEL, 0.9, 1.0);
        mb.addStrut(lerpPt(t2Bot[0], t2Top[0], f0), lerpPt(t2Bot[1], t2Top[1], f1), 1.05, 1.05, [0, -1, 0], ARCH_MAT.STEEL, 0.9, 1.0);
      }
      // Crisp cantilever perimeter & cross steel trusses
      mb.addStrut([63, -34, 184], [-51, -34, 234], 1.5, 1.5, [0, -1, 0], ARCH_MAT.STEEL, 0.92, 1.0);
      mb.addStrut([-51, -34, 184], [63, -34, 234], 1.5, 1.5, [0, -1, 0], ARCH_MAT.STEEL, 0.92, 1.0);
      mb.addStrut([63, -34, 234], [-51, -34, 234], 2.0, 2.0, [0, -1, 0], ARCH_MAT.STEEL, 0.95, 1.0);
      mb.addStrut([63, -34, 184], [-51, -34, 184], 2.0, 2.0, [0, -1, 0], ARCH_MAT.STEEL, 0.88, 0.96);
    }

    const shadow = buildGroundShadowQuad(124);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 2. 中国尊 (528m) — ancient Chinese bronze Zun vessel profile (broad base, pinched waist, flared crown) */
export const CHINA_ZUN_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-china-zun',
  name: '中国尊',
  city: '北京',
  coord: { lat: 39.91139, lng: 116.46028 },
  bearingDeg: 0,
  realHeightMeters: 528,
  footprintRadiusMeters: 44,
  category: 'supertall',
  architectNote: '礼器「尊」古典收腰外敞轮廓 · 圆角方形玻璃幕墙与通透顶部天灯冠',
  paletteTint: { glass: [0.46, 0.58, 0.70], steel: [0.80, 0.82, 0.84] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    const layers = tier === 'near' ? 12 : tier === 'mid' ? 8 : 5;
    const totalH = 528;

    const hwAt = (t: number) => {
      // Pinches smoothly to narrowest waist at t=0.66 then flares gracefully back out at crown!
      const waist = Math.pow((t - 0.66) / 0.66, 2);
      if (t < 0.66) return 26.5 + (38.0 - 26.5) * waist;
      const flare = Math.pow((t - 0.66) / 0.34, 1.65);
      return 26.5 + (34.5 - 26.5) * flare;
    };

    mb.addBeveledBox(0, 0, -2, 4, 96, 96, 7, ARCH_MAT.PLINTH);
    mb.addBeveledBox(0, 0, 4, 22, 82, 82, 8, ARCH_MAT.STONE);

    for (let i = 0; i < layers; i++) {
      const t0 = i / layers;
      const t1 = (i + 1) / layers;
      const z0 = 22 + (totalH - 22) * t0;
      const z1 = 22 + (totalH - 22) * t1;
      const isCrown = i === layers - 1;
      const hw0 = hwAt(t0);
      const hw1 = hwAt(t1);
      mb.addOctagonalPrism(
        z0,
        z1,
        hw0,
        hw0,
        hw0 * 0.28,
        hw1,
        hw1,
        hw1 * 0.28,
        isCrown ? ARCH_MAT.SKYLIGHT : ARCH_MAT.GLASS,
        { aoBottom: 0.8 + t0 * 0.16, aoTop: 0.99, capTop: isCrown, topMatId: ARCH_MAT.LOUVER },
      );
      if (tier === 'near' && i % 2 === 1 && i < layers - 1) {
        mb.addOctagonalPrism(z1 - 2.6, z1, hw1 + 0.5, hw1 + 0.5, hw1 * 0.27, hw1 + 0.5, hw1 + 0.5, hw1 * 0.27, ARCH_MAT.LOUVER);
      }
    }

    // Crisp crown silver parapet ring
    const topHw = hwAt(1);
    mb.addOctagonalPrism(totalH - 4, totalH + 6, topHw + 0.8, topHw + 0.8, topHw * 0.28, topHw + 0.8, topHw + 0.8, topHw * 0.28, ARCH_MAT.STEEL);

    const shadow = buildGroundShadowQuad(88);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 3. 国家体育场鸟巢 (69m, miniatureScale 1.35) — saddle-shaped elliptical steel nest bowl */
export const BIRDS_NEST_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-birds-nest',
  name: '国家体育场鸟巢',
  city: '北京',
  coord: { lat: 39.9914, lng: 116.39029 },
  bearingDeg: 0,
  realHeightMeters: 69,
  footprintRadiusMeters: 150,
  category: 'civic',
  miniatureScale: 1.3,
  architectNote: '双曲马鞍形椭圆体育场 · 内嵌赤陶红内碗与交织钢桁架鸟巢外壳',
  paletteTint: { terracotta: [0.68, 0.28, 0.26], steel: [0.74, 0.76, 0.78] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    const rx = 112;
    const ry = 88;
    const seg = tier === 'near' ? 24 : tier === 'mid' ? 18 : 12;

    // Ground plaza disc
    mb.addCylinderFrustum(0, 0, -2, 3.5, rx + 20, ry + 20, rx + 18, ry + 18, seg, ARCH_MAT.PLINTH, { capTop: true });
    // Deep recessed crimson inner seating bowl
    mb.addCylinderFrustum(0, 0, 3.5, 44, rx * 0.82, ry * 0.82, rx * 0.90, ry * 0.90, seg, ARCH_MAT.TERRACOTTA, {
      aoBottom: 0.65,
      aoTop: 0.9,
      capTop: false,
    });
    // Dark green/slate inner field slab recessed at bottom
    mb.addCylinderFrustum(0, 0, 3.5, 6.0, rx * 0.62, ry * 0.62, rx * 0.62, ry * 0.62, seg, ARCH_MAT.LOUVER, { capTop: true });

    // Saddle-shaped roof height wave (higher north/south flanks, lower east/west curves)
    const saddleZ = (t: number, theta: number) =>
      Math.pow(t, 0.9) * (Math.cos(theta * 2) * -10 + 12);

    // Sculptural silver-gray interlocking steel diagrid "bird's nest" facade shell!
    mb.addDiagridShell(
      3.5,
      54,
      (t) => rx * (0.94 + Math.sin(t * Math.PI * 0.7) * 0.08 - Math.pow(t, 2.0) * 0.14),
      (t) => ry * (0.94 + Math.sin(t * Math.PI * 0.7) * 0.08 - Math.pow(t, 2.0) * 0.14),
      (t) => t * 0.28,
      tier === 'near' ? 6 : 4,
      tier === 'near' ? 18 : tier === 'mid' ? 12 : 10,
      tier === 'near' ? 2.4 : 2.9,
      ARCH_MAT.STEEL,
      { addRings: true, ringStride: 2, zOffsetFn: saddleZ, aoBottom: 0.78, aoTop: 1.0 },
    );

    const shadow = buildGroundShadowQuad(140);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 4. 天坛祈年殿 (38m, miniatureScale 2.3) — 3-tier marble altar, vermilion drum & triple cobalt roof */
export const TEMPLE_HEAVEN_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-temple-heaven',
  name: '天坛祈年殿',
  city: '北京',
  coord: { lat: 39.88225, lng: 116.40662 },
  bearingDeg: 0,
  realHeightMeters: 38,
  footprintRadiusMeters: 42,
  category: 'cultural',
  miniatureScale: 2.3,
  architectNote: '三层汉白玉圆形祈谷坛 · 朱红圆柱殿身与三重檐普鲁士蓝琉璃宝顶',
  paletteTint: { cobaltTile: [0.22, 0.37, 0.65], terracotta: [0.68, 0.28, 0.24], glazedGold: [0.82, 0.66, 0.30] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    const seg = tier === 'near' ? 20 : tier === 'mid' ? 14 : 10;

    // 3-tier circular white marble altar terrace
    mb.addCylinderFrustum(0, 0, -2, 3.0, 46, 46, 44, 44, seg, ARCH_MAT.PLINTH, { capTop: true });
    mb.addCylinderFrustum(0, 0, 3.0, 6.4, 38, 38, 36.5, 36.5, seg, ARCH_MAT.CONCRETE, { capTop: true, aoBottom: 0.84, aoTop: 0.98 });
    mb.addCylinderFrustum(0, 0, 6.4, 9.8, 30, 30, 28.5, 28.5, seg, ARCH_MAT.CONCRETE, { capTop: true, aoBottom: 0.88, aoTop: 1.0 });

    // Lower circular vermilion colonnade drum (heightened so triple roofs separate cleanly at high tilt!)
    mb.addCylinderFrustum(0, 0, 9.8, 23.2, 18.8, 18.8, 18.8, 18.8, seg, ARCH_MAT.TERRACOTTA, { capTop: true });
    // Tier 1 wide cobalt glazed eave
    mb.addPagodaRoofTier(0, 0, 22.4, 5.8, seg, 26.8, 15.2, ARCH_MAT.COBALT_TILE, { upturn: 0.7, aoBottom: 0.82, aoTop: 0.98 });
    // Tier 2 drum & mid cobalt eave
    mb.addCylinderFrustum(0, 0, 27.8, 35.4, 14.0, 14.0, 14.0, 14.0, seg, ARCH_MAT.TERRACOTTA, { capTop: true });
    mb.addPagodaRoofTier(0, 0, 34.6, 5.4, seg, 20.6, 10.6, ARCH_MAT.COBALT_TILE, { upturn: 0.6, aoBottom: 0.86, aoTop: 1.0 });
    // Tier 3 conical crown cobalt roof
    mb.addCylinderFrustum(0, 0, 39.6, 45.2, 9.8, 9.8, 9.8, 9.8, seg, ARCH_MAT.TERRACOTTA, { capTop: true });
    mb.addPagodaRoofTier(0, 0, 44.4, 9.6, seg, 15.2, 1.3, ARCH_MAT.COBALT_TILE, { upturn: 0.5, aoBottom: 0.88, aoTop: 1.0 });
    // Golden finial sphere topping the iconic triple roof
    mb.addSphere(0, 0, 55.2, 2.5, 6, 10, ARCH_MAT.GLAZED_GOLD, { aoBase: 0.94 });

    const shadow = buildGroundShadowQuad(62);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 5. 故宫太和殿 (35m, miniatureScale 2.0) — 3-tier marble terrace, vermilion hall & double golden hip roof */
export const FORBIDDEN_CITY_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-forbidden-city',
  name: '故宫太和殿',
  city: '北京',
  coord: { lat: 39.91594, lng: 116.39081 },
  bearingDeg: 0,
  realHeightMeters: 35,
  footprintRadiusMeters: 52,
  category: 'cultural',
  miniatureScale: 2.0,
  architectNote: '三层汉白玉须弥座御路 · 朱红柱廊与重檐庑殿顶鎏金黄瓦',
  paletteTint: { terracotta: [0.68, 0.25, 0.21], glazedGold: [0.84, 0.65, 0.28] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    // 3-tier rectangular Sumi white marble terrace + imperial southern stair ramp
    mb.addBeveledBox(0, 0, -2, 3.0, 96, 62, 2.5, ARCH_MAT.PLINTH);
    mb.addBeveledBox(0, 0, 3.0, 6.2, 84, 52, 2.0, ARCH_MAT.CONCRETE);
    mb.addBeveledBox(0, 0, 6.2, 9.4, 72, 42, 1.8, ARCH_MAT.CONCRETE);
    if (tier !== 'far') {
      mb.addBeveledBox(0, -26, 2.0, 9.0, 14, 16, 0.8, ARCH_MAT.CONCRETE);
    }

    // Vermilion imperial hall body
    mb.addBeveledBox(0, 0, 9.4, 21.5, 58, 28, 1.2, ARCH_MAT.TERRACOTTA, { aoBottom: 0.8, aoTop: 0.96 });
    // Lower double eave hip roof
    mb.addGableRoof(0, 0, 20.5, 6.5, 68, 38, ARCH_MAT.GLAZED_GOLD, { hipInset: 10 });
    // Upper recessed clerestory & grand imperial hip roof
    mb.addBeveledBox(0, 0, 25.0, 30.0, 44, 20, 0.8, ARCH_MAT.TERRACOTTA);
    mb.addGableRoof(0, 0, 29.2, 11.2, 54, 30, ARCH_MAT.GLAZED_GOLD, { hipInset: 12 });

    const shadow = buildGroundShadowQuad(74);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

export const BEIJING_ASSETS: ArchitecturalAsset[] = [
  CCTV_HQ_ASSET,
  CHINA_ZUN_ASSET,
  BIRDS_NEST_ASSET,
  TEMPLE_HEAVEN_ASSET,
  FORBIDDEN_CITY_ASSET,
];
