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

/** 1. 香港中银大厦 (367.4m) — I.M. Pei's 4 rising angled triangular prisms & silver X-bracing */
export const BOC_TOWER_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-boc-tower',
  name: '中银大厦',
  city: '香港',
  coord: { lat: 22.27924, lng: 114.16158 },
  bearingDeg: 22,
  realHeightMeters: 367.4,
  footprintRadiusMeters: 38,
  category: 'supertall',
  architectNote: '贝聿铭经典四柱节节高三角棱镜 · 斜切玻璃天顶与巨型银色 X 形斜撑',
  paletteTint: { glass: [0.44, 0.58, 0.70], steel: [0.82, 0.84, 0.86] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 4, 72, 72, 4, ARCH_MAT.PLINTH);
    mb.addBeveledBox(0, 0, 4, 24, 58, 58, 3, ARCH_MAT.STONE);

    const addTriPrism = (pts2d: Array<[number, number]>, z0: number, zTops: [number, number, number]) => {
      const bot: Vec3[] = pts2d.map(([x, y]) => [x, y, z0]);
      const top: Vec3[] = pts2d.map(([x, y], idx) => [x, y, zTops[idx]]);
      mb.addLoftedRing(bot, top, ARCH_MAT.GLASS, { aoBottom: 0.8, aoTop: 1.0, capTop: true });
      if (tier !== 'far') {
        for (let i = 0; i < 3; i++) {
          const j = (i + 1) % 3;
          mb.addStrut(bot[i], top[j], 1.15, 1.15, [0, 0, 1], ARCH_MAT.STEEL, 0.88, 1.0);
          mb.addStrut(bot[j], top[i], 1.15, 1.15, [0, 0, 1], ARCH_MAT.STEEL, 0.88, 1.0);
        }
      }
    };

    const s = 23;
    // 4 ascending triangular quadrants mimicking bamboo growth
    addTriPrism([[-s, -s], [0, 0], [-s, s]], 24, [152, 224, 152]);
    addTriPrism([[-s, -s], [s, -s], [0, 0]], 24, [196, 260, 260]);
    addTriPrism([[s, -s], [s, s], [0, 0]], 24, [240, 286, 304]);
    addTriPrism([[-s, s], [0, 0], [s, s]], 24, [224, 304, 272]);

    // Iconic twin slender silver roof masts reaching 367.4m
    mb.addCylinderFrustum(2, 2, 300, 367.4, 1.4, 1.4, 0.4, 0.4, 8, ARCH_MAT.STEEL, { capTop: true });
    mb.addCylinderFrustum(14, 14, 282, 344, 1.2, 1.2, 0.38, 0.38, 8, ARCH_MAT.STEEL, { capTop: true });

    const shadow = buildGroundShadowQuad(74);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 2. 西湖雷峰塔 (71.7m, miniatureScale 1.7) — historic stone base & 5-story octagonal bronze pagoda */
