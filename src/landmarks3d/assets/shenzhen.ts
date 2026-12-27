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

/** 1. 华润大厦春笋 (392.5m) — graceful ogive bamboo-shoot silhouette + external steel diagrid */
export const SPRING_BAMBOO_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-spring-bamboo',
  name: '华润大厦春笋',
  city: '深圳',
  coord: { lat: 22.51779, lng: 113.94161 },
  bearingDeg: 0,
  realHeightMeters: 392.5,
  footprintRadiusMeters: 42,
  category: 'supertall',
  architectNote: '破土而出的圆锥拱形竹笋体量 · 外部密格斜交钢网与收尖顶冠',
  paletteTint: { glass: [0.46, 0.58, 0.68], steel: [0.80, 0.82, 0.82] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    const seg = tier === 'near' ? 20 : tier === 'mid' ? 14 : 10;
    const rings = tier === 'near' ? 10 : tier === 'mid' ? 6 : 4;

    const rAt = (t: number) => {
      // Iconic KPF ogive spring-bamboo curve: swells slightly then tapers cleanly to tip
      const swell = Math.sin(Math.pow(t, 0.55) * Math.PI * 0.5);
      return 30.5 * (1 - Math.pow(t, 1.48) * 0.86) + swell * 2.5 * (1 - t);
    };

    mb.addCylinderFrustum(0, 0, -2, 4, 54, 54, 51, 51, seg, ARCH_MAT.PLINTH, { capTop: true });
    mb.addCylinderFrustum(0, 0, 4, 16, 42, 42, 36, 36, seg, ARCH_MAT.CONCRETE, { capTop: true });

    // Smooth stacked glazed core matching the bamboo curve
    for (let i = 0; i < rings; i++) {
      const t0 = i / rings;
      const t1 = (i + 1) / rings;
      const z0 = 16 + (370 - 16) * t0;
      const z1 = 16 + (370 - 16) * t1;
      mb.addCylinderFrustum(0, 0, z0, z1, rAt(t0), rAt(t0), rAt(t1), rAt(t1), seg, ARCH_MAT.GLASS, {
        aoBottom: 0.82 + t0 * 0.14,
        aoTop: 0.96,
        capTop: i === rings - 1,
      });
    }

    // Authentic external silver-steel diagrid exoskeleton wrapping the shoot
    if (tier !== 'far') {
      mb.addDiagridShell(
        16,
        372,
        (t) => rAt(t) + 0.75,
        (t) => rAt(t) + 0.75,
        () => 0,
        tier === 'near' ? 10 : 6,
        tier === 'near' ? 14 : 10,
        tier === 'near' ? 0.85 : 0.95,
        ARCH_MAT.STEEL,
        { addRings: true, ringStride: 2, aoBottom: 0.85, aoTop: 1.0 },
      );
    }

    // Tapered sculptural needle tip reaching 392.5m
    mb.addCylinderFrustum(0, 0, 368, 392.5, rAt(1) + 0.6, rAt(1) + 0.6, 0.7, 0.7, 10, ARCH_MAT.STEEL, {
      capTop: true,
      aoTop: 1.0,
    });

    const shadow = buildGroundShadowQuad(78);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 2. 京基100 (441.8m) — sculpted fountain-vault curved profile & glass greenhouse crown */
export const KK100_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-kk100',
  name: '京基100',
  city: '深圳',
  coord: { lat: 22.54583, lng: 114.10156 },
  bearingDeg: 10,
  realHeightMeters: 441.8,
  footprintRadiusMeters: 40,
  category: 'supertall',
  architectNote: '双弧喷泉状流线塔身 · 顶部穹拱玻璃温室天窗与竖向银铝肋骨',
  paletteTint: { glass: [0.46, 0.59, 0.70] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 4, 88, 72, 5, ARCH_MAT.PLINTH);
    mb.addBeveledBox(0, 0, 4, 28, 72, 56, 4, ARCH_MAT.CONCRETE);

    const steps = tier === 'near' ? 10 : tier === 'mid' ? 6 : 4;
    const totalH = 441.8;
    const hwXAt = (t: number) => 24 + Math.sin(t * Math.PI * 0.7) * 2.5 - Math.pow(t, 2.2) * 14.5;
    const hwYAt = (t: number) => 20 - Math.pow(t, 1.8) * 6.5;

    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const z0 = 28 + (totalH - 36) * t0;
      const z1 = 28 + (totalH - 36) * t1;
      const mat = i >= steps - 1 ? ARCH_MAT.SKYLIGHT : ARCH_MAT.GLASS;
      mb.addOctagonalPrism(
        z0,
        z1,
        hwXAt(t0),
        hwYAt(t0),
        6.5 * (1 - t0 * 0.35),
        hwXAt(t1),
        hwYAt(t1),
        6.5 * (1 - t1 * 0.35),
        mat,
        { aoBottom: 0.82 + t0 * 0.14, aoTop: 0.98, capTop: i === steps - 1 },
      );
    }

    // Sweeping vertical arched structural ribs rising over the vault roof
    if (tier !== 'far') {
      for (const frac of [-0.55, 0, 0.55]) {
        const pts: Vec3[] = [];
        for (let k = 0; k <= 10; k++) {
          const u = k / 10;
          const ang = u * Math.PI;
          pts.push([
            Math.cos(ang) * (hwXAt(0.95) * 0.95),
            frac * hwYAt(0.95) * 1.4,
            totalH - 34 + Math.sin(ang) * 34,
          ]);
        }
        mb.addSweptTube(pts, 1.4, 1.4, ARCH_MAT.STEEL, { ao: 0.94 });
      }
    }

    const shadow = buildGroundShadowQuad(80);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 3. 地王大厦 (384m) — iconic twin chamfered wings flanking core + twin slender spires */
