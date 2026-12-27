import type { ArchMatId, ArchitecturalMeshData } from './types';

export type Vec3 = [number, number, number];

function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function rotateZ(p: Vec3, angleRad: number): Vec3 {
  if (angleRad === 0) return p;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];
}

/** Returns 8 CCW vertices for a square-with-chamfered-corners plan at elevation `z`. */
export function makeChamferedOctagonRing(
  halfWx: number,
  halfWy: number,
  chamfer: number,
  z: number,
  cx: number = 0,
  cy: number = 0,
  rotZ: number = 0,
): Vec3[] {
  const c = Math.max(0.01, Math.min(chamfer, Math.min(halfWx, halfWy) * 0.92));
  const raw: Vec3[] = [
    [halfWx - c, -halfWy, z],  // 0: South-East corner start
    [halfWx, -halfWy + c, z],  // 1: East side south start
    [halfWx, halfWy - c, z],   // 2: East side north end
    [halfWx - c, halfWy, z],   // 3: North side east start
    [-halfWx + c, halfWy, z],  // 4: North side west end
    [-halfWx, halfWy - c, z],  // 5: West side north start
    [-halfWx, -halfWy + c, z], // 6: West side south end
    [-halfWx + c, -halfWy, z], // 7: South side west start
  ];
  return raw.map((p) => {
    const rp = rotZ !== 0 ? rotateZ(p, rotZ) : p;
    return [rp[0] + cx, rp[1] + cy, rp[2]];
  });
}

/**
 * Procedural architectural geometry builder in right-handed local meters:
 * +X = East, +Y = North, +Z = Up.
 * Generates flat/beveled outward-facing normals, facade UV coordinates in real meters,
 * and baked per-vertex ambient occlusion.
 */
export class ArchitecturalMeshBuilder {
  private verts: number[] = [];
  private indices: number[] = [];
  private vertCount = 0;