export const LEIFENG_PAGODA_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-leifeng-pagoda',
  name: '西湖雷峰塔',
  city: '杭州',
  coord: { lat: 30.23388, lng: 120.14501 },
  bearingDeg: 0,
  realHeightMeters: 71.7,
  footprintRadiusMeters: 36,
  category: 'cultural',
  miniatureScale: 1.7,
  architectNote: '台基遗址底座 · 五层八角古铜飞檐楼阁式宝塔与高耸刹顶',
  paletteTint: { terracotta: [0.64, 0.38, 0.28], glazedGold: [0.74, 0.54, 0.30] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addOctagonalPrism(-2, 12, 34, 34, 8, 28, 28, 6, ARCH_MAT.PLINTH, { capTop: true });
    mb.addOctagonalPrism(12, 18, 26, 26, 6, 24, 24, 5, ARCH_MAT.STONE, { capTop: true });

    const levels = tier === 'far' ? 3 : 5;
    let z = 18;
    for (let i = 0; i < levels; i++) {
      const r = 17.5 - i * 1.9;
      const h = i === 0 ? 11.5 : 8.2;
      mb.addCylinderFrustum(0, 0, z, z + h, r, r, r * 0.96, r * 0.96, 8, ARCH_MAT.TERRACOTTA, { capTop: true });
      mb.addPagodaRoofTier(0, 0, z + h - 0.8, 3.6, 8, r + 5.2, r - 2.0, ARCH_MAT.GLAZED_GOLD, { upturn: 0.9 });
      z += h + 2.2;
    }
    mb.addCylinderFrustum(0, 0, z, z + 15, 2.2, 2.2, 0.4, 0.4, 8, ARCH_MAT.GLAZED_GOLD, { capTop: true });

    const shadow = buildGroundShadowQuad(58);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 3. 黄鹤楼 (51.4m, miniatureScale 1.9) — 5-tier golden flying-eave pavilion on stone cliff terrace */
export const YELLOW_CRANE_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-yellow-crane',
  name: '黄鹤楼',
  city: '武汉',
  coord: { lat: 30.54708, lng: 114.29705 },
  bearingDeg: 0,
  realHeightMeters: 51.4,
  footprintRadiusMeters: 34,
  category: 'cultural',
  miniatureScale: 1.9,
  architectNote: '蛇山基台 · 五层四角翘檐鎏金黄瓦飞楼与朱红回廊',
  paletteTint: { glazedGold: [0.84, 0.64, 0.26], terracotta: [0.68, 0.28, 0.23] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 8, 56, 56, 4, ARCH_MAT.STONE);
    const levels = tier === 'far' ? 3 : 5;
    let z = 8;
    for (let i = 0; i < levels; i++) {
      const r = 18 - i * 2.1;
      const h = 7.4;
      mb.addBeveledBox(0, 0, z, z + h, r * 1.65, r * 1.65, 1.0, ARCH_MAT.TERRACOTTA);
      mb.addPagodaRoofTier(0, 0, z + h - 0.6, 3.8, 4, r * 1.62, r * 0.72, ARCH_MAT.GLAZED_GOLD, {
        rotZ: Math.PI / 4,
        upturn: 1.5,
      });
      z += h + 2.4;
    }
    mb.addCylinderFrustum(0, 0, z - 0.6, z + 10, 2.0, 2.0, 0.4, 0.4, 8, ARCH_MAT.GLAZED_GOLD, { capTop: true });

    const shadow = buildGroundShadowQuad(56);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 4. 大雁塔 (64.5m, miniatureScale 1.75) — 7-story Tang dynasty square warm-stone brick pagoda */
export const GIANT_GOOSE_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-giant-goose',
  name: '大雁塔',
  city: '西安',
  coord: { lat: 34.2198, lng: 108.95943 },
  bearingDeg: 0,
  realHeightMeters: 64.5,
  footprintRadiusMeters: 30,
  category: 'cultural',
  miniatureScale: 1.75,
  architectNote: '唐代七层方形楼阁砖塔 · 暖砂岩层层收分叠涩出檐与宝顶',
  paletteTint: { stone: [0.76, 0.66, 0.52] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 6, 48, 48, 2, ARCH_MAT.PLINTH);
    const levels = tier === 'far' ? 4 : 7;
    let z = 6;
    for (let i = 0; i < levels; i++) {
      const w0 = 26 - i * 2.2;
      const w1 = w0 - 1.4;
      const h = i === 0 ? 11 : 7.0;
      mb.addOctagonalPrism(z, z + h, w0 * 0.5, w0 * 0.5, 0.8, w1 * 0.5, w1 * 0.5, 0.8, ARCH_MAT.STONE, { capTop: true });
      mb.addBeveledBox(0, 0, z + h - 0.9, z + h + 0.9, w1 + 2.6, w1 + 2.6, 0.6, ARCH_MAT.TERRACOTTA);
      z += h + 0.9;
    }
    mb.addGableRoof(0, 0, z, 8.5, 13, 13, ARCH_MAT.STONE, { hipInset: 6.2 });

    const shadow = buildGroundShadowQuad(50);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 5. 洪崖洞 (75m, miniatureScale 1.55) — stacked cliffside Bayu stilt-house gables */
export const HONGYA_CAVE_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-hongya-cave',
  name: '洪崖洞',
  city: '重庆',
  coord: { lat: 29.56476, lng: 106.57488 },
  bearingDeg: 12,
  realHeightMeters: 75,
  footprintRadiusMeters: 48,
  category: 'cultural',
  miniatureScale: 1.55,
  architectNote: '嘉陵江崖壁吊脚楼群 · 四层错落坡顶重檐与暖灯廊窗',
  paletteTint: { terracotta: [0.68, 0.36, 0.24], glazedGold: [0.84, 0.64, 0.34] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 8, 76, 48, 2, ARCH_MAT.PLINTH);
    // Backing cliff rock wall
    mb.addBeveledBox(0, 12, 8, 56, 72, 24, 3, ARCH_MAT.STONE);
    const floors = tier === 'far' ? 2 : 4;
    for (let i = 0; i < floors; i++) {
      const z0 = 8 + i * 12;
      const depth = 30 - i * 4.5;
      const yShift = -6 + i * 4.0;
      const w = 68 - i * 4;
      mb.addBeveledBox(0, yShift, z0, z0 + 9.5, w, depth, 1.0, ARCH_MAT.TERRACOTTA);
      mb.addBeveledBox(0, yShift - depth * 0.5, z0 + 2.5, z0 + 7.2, w - 4, 2.0, 0.2, ARCH_MAT.SKYLIGHT);
      mb.addGableRoof(0, yShift, z0 + 9.5, 4.5, w + 4, depth + 4, ARCH_MAT.GLAZED_GOLD, { hipInset: 6 });
    }
    const shadow = buildGroundShadowQuad(66);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 6. IFS 爬墙熊猫 (248m) — crisp limestone commercial tower + sculptural climbing rooftop panda */
export const IFS_PANDA_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-ifs-panda',
  name: 'IFS 爬墙熊猫',
  city: '成都',
  coord: { lat: 30.65644, lng: 104.07916 },
  bearingDeg: 0,
  realHeightMeters: 248,
  footprintRadiusMeters: 46,
  category: 'tower',
  architectNote: '春熙路现代阶梯双塔基座 · 屋顶标志性黑白几何爬墙大熊猫雕塑',
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 4, 96, 82, 4, ARCH_MAT.PLINTH);
    mb.addBeveledBox(0, 0, 4, 48, 82, 68, 3, ARCH_MAT.CONCRETE);
    mb.addBeveledBox(0, 0, 14, 38, 83, 56, 3, ARCH_MAT.GLASS);
    // Offset tall office tower block behind podium
    mb.addBeveledBox(-16, 10, 48, 248, 42, 38, 2.8, ARCH_MAT.GLASS, { aoBottom: 0.82, aoTop: 0.99 });
    mb.addBeveledBox(24, -8, 48, 178, 32, 32, 2.5, ARCH_MAT.STONE, { aoBottom: 0.8, aoTop: 0.96 });

    // Iconic giant climbing panda sculpture gripping the south-east podium parapet!
    const seg = tier === 'far' ? 8 : 12;
    mb.addSphere(12, -31, 52, 10.5, seg - 2, seg, ARCH_MAT.CONCRETE); // white torso
    mb.addSphere(12, -28, 63, 7.6, seg - 2, seg, ARCH_MAT.CONCRETE); // white head
    mb.addSphere(6.5, -28, 69, 2.6, 5, 8, ARCH_MAT.LOUVER); // left ear
    mb.addSphere(17.5, -28, 69, 2.6, 5, 8, ARCH_MAT.LOUVER); // right ear
    mb.addSphere(3.0, -32, 47, 3.8, 5, 8, ARCH_MAT.LOUVER); // leg left
    mb.addSphere(21.0, -32, 47, 3.8, 5, 8, ARCH_MAT.LOUVER); // leg right

    const shadow = buildGroundShadowQuad(78);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 7. 青岛五月的风 (30m, miniatureScale 2.5) — iconic crimson ascending spiral sculpture */