export const SHUN_HING_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-shun-hing',
  name: '地王大厦',
  city: '深圳',
  coord: { lat: 22.54528, lng: 114.10583 },
  bearingDeg: -5,
  realHeightMeters: 384,
  footprintRadiusMeters: 38,
  category: 'supertall',
  architectNote: '经典「深圳速度」双翼错层体量 · 对称双钢桅塔尖与退台裙楼',
  paletteTint: { glass: [0.38, 0.56, 0.64], steel: [0.82, 0.83, 0.84] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 4, 88, 66, 4.5, ARCH_MAT.PLINTH);
    mb.addBeveledBox(0, 0, 4, 28, 70, 50, 3.5, ARCH_MAT.CONCRETE);

    // Central high core spine
    mb.addBeveledBox(0, 0, 28, 325, 24, 34, 3.0, ARCH_MAT.GLASS, { aoBottom: 0.82, aoTop: 0.98 });
    // Twin projecting chamfered glass wings (east & west)
    for (const sign of [-1, 1]) {
      mb.addBeveledBox(sign * 19, 0, 28, 294, 20, 24, 3.8, ARCH_MAT.GLASS, { aoBottom: 0.8, aoTop: 0.96 });
      // Wing crown step
      mb.addBeveledBox(sign * 16, 0, 294, 314, 16, 20, 3.0, ARCH_MAT.STEEL);
      // Twin iconic slender spires reaching 384m
      mb.addCylinderFrustum(sign * 15, 0, 314, 384, 1.8, 1.8, 0.45, 0.45, 8, ARCH_MAT.STEEL, { capTop: true, aoTop: 1.0 });
    }
    if (tier !== 'far') {
      // Horizontal steel belt trusses
      for (const bz of [120, 210, 290]) {
        mb.addBeveledBox(0, 0, bz, bz + 5, 59, 35, 3.2, ARCH_MAT.LOUVER);
      }
    }

    const shadow = buildGroundShadowQuad(74);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 4. 深圳市民中心 (84.7m, miniatureScale 1.2) — sweeping 486m bird-wing golden ochre roof */