  pushVertex(
    p: Vec3,
    n: Vec3,
    u: number,
    v: number,
    matId: ArchMatId,
    ao: number,
    facadePhase: number = 0,
  ): number {
    this.verts.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, matId, ao, facadePhase);
    return this.vertCount++;
  }

  addQuad(
    p0: Vec3,
    p1: Vec3,
    p2: Vec3,
    p3: Vec3,
    matId: ArchMatId,
    opts?: {
      normal?: Vec3;
      u0?: number;
      v0?: number;
      u1?: number;
      v1?: number;
      ao0?: number;
      ao1?: number;
      ao2?: number;
      ao3?: number;
      facadePhase?: number;
      meterUv?: boolean;
      vBase?: number;
    },
  ): void {
    const n = opts?.normal ?? normalize3(cross3(sub3(p1, p0), sub3(p2, p0)));
    const u0 = opts?.u0 ?? 0;
    const v0 = opts?.v0 ?? (opts?.vBase ?? 0);
    const widthM = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
    const heightM = Math.hypot(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]);
    const u1 = opts?.u1 ?? (opts?.meterUv ? widthM : 1);
    const v1 = opts?.v1 ?? (opts?.meterUv ? (opts?.vBase ?? 0) + heightM : 1);
    const ao0 = opts?.ao0 ?? 1;
    const ao1 = opts?.ao1 ?? ao0;
    const ao2 = opts?.ao2 ?? ao1;
    const ao3 = opts?.ao3 ?? ao0;
    const phase = opts?.facadePhase ?? 0;

    const i0 = this.pushVertex(p0, n, u0, v0, matId, ao0, phase);
    const i1 = this.pushVertex(p1, n, u1, v0, matId, ao1, phase);
    const i2 = this.pushVertex(p2, n, u1, v1, matId, ao2, phase);
    const i3 = this.pushVertex(p3, n, u0, v1, matId, ao3, phase);
    this.indices.push(i0, i1, i2, i0, i2, i3);
  }

  addTri(
    p0: Vec3,
    p1: Vec3,
    p2: Vec3,
    matId: ArchMatId,
    opts?: {
      normal?: Vec3;
      uv0?: [number, number];
      uv1?: [number, number];
      uv2?: [number, number];
      ao0?: number;
      ao1?: number;
      ao2?: number;
      facadePhase?: number;
    },
  ): void {
    const n = opts?.normal ?? normalize3(cross3(sub3(p1, p0), sub3(p2, p0)));
    const ao0 = opts?.ao0 ?? 1;
    const ao1 = opts?.ao1 ?? ao0;
    const ao2 = opts?.ao2 ?? ao0;
    const phase = opts?.facadePhase ?? 0;
    const i0 = this.pushVertex(p0, n, opts?.uv0?.[0] ?? 0, opts?.uv0?.[1] ?? 0, matId, ao0, phase);
    const i1 = this.pushVertex(p1, n, opts?.uv1?.[0] ?? 1, opts?.uv1?.[1] ?? 0, matId, ao1, phase);
    const i2 = this.pushVertex(p2, n, opts?.uv2?.[0] ?? 0.5, opts?.uv2?.[1] ?? 1, matId, ao2, phase);
    this.indices.push(i0, i1, i2);
  }

  /**
   * Lofts between two 8-point chamfered octagon rings with exact per-face normals
   * and optional flat caps. Keeps meter-scaled UVs for crisp facade mullions.
   */
  addOctagonalPrism(
    z0: number,
    z1: number,
    halfWx0: number,
    halfWy0: number,
    cut0: number,
    halfWx1: number,
    halfWy1: number,
    cut1: number,
    matId: ArchMatId,
    opts?: {
      cx?: number;
      cy?: number;
      rotZ?: number;
      aoBottom?: number;
      aoTop?: number;
      capBottom?: boolean;
      capTop?: boolean;
      topMatId?: ArchMatId;
      meterUv?: boolean;
      facadePhaseOffset?: number;
      cornerMatId?: ArchMatId;
    },
  ): void {
    const cx = opts?.cx ?? 0;
    const cy = opts?.cy ?? 0;
    const rotZ = opts?.rotZ ?? 0;
    const r0 = makeChamferedOctagonRing(halfWx0, halfWy0, cut0, z0, cx, cy, rotZ);
    const r1 = makeChamferedOctagonRing(halfWx1, halfWy1, cut1, z1, cx, cy, rotZ);
    const aoB = opts?.aoBottom ?? 0.78;
    const aoT = opts?.aoTop ?? 1.0;
    const phaseBase = opts?.facadePhaseOffset ?? 0;

    for (let i = 0; i < 8; i++) {
      const next = (i + 1) % 8;
      // Odd indices (1,3,5,7) are cardinal facades; even indices (0,2,4,6) are corner chamfers
      const isCorner = i % 2 === 0;
      const faceMat = isCorner && opts?.cornerMatId !== undefined ? opts.cornerMatId : matId;
      this.addQuad(r0[i], r0[next], r1[next], r1[i], faceMat, {
        ao0: aoB,
        ao1: aoB,
        ao2: aoT,
        ao3: aoT,
        meterUv: opts?.meterUv ?? true,
        vBase: z0,
        facadePhase: phaseBase + i * 0.137,
      });
    }

    if (opts?.capTop) {
      const cTop: Vec3 = [cx, cy, z1];
      const topMat = opts.topMatId ?? matId;
      for (let i = 0; i < 8; i++) {
        const next = (i + 1) % 8;
        this.addTri(cTop, r1[i], r1[next], topMat, {
          normal: [0, 0, 1],
          ao0: Math.min(1, aoT * 1.02),
          ao1: aoT,
          ao2: aoT,
          facadePhase: phaseBase,
        });
      }
    }

    if (opts?.capBottom) {
      const cBot: Vec3 = [cx, cy, z0];
      for (let i = 0; i < 8; i++) {
        const next = (i + 1) % 8;
        this.addTri(cBot, r0[next], r0[i], matId, {
          normal: [0, 0, -1],
          ao0: aoB * 0.72,
          ao1: aoB * 0.75,
          ao2: aoB * 0.75,
          facadePhase: phaseBase,
        });
      }
    }
  }

  /**
   * Builds a solid beveled rectangular block (podium wing, terrace, plinth, skylight curb).
   */
  addBeveledBox(
    cx: number,
    cy: number,
    z0: number,
    z1: number,
    wx: number,
    wy: number,
    chamfer: number,
    matId: ArchMatId,
    opts?: {
      aoBottom?: number;
      aoTop?: number;
      rotZ?: number;
      topMatId?: ArchMatId;
      capBottom?: boolean;
      meterUv?: boolean;
      facadePhaseOffset?: number;
    },
  ): void {
    this.addOctagonalPrism(
      z0,
      z1,
      wx * 0.5,
      wy * 0.5,
      chamfer,
      wx * 0.5,
      wy * 0.5,
      chamfer,
      matId,
      {
        cx,
        cy,
        rotZ: opts?.rotZ ?? 0,
        aoBottom: opts?.aoBottom ?? 0.76,
        aoTop: opts?.aoTop ?? 0.98,
        capTop: true,
        capBottom: opts?.capBottom ?? false,
        topMatId: opts?.topMatId ?? matId,
        meterUv: opts?.meterUv ?? true,
        facadePhaseOffset: opts?.facadePhaseOffset ?? 0,
      },
    );
  }

  /**
   * Lofts an arbitrary quad/trapezoid/beveled column segment between bottom and top 2D cross-section rings
   * transformed into 3D space (used for Ping An's 8 tapering beveled mega-columns & diagonal braces).
   */
  addLoftedRing(
    bot: Vec3[],
    top: Vec3[],
    matId: ArchMatId,
    opts?: {
      aoBottom?: number;
      aoTop?: number;
      capBottom?: boolean;
      capTop?: boolean;
      facadePhase?: number;
    },
  ): void {
    const n = bot.length;
    if (n < 3 || top.length !== n) return;
    const aoB = opts?.aoBottom ?? 0.86;
    const aoT = opts?.aoTop ?? 1.0;
    const phase = opts?.facadePhase ?? 0;

    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      this.addQuad(bot[i], bot[next], top[next], top[i], matId, {
        ao0: aoB,
        ao1: aoB,
        ao2: aoT,
        ao3: aoT,
        meterUv: true,
        vBase: bot[i][2],
        facadePhase: phase + i * 0.09,
      });
    }

    if (opts?.capTop) {
      let cx = 0, cy = 0, cz = 0;
      for (const p of top) { cx += p[0]; cy += p[1]; cz += p[2]; }
      const center: Vec3 = [cx / n, cy / n, cz / n];
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        this.addTri(center, top[i], top[next], matId, {
          ao0: aoT,
          ao1: aoT,
          ao2: aoT,
          facadePhase: phase,
        });
      }
    }

    if (opts?.capBottom) {
      let cx = 0, cy = 0, cz = 0;
      for (const p of bot) { cx += p[0]; cy += p[1]; cz += p[2]; }
      const center: Vec3 = [cx / n, cy / n, cz / n];
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        this.addTri(center, bot[next], bot[i], matId, {
          ao0: aoB * 0.8,
          ao1: aoB * 0.8,
          ao2: aoB * 0.8,
          facadePhase: phase,
        });
      }
    }
  }

  /**
   * Builds a beveled vertical/sloped architectural pier on a facade facing `angleRad`
   * (angle 0 = +X East, PI/2 = +Y North, PI = -X West, -PI/2 = -Y South).
   */
  addFacadePierSegment(
    z0: number,
    z1: number,
    faceAngleRad: number,
    lateral0: number,
    lateral1: number,
    distOut0: number,
    distOut1: number,
    width0: number,
    width1: number,
    depth0: number,
    depth1: number,
    matId: ArchMatId,
    aoB: number,
    aoT: number,
    bevel: number = 0.7,
    phase: number = 0,
  ): void {
    const makeSection = (z: number, lat: number, dOut: number, w: number, d: number): Vec3[] => {
      const hw = w * 0.5;
      const bv = Math.min(bevel, hw * 0.42, d * 0.45);
      // 6-point chamfered outward-facing pier profile in local (out, lat) coords
      const localPts: Array<[number, number]> = [
        [dOut - 0.8, lat - hw],
        [dOut + d - bv, lat - hw],
        [dOut + d, lat - hw + bv],
        [dOut + d, lat + hw - bv],
        [dOut + d - bv, lat + hw],
        [dOut - 0.8, lat + hw],
      ];
      return localPts.map(([lx, ly]) => rotateZ([lx, ly, z], faceAngleRad));
    };
    const bot = makeSection(z0, lateral0, distOut0, width0, depth0);
    const top = makeSection(z1, lateral1, distOut1, width1, depth1);
    this.addLoftedRing(bot, top, matId, {
      aoBottom: aoB,
      aoTop: aoT,
      capTop: true,
      capBottom: false,
      facadePhase: phase,
    });
  }

  /** Builds a crisp structural strut / diagonal brace between two 3D points. */
  addStrut(
    pA: Vec3,
    pB: Vec3,
    radiusX: number,
    radiusY: number,
    outDirHint: Vec3,
    matId: ArchMatId,
    aoA: number,
    aoB: number,
    phase: number = 0,
  ): void {
    const axis = normalize3(sub3(pB, pA));
    const side = normalize3(cross3(axis, outDirHint));
    const out = normalize3(cross3(side, axis));
    const makeRing = (c: Vec3): Vec3[] => [
      [c[0] - side[0] * radiusX - out[0] * radiusY, c[1] - side[1] * radiusX - out[1] * radiusY, c[2] - side[2] * radiusX - out[2] * radiusY],
      [c[0] + side[0] * radiusX - out[0] * radiusY, c[1] + side[1] * radiusX - out[1] * radiusY, c[2] + side[2] * radiusX - out[2] * radiusY],
      [c[0] + side[0] * radiusX + out[0] * radiusY, c[1] + side[1] * radiusX + out[1] * radiusY, c[2] + side[2] * radiusX + out[2] * radiusY],
      [c[0] - side[0] * radiusX + out[0] * radiusY, c[1] - side[1] * radiusX + out[1] * radiusY, c[2] - side[2] * radiusX + out[2] * radiusY],
    ];
    this.addLoftedRing(makeRing(pA), makeRing(pB), matId, {
      aoBottom: aoA,
      aoTop: aoB,
      capTop: true,
      capBottom: true,
      facadePhase: phase,
    });
  }

  /**
   * 1) Elliptical / circular tapered cylinder frustum with optional twist & caps.
   * Winding is strictly CCW from +Z so face normals point outward.
   */
  addCylinderFrustum(
    cx: number,
    cy: number,
    z0: number,
    z1: number,
    rx0: number,
    ry0: number,
    rx1: number,
    ry1: number,
    segments: number,
    matId: ArchMatId,
    opts?: {
      rotZ0?: number;
      rotZ1?: number;
      aoBottom?: number;
      aoTop?: number;
      capBottom?: boolean;
      capTop?: boolean;
      topMatId?: ArchMatId;
      facadePhase?: number;
      shiftTopX?: number;
      shiftTopY?: number;
    },
  ): void {
    const seg = Math.max(3, segments);
    const r0Angle = opts?.rotZ0 ?? 0;
    const r1Angle = opts?.rotZ1 ?? r0Angle;
    const dx = opts?.shiftTopX ?? 0;
    const dy = opts?.shiftTopY ?? 0;
    const bot: Vec3[] = [];
    const top: Vec3[] = [];
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2;
      const a1 = (i / seg) * Math.PI * 2;
      const p0 = rotateZ([Math.cos(a0) * rx0, Math.sin(a0) * ry0, z0], r0Angle);
      const p1 = rotateZ([Math.cos(a1) * rx1, Math.sin(a1) * ry1, z1], r1Angle);
      bot.push([p0[0] + cx, p0[1] + cy, p0[2]]);
      top.push([p1[0] + cx + dx, p1[1] + cy + dy, p1[2]]);
    }
    const aoB = opts?.aoBottom ?? 0.8;
    const aoT = opts?.aoTop ?? 1.0;
    const phase = opts?.facadePhase ?? 0;

    for (let i = 0; i < seg; i++) {
      const next = (i + 1) % seg;
      this.addQuad(bot[i], bot[next], top[next], top[i], matId, {
        ao0: aoB,
        ao1: aoB,
        ao2: aoT,
        ao3: aoT,
        meterUv: true,
        vBase: z0,
        facadePhase: phase + (i / seg) * 0.5,
      });
    }
    if (opts?.capTop) {
      const cTop: Vec3 = [cx + dx, cy + dy, z1];
      const topMat = opts.topMatId ?? matId;
      for (let i = 0; i < seg; i++) {
        const next = (i + 1) % seg;
        this.addTri(cTop, top[i], top[next], topMat, {
          normal: [0, 0, 1],
          ao0: aoT,
          ao1: aoT,
          ao2: aoT,
          facadePhase: phase,
        });
      }
    }
    if (opts?.capBottom) {
      const cBot: Vec3 = [cx, cy, z0];
      for (let i = 0; i < seg; i++) {
        const next = (i + 1) % seg;
        this.addTri(cBot, bot[next], bot[i], matId, {
          normal: [0, 0, -1],
          ao0: aoB * 0.78,
          ao1: aoB * 0.8,
          ao2: aoB * 0.8,
          facadePhase: phase,
        });
      }
    }
  }

  /**
   * 2) Rounded twisting polygon prism (used for Shanghai Tower 120° spiral & GZ IFC curved triangle).
   */
  addTwistedPolygonPrism(
    z0: number,
    z1: number,
    r0: number,
    r1: number,
    sides: number,
    rot0: number,
    rot1: number,
    matId: ArchMatId,
    opts?: {
      cx?: number;
      cy?: number;
      bulge?: number;
      subPerSide?: number;
      aoBottom?: number;
      aoTop?: number;
      capBottom?: boolean;
      capTop?: boolean;
      topMatId?: ArchMatId;
      facadePhase?: number;
    },
  ): void {
    const cx = opts?.cx ?? 0;
    const cy = opts?.cy ?? 0;
    const bulge = opts?.bulge ?? 0.16;
    const sub = Math.max(1, opts?.subPerSide ?? 4);
    const makeRing = (z: number, radius: number, rot: number): Vec3[] => {
      const pts: Vec3[] = [];
      for (let s = 0; s < sides; s++) {
        const aA = (s / sides) * Math.PI * 2;
        const aB = ((s + 1) / sides) * Math.PI * 2;
        for (let k = 0; k < sub; k++) {
          const t = k / sub;
          const xA = Math.cos(aA) * radius;
          const yA = Math.sin(aA) * radius;
          const xB = Math.cos(aB) * radius;
          const yB = Math.sin(aB) * radius;
          const midA = (aA + aB) * 0.5;
          const arch = Math.sin(t * Math.PI) * bulge * radius;
          const px = xA + (xB - xA) * t + Math.cos(midA) * arch;
          const py = yA + (yB - yA) * t + Math.sin(midA) * arch;
          const rp = rotateZ([px, py, z], rot);
          pts.push([rp[0] + cx, rp[1] + cy, rp[2]]);
        }
      }
      return pts;
    };
    const bot = makeRing(z0, r0, rot0);
    const top = makeRing(z1, r1, rot1);
    this.addLoftedRing(bot, top, matId, {
      aoBottom: opts?.aoBottom ?? 0.84,
      aoTop: opts?.aoTop ?? 1.0,
      capBottom: opts?.capBottom,
      capTop: opts?.capTop,
      facadePhase: opts?.facadePhase ?? 0,
    });
  }

  /**
   * 3) Smooth outward-normal architectural sphere (Oriental Pearl spheres, pagoda finials).
   */
  addSphere(
    cx: number,
    cy: number,
    cz: number,
    radius: number,
    latSegs: number,
    lonSegs: number,
    matId: ArchMatId,
    opts?: {
      aoBase?: number;
      facadePhase?: number;
      bandMatId?: ArchMatId;
      bandLatMin?: number;
      bandLatMax?: number;
    },
  ): void {
    const la = Math.max(4, latSegs);
    const lo = Math.max(6, lonSegs);
    const aoBase = opts?.aoBase ?? 0.86;
    const phase = opts?.facadePhase ?? 0;

    for (let i = 0; i < la; i++) {
      const phi0 = -Math.PI * 0.5 + (i / la) * Math.PI;
      const phi1 = -Math.PI * 0.5 + ((i + 1) / la) * Math.PI;
      const tLat = (i + 0.5) / la;
      const useBand =
        opts?.bandMatId !== undefined &&
        opts.bandLatMin !== undefined &&
        opts.bandLatMax !== undefined &&
        tLat >= opts.bandLatMin &&
        tLat <= opts.bandLatMax;
      const mat = useBand ? opts.bandMatId! : matId;

      for (let j = 0; j < lo; j++) {
        const th0 = (j / lo) * Math.PI * 2;
        const th1 = ((j + 1) / lo) * Math.PI * 2;
        const pt = (phi: number, th: number): Vec3 => [
          cx + Math.cos(phi) * Math.cos(th) * radius,
          cy + Math.cos(phi) * Math.sin(th) * radius,
          cz + Math.sin(phi) * radius,
        ];
        const p0 = pt(phi0, th0);
        const p1 = pt(phi0, th1);
        const p2 = pt(phi1, th1);
        const p3 = pt(phi1, th0);
        const ao0 = aoBase + Math.sin(phi0) * 0.14;
        const ao1 = aoBase + Math.sin(phi1) * 0.14;
        const midPhi = (phi0 + phi1) * 0.5;
        const midTh = (th0 + th1) * 0.5;
        const nOut: Vec3 = [
          Math.cos(midPhi) * Math.cos(midTh),
          Math.cos(midPhi) * Math.sin(midTh),
          Math.sin(midPhi),
        ];
        this.addQuad(p0, p1, p2, p3, mat, {
          normal: nOut,
          ao0: Math.max(0.65, ao0),
          ao1: Math.max(0.65, ao0),
          ao2: Math.max(0.65, ao1),
          ao3: Math.max(0.65, ao1),
          u0: (j / lo) * 2 * Math.PI * radius,
          u1: ((j + 1) / lo) * 2 * Math.PI * radius,
          v0: phi0 * radius,
          v1: phi1 * radius,
          facadePhase: phase,
        });
      }
    }
  }

  /**
   * 4) External diagonal steel lattice shell (Canton Tower hyperboloid, Spring Bamboo, Bird's Nest).
   */
  addDiagridShell(
    z0: number,
    z1: number,
    rxFn: (t: number) => number,
    ryFn: (t: number) => number,
    twistFn: (t: number) => number,
    rings: number,
    cols: number,
    strutRadius: number,
    matId: ArchMatId,
    opts?: {
      addRings?: boolean;
      ringStride?: number;
      zOffsetFn?: (t: number, theta: number) => number;
      aoBottom?: number;
      aoTop?: number;
      phase?: number;
    },
  ): void {
    const aoB = opts?.aoBottom ?? 0.84;
    const aoT = opts?.aoTop ?? 1.0;
    const phase = opts?.phase ?? 0;
    const ringStride = Math.max(1, opts?.ringStride ?? 2);

    const sample = (ri: number, ci: number): Vec3 => {
      const t = ri / rings;
      const zBase = z0 + (z1 - z0) * t;
      const theta = ((ci % cols) / cols) * Math.PI * 2 + twistFn(t);
      const zExtra = opts?.zOffsetFn ? opts.zOffsetFn(t, theta) : 0;
      return [
        Math.cos(theta) * rxFn(t),
        Math.sin(theta) * ryFn(t),
        zBase + zExtra,
      ];
    };

    for (let r = 0; r < rings; r++) {
      const t0 = r / rings;
      const t1 = (r + 1) / rings;
      const ao0 = aoB + (aoT - aoB) * t0;
      const ao1 = aoB + (aoT - aoB) * t1;
      for (let c = 0; c < cols; c++) {
        const p00 = sample(r, c);
        const p10 = sample(r + 1, c + 1);
        const p11 = sample(r + 1, c);
        const outDir: Vec3 = [p00[0], p00[1], 0];
        this.addStrut(p00, p10, strutRadius, strutRadius * 0.85, outDir, matId, ao0, ao1, phase);
        const p01 = sample(r, c + 1);
        this.addStrut(p01, p11, strutRadius, strutRadius * 0.85, outDir, matId, ao0, ao1, phase + 0.17);
      }
      if (opts?.addRings && r % ringStride === 0) {
        for (let c = 0; c < cols; c++) {
          const pA = sample(r, c);
          const pB = sample(r, c + 1);
          const outDir: Vec3 = [pA[0], pA[1], 0];
          this.addStrut(pA, pB, strutRadius * 0.72, strutRadius * 0.65, outDir, matId, ao0, ao0, phase);
        }
      }
    }
  }

  /**
   * 5) Upturned traditional Chinese pagoda / hall roof tier (supports round/octagonal/square plans).
   */
  addPagodaRoofTier(
    cx: number,
    cy: number,
    zBase: number,
    eaveH: number,
    sides: number,
    rOuter: number,
    rInner: number,
    matId: ArchMatId,
    opts?: {
      aspectY?: number;
      rotZ?: number;
      upturn?: number;
      aoBottom?: number;
      aoTop?: number;
      capTop?: boolean;
      phase?: number;
    },
  ): void {
    const ay = opts?.aspectY ?? 1.0;
    const rot = opts?.rotZ ?? 0;
    const upturn = opts?.upturn ?? eaveH * 0.18;
    const midR = rInner + (rOuter - rInner) * 0.56;
    const makeRing = (rad: number, z: number, cornerLift: number): Vec3[] => {
      const pts: Vec3[] = [];
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2 + rot;
        const p = rotateZ([Math.cos(a) * rad, Math.sin(a) * rad * ay, z + cornerLift], 0);
        pts.push([p[0] + cx, p[1] + cy, p[2]]);
      }
      return pts;
    };
    const rOuterRing = makeRing(rOuter, zBase, upturn);
    const rMidRing = makeRing(midR, zBase + eaveH * 0.42, 0);
    const rInnerRing = makeRing(rInner, zBase + eaveH, 0);
    const aoB = opts?.aoBottom ?? 0.80;
    const aoT = opts?.aoTop ?? 0.99;
    this.addLoftedRing(rOuterRing, rMidRing, matId, {
      aoBottom: aoB,
      aoTop: (aoB + aoT) * 0.52,
      capBottom: true,
      facadePhase: opts?.phase ?? 0,
    });
    this.addLoftedRing(rMidRing, rInnerRing, matId, {
      aoBottom: (aoB + aoT) * 0.52,
      aoTop: aoT,
      capTop: opts?.capTop ?? true,
      facadePhase: (opts?.phase ?? 0) + 0.12,
    });
  }

  /**
   * 6) Classic pitched / hipped architectural roof for heritage halls, Bund Clock, universities.
   */
  addGableRoof(
    cx: number,
    cy: number,
    zBase: number,
    ridgeH: number,
    wx: number,
    wy: number,
    matId: ArchMatId,
    opts?: {
      hipInset?: number;
      rotZ?: number;
      aoBottom?: number;
      aoTop?: number;
      phase?: number;
    },
  ): void {
    const hw = wx * 0.5;
    const hd = wy * 0.5;
    const inset = opts?.hipInset ?? wx * 0.22;
    const rot = opts?.rotZ ?? 0;
    const xform = (p: Vec3): Vec3 => {
      const rp = rotateZ(p, rot);
      return [rp[0] + cx, rp[1] + cy, rp[2]];
    };
    const b0 = xform([-hw, -hd, zBase]);
    const b1 = xform([hw, -hd, zBase]);
    const b2 = xform([hw, hd, zBase]);
    const b3 = xform([-hw, hd, zBase]);
    const ridgeHalf = Math.max(0.05, hw - inset);
    const t0 = xform([-ridgeHalf, 0, zBase + ridgeH]);
    const t1 = xform([ridgeHalf, 0, zBase + ridgeH]);
    const aoB = opts?.aoBottom ?? 0.82;
    const aoT = opts?.aoTop ?? 1.0;
    const phase = opts?.phase ?? 0;
    // South & North slopes (CCW viewed from outside)
    this.addQuad(b0, b1, t1, t0, matId, { ao0: aoB, ao1: aoB, ao2: aoT, ao3: aoT, facadePhase: phase });
    this.addQuad(b2, b3, t0, t1, matId, { ao0: aoB, ao1: aoB, ao2: aoT, ao3: aoT, facadePhase: phase + 0.1 });
    // West & East hipped triangles
    this.addTri(b3, b0, t0, matId, { ao0: aoB, ao1: aoB, ao2: aoT, facadePhase: phase + 0.2 });
    this.addTri(b1, b2, t1, matId, { ao0: aoB, ao1: aoB, ao2: aoT, facadePhase: phase + 0.3 });
    // Under-eave soffit cap
    this.addQuad(b0, b3, b2, b1, matId, { ao0: 0.65, ao1: 0.65, ao2: 0.65, ao3: 0.65, facadePhase: phase });
  }

  /**
   * 7) Smooth multi-segment swept rib / spiral / bird-wing arch along 3D polyline.
   */
  addSweptTube(
    points: Vec3[],
    radiusX: number,
    radiusY: number,
    matId: ArchMatId,
    opts?: { ao?: number; phase?: number; sides?: number },
  ): void {
    if (points.length < 2) return;
    const sides = Math.max(4, opts?.sides ?? 6);
    const ao = opts?.ao ?? 0.9;
    const rings: Vec3[][] = [];
    for (let i = 0; i < points.length; i++) {
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(points.length - 1, i + 1)];
      const tangent = normalize3(sub3(next, prev));
      const upRef: Vec3 = Math.abs(tangent[2]) > 0.92 ? [1, 0, 0] : [0, 0, 1];
      const right = normalize3(cross3(tangent, upRef));
      const up = normalize3(cross3(right, tangent));
      const ring: Vec3[] = [];
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * Math.PI * 2;
        const ca = Math.cos(a) * radiusX;
        const sa = Math.sin(a) * radiusY;
        ring.push([
          points[i][0] + right[0] * ca + up[0] * sa,
          points[i][1] + right[1] * ca + up[1] * sa,
          points[i][2] + right[2] * ca + up[2] * sa,
        ]);
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) {
      this.addLoftedRing(rings[i], rings[i + 1], matId, {
        aoBottom: ao,
        aoTop: Math.min(1, ao + 0.06),
        capBottom: i === 0,
        capTop: i === rings.length - 2,
        facadePhase: opts?.phase ?? 0,
      });
    }
  }

  build(): ArchitecturalMeshData {
    if (this.vertCount >= 65535) {
      throw new Error(`ArchitecturalMeshBuilder overflow: ${this.vertCount} vertices >= 65535`);
    }
    return {
      vertices: new Float32Array(this.verts),
      indices: new Uint16Array(this.indices),
      vertexCount: this.vertCount,
      triangleCount: this.indices.length / 3,
    };
  }
}

/**
 * Builds a soft ground contact-shadow & sun-projection quad lying cleanly above map tiles.
 * Vertex layout: [x, y, z, u, v] where u,v ∈ [-1, 1].
 */
export function buildGroundShadowQuad(halfSizeMeters: number, zMeters: number = 0.45): {
  vertices: Float32Array;
  indices: Uint16Array;
} {
  const s = halfSizeMeters;
  const vertices = new Float32Array([
    -s, -s, zMeters, -1, -1,
     s, -s, zMeters,  1, -1,
     s,  s, zMeters,  1,  1,
    -s,  s, zMeters, -1,  1,
  ]);
  const indices = new Uint16Array([0, 1, 2, 0, 2, 3]);
  return { vertices, indices };
}
