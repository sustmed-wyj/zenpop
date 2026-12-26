import type { CityPreset, FogCell, FogStats, LatLng } from '../types';
import { offsetCoord } from '../utils/coordTransform';

/** ~0.00042 deg ≈ 45m grid cell in China */
export const FOG_CELL_DEG = 0.00042;
/** Approximate area of one revealed circle (radius ~68m) in km² */
const CELL_AREA_KM2 = 0.00215;

export function coordToCellKey(coord: LatLng): string {
  const latIdx = Math.round(coord.lat / FOG_CELL_DEG);
  const lngIdx = Math.round(coord.lng / FOG_CELL_DEG);
  return `${latIdx}:${lngIdx}`;
}

export function addVisitedPoint(
  cells: Record<string, FogCell>,
  coord: LatLng,
  nowMs: number = Date.now(),
): { cells: Record<string, FogCell>; added: boolean } {
  const key = coordToCellKey(coord);
  if (cells[key]) {
    return { cells, added: false };
  }
  const latIdx = Math.round(coord.lat / FOG_CELL_DEG);
  const lngIdx = Math.round(coord.lng / FOG_CELL_DEG);
  return {
    added: true,
    cells: {
      ...cells,
      [key]: {
        key,
        lat: latIdx * FOG_CELL_DEG,
        lng: lngIdx * FOG_CELL_DEG,
        visitedAtMs: nowMs,
      },
    },
  };
}

/**
 * Seed a few curved starter footsteps near the user's starting point so Fog of War
 * immediately reveals an authentic trail while leaving plenty of dark territory to explore.
 */
export function seedStarterFog(center: LatLng, nowMs: number = Date.now()): Record<string, FogCell> {
  let cells: Record<string, FogCell> = {};
  const offsets: Array<[number, number]> = [
    [0, 0],
    [40, 20],
    [85, 35],
    [130, 50],
    [175, 45],
    [220, 20],
    [-40, -15],
    [-85, -30],
    [-125, -5],
    [-150, 45],
    [-130, 95],
    [15, -55],
    [35, -110],
    [70, -155],
    [125, -180],
    [0, 60],
    [-10, 115],
    [25, 165],
    [75, 195],
  ];

  offsets.forEach(([east, north], idx) => {
    const pt = offsetCoord(center, east, north);
    const res = addVisitedPoint(cells, pt, nowMs - (offsets.length - idx) * 60_000);
    cells = res.cells;
  });

  return cells;
}

export function computeFogStats(
  cells: Record<string, FogCell>,
  city: CityPreset,
): FogStats {
  const unlockedCells = Object.keys(cells).length;
  const areaKm2 = unlockedCells * CELL_AREA_KM2;
  const rawPct = (areaKm2 / Math.max(1, city.referenceAreaKm2)) * 100;
  return {
    unlockedCells,
    areaKm2: Number(areaKm2.toFixed(2)),
    cityPercent: Number(Math.min(100, rawPct).toFixed(2)),
    cityName: city.name,
  };
}
