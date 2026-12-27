import {
  ARCH_MAT,
  type ArchitecturalAsset,
  type ArchitecturalLodBundle,
  type ArchLodTier,
} from '../types';
import {
  ArchitecturalMeshBuilder,
  buildGroundShadowQuad,
} from '../meshBuilder';

/** 1. 广州塔 (600m) — elliptical twisting hyperboloid + external crisscrossing steel diagrid + spire */
export const CANTON_TOWER_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-canton-tower',
  name: '广州塔',
  city: '广州',
  coord: { lat: 23.10901, lng: 113.31915 },
  bearingDeg: 14,
  realHeightMeters: 600,
  footprintRadiusMeters: 52,
  category: 'tower',
  architectNote: '双椭圆 45° 扭转收腰双曲面 · 交织外部斜交钢网与 150m 纤细钢桅',
  paletteTint: { glass: [0.46, 0.56, 0.68], steel: [0.78, 0.80, 0.84], rosePearl: [0.76, 0.64, 0.74] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    const bodyTop = 454;
    const totalH = 600;
    const seg = tier === 'near' ? 20 : tier === 'mid' ? 14 : 10;
    const rings = tier === 'near' ? 12 : tier === 'mid' ? 8 : 5;

    // Hyperboloid semi-axes narrowing dramatically at 66% height (~300m waist!)
    const waistProfile = (t: number) => {
      const d = (t - 0.65) * 2.2;
      return 0.36 + 0.64 * Math.sqrt(0.08 + d * d) / Math.sqrt(0.08 + 1.43 * 1.43);
    };
    const rxAt = (t: number) => 38.0 * waistProfile(t);
    const ryAt = (t: number) => 27.5 * waistProfile(t);
    const twistAt = (t: number) => (t * 45 * Math.PI) / 180;

    // Podium circular riverside terrace
    mb.addCylinderFrustum(0, 0, -2, 5, 58, 46, 54, 42, seg, ARCH_MAT.PLINTH, { capTop: true });
    mb.addCylinderFrustum(0, 0, 5, 16, 42, 32, 39, 29, seg, ARCH_MAT.CONCRETE, { capTop: true });

    // Slim glazed core elevator shaft rising smoothly inside the open lattice
    mb.addCylinderFrustum(0, 0, 16, bodyTop - 6, 12.5, 10.5, 8.5, 7.5, Math.max(8, seg - 4), ARCH_MAT.GLASS, {
      aoBottom: 0.8,
      aoTop: 0.96,
      capTop: true,
    });

    // External elliptical twisting diagrid steel hyperboloid shell!
    mb.addDiagridShell(
      14,
      bodyTop,
      rxAt,
      ryAt,
      twistAt,
      rings,
      tier === 'near' ? 16 : tier === 'mid' ? 12 : 8,
      tier === 'near' ? 0.95 : 1.15,
      ARCH_MAT.STEEL,
      { addRings: true, ringStride: 2, aoBottom: 0.84, aoTop: 1.0 },
    );

    // Sloped crowning observation deck platform at 454m
    mb.addCylinderFrustum(0, 0, bodyTop - 10, bodyTop + 4, rxAt(1) + 1.5, ryAt(1) + 1.5, rxAt(1), ryAt(1), seg, ARCH_MAT.ROSE_PEARL, {
      rotZ0: twistAt(1),
      rotZ1: twistAt(1),
      capBottom: true,
      capTop: true,
      topMatId: ARCH_MAT.SKYLIGHT,
    });

    // Stepped slender lattice antenna mast rising 454..600m
    mb.addCylinderFrustum(0, 0, bodyTop + 4, 535, 3.8, 3.8, 2.0, 2.0, 8, ARCH_MAT.STEEL, { capTop: true });
    mb.addCylinderFrustum(0, 0, 535, totalH, 1.9, 1.9, 0.45, 0.45, 8, ARCH_MAT.STEEL, { capTop: true, aoTop: 1.0 });

    const shadow = buildGroundShadowQuad(94);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 2. 广州周大福金融中心 (东塔, 530m) — KPF 4 staggered vertical setbacks & warm terracotta mullions */
export const GZ_CTF_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-gz-ctf',
  name: '广州周大福金融中心',
  city: '广州',
  coord: { lat: 23.12028, lng: 113.32056 },
  bearingDeg: 0,
  realHeightMeters: 530,
  footprintRadiusMeters: 44,
  category: 'supertall',
  architectNote: '四段阶梯退台立面 · 釉面陶土竖向遮阳翼与香槟灰玻璃幕墙',
  paletteTint: { stone: [0.80, 0.72, 0.64], glass: [0.46, 0.56, 0.66] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 4, 92, 82, 5, ARCH_MAT.PLINTH);
    mb.addBeveledBox(0, 0, 4, 34, 72, 66, 4, ARCH_MAT.CONCRETE);

    // 4 staggered setback heights matching KPF East Tower silhouette
    const stages: Array<[number, number, number, number, number]> = [
      [34, 326, 26, 28, 0],
      [326, 412, 22, 24, -4],
      [412, 482, 18, 20, -8],
      [482, 530, 14, 16, -12],
    ];

    for (let i = 0; i < stages.length; i++) {
      const [z0, z1, hwX, hwY, shiftX] = stages[i];
      mb.addBeveledBox(shiftX, 0, z0, z1, hwX * 2, hwY * 2, 2.2, ARCH_MAT.GLASS, {
        aoBottom: 0.8 + i * 0.04,
        aoTop: 0.98,
        topMatId: ARCH_MAT.SKYLIGHT,
      });
      // Vertical terracotta-stone architectural mullion ribs emphasizing elegance
      if (tier !== 'far') {
        for (const fy of [-0.72, -0.24, 0.24, 0.72]) {
          mb.addBeveledBox(shiftX + hwX, fy * hwY, z0, z1, 1.4, 1.6, 0.3, ARCH_MAT.STONE);
          mb.addBeveledBox(shiftX - hwX, fy * hwY, z0, z1, 1.4, 1.6, 0.3, ARCH_MAT.STONE);
        }
      }
      if (i < stages.length - 1) {
        mb.addBeveledBox(shiftX, 0, z1 - 3, z1 + 1.5, hwX * 2 + 1.2, hwY * 2 + 1.2, 2.4, ARCH_MAT.LOUVER);
      }
    }

    const shadow = buildGroundShadowQuad(88);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 3. 广州国际金融中心 (西塔, 438.6m) — convex curved triangular crystal diagrid tower */
export const GZ_IFC_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-gz-ifc',
  name: '广州国际金融中心',
  city: '广州',
  coord: { lat: 23.12035, lng: 113.31808 },
  bearingDeg: 35,
  realHeightMeters: 438.6,
  footprintRadiusMeters: 42,
  category: 'supertall',
  architectNote: '圆角三角双曲通透水晶塔 · 外部银色菱形斜交网格框架',
  paletteTint: { glass: [0.50, 0.64, 0.76] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    const layers = tier === 'near' ? 9 : tier === 'mid' ? 6 : 4;
    const sub = tier === 'near' ? 4 : 2;
    const totalH = 438.6;

    const rAt = (t: number) => {
      // Gentle convex curve bowing slightly outward near 30% then tapering smoothly
      return 27 + Math.sin(t * Math.PI * 0.85) * 6.5 - Math.pow(t, 1.5) * 11.5;
    };

    mb.addCylinderFrustum(0, 0, -2, 4, 58, 58, 55, 55, 16, ARCH_MAT.PLINTH, { capTop: true });
    mb.addCylinderFrustum(0, 0, 4, 24, 42, 42, 36, 36, 16, ARCH_MAT.CONCRETE, { capTop: true });

    for (let i = 0; i < layers; i++) {
      const t0 = i / layers;
      const t1 = (i + 1) / layers;
      const z0 = 24 + (totalH - 24) * t0;
      const z1 = 24 + (totalH - 24) * t1;
      mb.addTwistedPolygonPrism(z0, z1, rAt(t0), rAt(t1), 3, 0, 0, ARCH_MAT.GLASS, {
        bulge: 0.28,
        subPerSide: sub,
        aoBottom: 0.82 + t0 * 0.14,
        aoTop: 0.98,
        capTop: i === layers - 1,
        topMatId: ARCH_MAT.SKYLIGHT,
      });
    }

    if (tier !== 'far') {
      mb.addDiagridShell(
        24,
        totalH - 8,
        (t) => rAt(t) * 1.06,
        (t) => rAt(t) * 1.06,
        () => 0,
        tier === 'near' ? 9 : 6,
        tier === 'near' ? 12 : 9,
        0.78,
        ARCH_MAT.STEEL,
        { addRings: false, aoBottom: 0.86, aoTop: 1.0 },
      );
    }

    const shadow = buildGroundShadowQuad(82);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

export const GUANGZHOU_ASSETS: ArchitecturalAsset[] = [
  CANTON_TOWER_ASSET,
  GZ_CTF_ASSET,
  GZ_IFC_ASSET,
];