export const SZ_CIVIC_CENTER_ASSET: ArchitecturalAsset = {
  landmarkId: 'lm-sz-civic',
  name: '深圳市民中心',
  city: '深圳',
  coord: { lat: 22.54613, lng: 114.05449 },
  bearingDeg: 0,
  realHeightMeters: 84.7,
  footprintRadiusMeters: 165,
  category: 'civic',
  miniatureScale: 1.12,
  architectNote: '486m 跨度「大鹏展翅」金色流线巨顶 · 东西红蓝双文化塔楼与中央圆形穹厅',
  paletteTint: { glazedGold: [0.80, 0.62, 0.30], terracotta: [0.68, 0.34, 0.30] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 3.5, 290, 128, 6, ARCH_MAT.PLINTH);

    // West terracotta cultural wing & East cobalt-blue museum wing
    mb.addBeveledBox(-68, 0, 3.5, 38, 66, 62, 4, ARCH_MAT.TERRACOTTA, { aoBottom: 0.78, aoTop: 0.96 });
    mb.addBeveledBox(68, 0, 3.5, 38, 66, 62, 4, ARCH_MAT.COBALT_TILE, { aoBottom: 0.78, aoTop: 0.96 });
    // Central cylindrical drum hall
    mb.addCylinderFrustum(0, 0, 3.5, 42, 26, 26, 24, 24, tier === 'near' ? 16 : 10, ARCH_MAT.GLASS, { capTop: true });

    // Iconic sweeping golden-ochre wing roof floating across entire width (-150..+150m scaled)
    const segs = tier === 'near' ? 16 : tier === 'mid' ? 10 : 6;
    const halfSpan = 152;
    for (let i = 0; i < segs; i++) {
      const u0 = (i / segs) * 2 - 1;
      const u1 = ((i + 1) / segs) * 2 - 1;
      const x0 = u0 * halfSpan;
      const x1 = u1 * halfSpan;
      // Graceful soaring eagle-wing dip in center and rising sweeping tips
      const zCurve = (u: number) => 46 + Math.pow(Math.abs(u), 1.65) * 32 - Math.cos(u * Math.PI * 0.5) * 4;
      const halfY = (u: number) => 48 - Math.pow(Math.abs(u), 1.4) * 18;
      const z0 = zCurve(u0);
      const z1 = zCurve(u1);
      const y0 = halfY(u0);
      const y1 = halfY(u1);
      const bot: Vec3[] = [
        [x0, -y0, z0 - 3.6],
        [x1, -y1, z1 - 3.6],
        [x1, y1, z1 - 3.6],
        [x0, y0, z0 - 3.6],
      ];
      const top: Vec3[] = [
        [x0, -y0, z0 + 1.8],
        [x1, -y1, z1 + 1.8],
        [x1, y1, z1 + 1.8],
        [x0, y0, z0 + 1.8],
      ];
      mb.addLoftedRing(bot, top, ARCH_MAT.GLAZED_GOLD, {
        aoBottom: 0.86,
        aoTop: 1.0,
        capBottom: true,
        capTop: true,
      });
    }

    // Crisp structural roof columns supporting the cantilevered tips
    if (tier !== 'far') {
      for (const sx of [-112, -32, 32, 112]) {
        mb.addCylinderFrustum(sx, -22, 3.5, 52, 2.2, 2.2, 1.8, 1.8, 8, ARCH_MAT.STEEL);
        mb.addCylinderFrustum(sx, 22, 3.5, 52, 2.2, 2.2, 1.8, 1.8, 8, ARCH_MAT.STEEL);
      }
    }

    const shadow = buildGroundShadowQuad(140);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

/** 5. 南方科技大学 (62m, miniatureScale 1.6) — Tanglang modern white courtyard & iconic observation spire */
export const UNI_SUSTECH_ASSET: ArchitecturalAsset = {
  landmarkId: 'uni-sustech',
  name: '南方科技大学',
  city: '深圳',
  coord: { lat: 22.6036, lng: 113.99685 },
  bearingDeg: 0,
  realHeightMeters: 62,
  footprintRadiusMeters: 44,
  category: 'university',
  miniatureScale: 1.6,
  architectNote: '塘朗山现代书院 · 象牙白阶梯图书馆与标志性暖橙观察塔尖',
  paletteTint: { terracotta: [0.76, 0.44, 0.25] },
  buildLod(tier: ArchLodTier): ArchitecturalLodBundle {
    const mb = new ArchitecturalMeshBuilder();
    mb.addBeveledBox(0, 0, -2, 3.5, 76, 60, 4, ARCH_MAT.PLINTH);
    // Modernist stepped white library blocks
    mb.addBeveledBox(-10, -4, 3.5, 22, 42, 34, 2, ARCH_MAT.CONCRETE, { aoBottom: 0.78, aoTop: 0.96 });
    mb.addBeveledBox(-4, -2, 22, 32, 34, 24, 2, ARCH_MAT.GLASS);
    // Iconic SUSTech warm terracotta-orange academic tower
    mb.addBeveledBox(20, 6, 3.5, 48, 18, 18, 2.2, ARCH_MAT.TERRACOTTA, { aoBottom: 0.82, aoTop: 0.98 });
    mb.addBeveledBox(20, 6, 48, 56, 12, 12, 1.5, ARCH_MAT.CONCRETE);
    if (tier !== 'far') {
      mb.addGableRoof(20, 6, 56, 7, 13.5, 13.5, ARCH_MAT.TERRACOTTA, { hipInset: 6.2 });
    }
    const shadow = buildGroundShadowQuad(66);
    return { solid: mb.build(), shadowVertices: shadow.vertices, shadowIndices: shadow.indices };
  },
};

export const SHENZHEN_BATCH_ASSETS: ArchitecturalAsset[] = [
  SPRING_BAMBOO_ASSET,
  KK100_ASSET,
  SHUN_HING_ASSET,
  SZ_CIVIC_CENTER_ASSET,
  UNI_SUSTECH_ASSET,
];