export const MAY_FOURTH_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-may-fourth',
  name: '五月的风',
  city: '青岛',
  coord: { lat: 36.06442, lng: 120.37544 },
  bearingDeg: 0,
  realHeightMeters: 30,
  footprintRadiusMeters: 24,
  category: 'tower',
  miniatureScale: 2.5,
  architectNote: '滨海花岗岩广场 · 螺旋升腾的雕塑感赤红钢构旋风',
  paletteTint: { terracotta: [0.78, 0.24, 0.22] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addCylinderFrustum(0, 0, -2, 3, 28, 28, 26, 26, 16, ARCH_MAT.PLINTH, { capTop: true });
    mb.addCylinderFrustum(0, 0, 3, 6, 18, 18, 15, 15, 16, ARCH_MAT.CONCRETE, { capTop: true });

    // Ascending conical 3D crimson spiral vortex
    const steps = tier === 'near' ? 28 : tier === 'mid' ? 18 : 12;
    const pts: Vec3[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const angle = t * Math.PI * 5.2;
      const rad = 11.5 * (1 - Math.pow(t, 0.85) * 0.88);
      pts.push([Math.cos(angle) * rad, Math.sin(angle) * rad, 6 + t * 28]);
    }
    mb.addSweptTube(pts, 2.3, 1.5, ARCH_MAT.TERRACOTTA, { ao: 0.9, sides: 6 });

    const shadow = buildGroundShadowQuad(42);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 8. 澳门大三巴牌坊 (25.5m, miniatureScale 2.4) — free-standing 5-tier Baroque granite facade & grand stairs */
export const ST_PAULS_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-st-pauls',
  name: '大三巴牌坊',
  city: '澳门',
  coord: { lat: 22.19746, lng: 113.54086 },
  bearingDeg: 0,
  realHeightMeters: 25.5,
  footprintRadiusMeters: 26,
  category: 'cultural',
  miniatureScale: 2.4,
  architectNote: '世遗花岗岩巴洛克五层立面 · 三角山花十字架与大台阶',
  paletteTint: { stone: [0.76, 0.72, 0.64] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 2.5, 42, 48, 2, ARCH_MAT.PLINTH);
    // Broad grand stone staircase in front
    for (let s = 0; s < (tier === 'far' ? 2 : 4); s++) {
      mb.addBeveledBox(0, -14 + s * 3.5, 2.5 + s * 1.4, 3.9 + s * 1.4, 30, 8, 0.6, ARCH_MAT.CONCRETE);
    }
    const zBase = 8.0;
    // Free-standing carved Baroque granite stone facade wall (thin deep Z-slab!)
    mb.addBeveledBox(0, 6, zBase, zBase + 10, 26, 4.2, 0.6, ARCH_MAT.STONE);
    mb.addBeveledBox(0, 6, zBase + 10, zBase + 18, 24, 3.8, 0.6, ARCH_MAT.STONE);
    mb.addBeveledBox(0, 6, zBase + 18, zBase + 25, 16, 3.4, 0.5, ARCH_MAT.STONE);
    // Triangular pediment & cross pinnacle
    mb.addGableRoof(0, 6, zBase + 25, 7.0, 17, 3.8, ARCH_MAT.STONE, { hipInset: 8.2 });
    mb.addBeveledBox(0, 6, zBase + 32, zBase + 36, 0.9, 0.9, 0.1, ARCH_MAT.STEEL);
    mb.addBeveledBox(0, 6, zBase + 34, zBase + 34.8, 3.2, 0.9, 0.1, ARCH_MAT.STEEL);

    if (tier !== 'far') {
      // Recessed dark window niches simulating iconic stone openings
      for (const nx of [-7, 0, 7]) {
        mb.addBeveledBox(nx, 3.6, zBase + 2, zBase + 7.5, 3.6, 0.6, 0.2, ARCH_MAT.LOUVER);
        mb.addBeveledBox(nx, 3.8, zBase + 11.5, zBase + 16, 3.0, 0.6, 0.2, ARCH_MAT.LOUVER);
      }
    }

    const shadow = buildGroundShadowQuad(48);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 9. 南京夫子庙秦淮河 (26m, miniatureScale 2.2) — ceremonial pailou gateway & upturned Dacheng hall */
export const CONFUCIUS_TEMPLE_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-confucius',
  name: '夫子庙秦淮河',
  city: '南京',
  coord: { lat: 32.02251, lng: 118.78378 },
  bearingDeg: 0,
  realHeightMeters: 26,
  footprintRadiusMeters: 38,
  category: 'cultural',
  miniatureScale: 2.2,
  architectNote: '秦淮河畔三间牌楼 · 黛瓦黄墙大成殿重檐歇山顶',
  paletteTint: { terracotta: [0.76, 0.64, 0.34], glazedGold: [0.36, 0.40, 0.44] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 3.5, 68, 56, 3, ARCH_MAT.PLINTH);
    // Main Dacheng Hall
    mb.addBeveledBox(0, 8, 3.5, 16, 46, 26, 1.0, ARCH_MAT.TERRACOTTA);
    mb.addGableRoof(0, 8, 15.5, 7.5, 52, 32, ARCH_MAT.GLAZED_GOLD, { hipInset: 9 });
    // Ceremonial front Pailou archway
    if (tier !== 'far') {
      for (const px of [-14, -5, 5, 14]) {
        mb.addBeveledBox(px, -17, 3.5, 14, 2.2, 2.2, 0.3, ARCH_MAT.TERRACOTTA);
      }
      mb.addBeveledBox(0, -17, 13, 15.5, 34, 4.0, 0.5, ARCH_MAT.CONCRETE);
      mb.addGableRoof(0, -17, 15.5, 3.6, 36, 6.2, ARCH_MAT.GLAZED_GOLD, { hipInset: 4 });
    }
    const shadow = buildGroundShadowQuad(62);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 10. 鼓浪屿日光岩 (92m, miniatureScale 1.45) — sculpted coastal granite peak & red viewing pavilion */
export const GULANGYU_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-gulangyu',
  name: '鼓浪屿日光岩',
  city: '厦门',
  coord: { lat: 24.44461, lng: 118.06225 },
  bearingDeg: 0,
  realHeightMeters: 92,
  footprintRadiusMeters: 36,
  category: 'cultural',
  miniatureScale: 1.45,
  architectNote: '层叠海岛花岗岩巨石 · 崖顶闽南红砖观景亭台',
  paletteTint: { terracotta: [0.74, 0.36, 0.30], stone: [0.68, 0.65, 0.60] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addCylinderFrustum(0, 0, -2, 22, 42, 34, 30, 26, tier === 'far' ? 8 : 12, ARCH_MAT.STONE, { capTop: true });
    mb.addCylinderFrustum(-4, 2, 22, 44, 26, 22, 16, 14, tier === 'far' ? 8 : 12, ARCH_MAT.STONE, { capTop: true });
    mb.addCylinderFrustum(2, -1, 44, 58, 15, 13, 9, 8, 8, ARCH_MAT.STONE, { capTop: true });
    // Iconic hilltop red Minnan pavilion
    mb.addBeveledBox(2, -1, 58, 68, 12, 12, 1.5, ARCH_MAT.CONCRETE);
    mb.addPagodaRoofTier(2, -1, 67, 5.5, 4, 11.5, 2.0, ARCH_MAT.TERRACOTTA, { rotZ: Math.PI / 4, upturn: 1.2 });
    const shadow = buildGroundShadowQuad(60);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 11. 福州三坊七巷 (18m, miniatureScale 2.4) — white plaster courtyard with stepped saddle walls */
export const SANFANG_QIXIANG_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-sanfang',
  name: '三坊七巷',
  city: '福州',
  coord: { lat: 26.08122, lng: 119.29281 },
  bearingDeg: 0,
  realHeightMeters: 18,
  footprintRadiusMeters: 34,
  category: 'cultural',
  miniatureScale: 2.4,
  architectNote: '明清白墙黛瓦四合院 · 福州经典弧形马鞍墙立面',
  paletteTint: { steel: [0.30, 0.34, 0.38] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 2.5, 56, 52, 2, ARCH_MAT.PLINTH);
    // White courtyard halls framing inner atrium
    mb.addBeveledBox(0, 12, 2.5, 13, 42, 16, 0.8, ARCH_MAT.CONCRETE);
    mb.addGableRoof(0, 12, 12.5, 5.0, 44, 18, ARCH_MAT.STEEL, { hipInset: 2 });
    mb.addBeveledBox(0, -14, 2.5, 10.5, 42, 14, 0.8, ARCH_MAT.CONCRETE);
    mb.addGableRoof(0, -14, 10.0, 4.0, 44, 16, ARCH_MAT.STEEL, { hipInset: 2 });
    // Iconic stepped saddle gable walls on east & west flanks
    if (tier !== 'far') {
      for (const sx of [-22, 22]) {
        mb.addBeveledBox(sx, 0, 2.5, 16, 2.6, 46, 0.4, ARCH_MAT.CONCRETE);
        mb.addBeveledBox(sx, 12, 15.5, 19.5, 3.0, 16, 0.5, ARCH_MAT.STEEL);
        mb.addBeveledBox(sx, -14, 15.5, 18.5, 3.0, 14, 0.5, ARCH_MAT.STEEL);
      }
    }
    const shadow = buildGroundShadowQuad(52);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 12. 山西大学 (42m, miniatureScale 2.0) — red-brick Chinese-Western clock hall */
export const UNI_SXU_ASSET: ArchitecturalAsset = {
  landmarkId: 'uni-sxu',
  name: '山西大学',
  city: '太原',
  coord: { lat: 37.80013, lng: 112.58167 },
  bearingDeg: 0,
  realHeightMeters: 42,
  footprintRadiusMeters: 36,
  category: 'university',
  miniatureScale: 2.0,
  architectNote: '坞城百年学府 · 红砖中西合璧教学楼与中央方形钟塔',
  paletteTint: { terracotta: [0.68, 0.28, 0.26], cobaltTile: [0.24, 0.44, 0.42] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 3, 66, 44, 2, ARCH_MAT.PLINTH);
    mb.addBeveledBox(0, 0, 3, 20, 56, 30, 1.2, ARCH_MAT.TERRACOTTA);
    if (tier !== 'far') {
      mb.addBeveledBox(0, -15.2, 7, 15, 48, 0.8, 0.2, ARCH_MAT.SKYLIGHT);
    }
    mb.addGableRoof(0, 0, 20, 6.0, 60, 34, ARCH_MAT.COBALT_TILE, { hipInset: 8 });
    // Central clock tower
    mb.addBeveledBox(0, 0, 20, 38, 16, 16, 1.0, ARCH_MAT.TERRACOTTA);
    mb.addBeveledBox(0, 0, 29, 34, 16.8, 6.4, 0.4, ARCH_MAT.SKYLIGHT);
    mb.addGableRoof(0, 0, 38, 8.5, 19, 19, ARCH_MAT.COBALT_TILE, { hipInset: 9.0 });
    const shadow = buildGroundShadowQuad(58);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 13. 福建医科大学 (44m, miniatureScale 2.0) — classical white academic hall & portico dome */
export const UNI_FJMU_ASSET: ArchitecturalAsset = {
  landmarkId: 'uni-fjmu',
  name: '福建医科大学',
  city: '福州',
  coord: { lat: 26.07357, lng: 119.18228 },
  bearingDeg: 0,
  realHeightMeters: 44,
  footprintRadiusMeters: 36,
  category: 'university',
  miniatureScale: 2.0,
  architectNote: '旗山医学殿堂 · 纯白列柱门廊与浅天蓝医学穹顶主楼',
  paletteTint: { cobaltTile: [0.30, 0.52, 0.72] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 3, 66, 44, 2, ARCH_MAT.PLINTH);
    mb.addBeveledBox(0, 0, 3, 24, 56, 32, 1.5, ARCH_MAT.CONCRETE);
    mb.addBeveledBox(0, 0, 8, 19, 56.8, 22, 1.5, ARCH_MAT.GLASS);
    mb.addCylinderFrustum(0, 0, 24, 34, 14, 14, 12, 12, tier === 'far' ? 10 : 16, ARCH_MAT.CONCRETE, { capTop: true });
    mb.addSphere(0, 0, 34, 12, tier === 'far' ? 6 : 8, tier === 'far' ? 10 : 16, ARCH_MAT.COBALT_TILE, { aoBase: 0.88 });
    mb.addCylinderFrustum(0, 0, 44, 50, 1.4, 1.4, 0.5, 0.5, 8, ARCH_MAT.STEEL, { capTop: true });
    const shadow = buildGroundShadowQuad(58);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 14. 集美大学 (46m, miniatureScale 2.0) — iconic Jiageng architecture (stone arcade + swallowtail roof) */
export const UNI_JMU_ASSET: ArchitecturalAsset = {
  landmarkId: 'uni-jmu',
  name: '集美大学',
  city: '厦门',
  coord: { lat: 24.58221, lng: 118.08955 },
  bearingDeg: 0,
  realHeightMeters: 46,
  footprintRadiusMeters: 38,
  category: 'university',
  miniatureScale: 2.0,
  architectNote: '嘉庚建筑典范 · 西式花岗岩柱廊底基与闽南红瓦飞翘燕尾脊大屋顶',
  paletteTint: { terracotta: [0.76, 0.34, 0.28], stone: [0.78, 0.75, 0.70] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 3, 70, 46, 2, ARCH_MAT.PLINTH);
    mb.addBeveledBox(0, 0, 3, 22, 60, 32, 1.5, ARCH_MAT.STONE);
    if (tier !== 'far') {
      mb.addBeveledBox(0, -16.2, 6, 17, 50, 0.8, 0.2, ARCH_MAT.GLASS);
    }
    mb.addBeveledBox(0, 0, 22, 31, 44, 24, 1.2, ARCH_MAT.CONCRETE);
    // Iconic Minnan red terracotta upturned Jiageng roof
    mb.addPagodaRoofTier(0, 0, 30.5, 9.5, 4, 34, 8, ARCH_MAT.TERRACOTTA, {
      aspectY: 0.65,
      rotZ: Math.PI / 4,
      upturn: 2.6,
    });
    const shadow = buildGroundShadowQuad(60);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

export const CHINA_REGIONAL_ASSETS: ArchitecturalAsset[] = [
  BOC_TOWER_ASSET,
  LEIFENG_PAGODA_ASSET,
  YELLOW_CRANE_ASSET,
  GIANT_GOOSE_ASSET,
  HONGYA_CAVE_ASSET,
  IFS_PANDA_ASSET,
  MAY_FOURTH_ASSET,
  ST_PAULS_ASSET,
  CONFUCIUS_TEMPLE_ASSET,
  GULANGYU_ASSET,
  SANFANG_QIXIANG_ASSET,
  UNI_SXU_ASSET,
  UNI_FJMU_ASSET,
  UNI_JMU_ASSET,
];
