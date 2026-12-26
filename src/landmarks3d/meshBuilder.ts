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
