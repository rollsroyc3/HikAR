import { ElevationGrid, LatLon, PoiCategory } from '../types';

export function usesRidgeElevation(category: PoiCategory): boolean {
  return category === 'overlook' || category === 'arch';
}
import { clamp } from './angles';

export function isInsideGrid(grid: ElevationGrid, point: LatLon): boolean {
  return (
    point.longitude >= grid.west &&
    point.longitude <= grid.east &&
    point.latitude >= grid.south &&
    point.latitude <= grid.north
  );
}

function sampleCell(grid: ElevationGrid, col: number, row: number): number {
  const c = clamp(col, 0, grid.cols - 1);
  const r = clamp(row, 0, grid.rows - 1);
  return grid.elevations[r * grid.cols + c];
}

/**
 * Bilinear DEM lookup. Grid rows run north → south, columns west → east.
 * Returns null outside the grid or on nodata neighborhoods.
 */
export function lookupElevation(
  grid: ElevationGrid,
  point: LatLon,
): number | null {
  if (!isInsideGrid(grid, point)) {
    return null;
  }

  const x =
    ((point.longitude - grid.west) / (grid.east - grid.west)) * grid.cols - 0.5;
  const y =
    ((grid.north - point.latitude) / (grid.north - grid.south)) * grid.rows - 0.5;

  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = x0 + 1;
  const y1 = y0 + 1;
  const tx = x - x0;
  const ty = y - y0;

  const z00 = sampleCell(grid, x0, y0);
  const z10 = sampleCell(grid, x1, y0);
  const z01 = sampleCell(grid, x0, y1);
  const z11 = sampleCell(grid, x1, y1);

  if ([z00, z10, z01, z11].some((z) => z === grid.nodata || !Number.isFinite(z))) {
    return null;
  }

  const z0 = z00 * (1 - tx) + z10 * tx;
  const z1 = z01 * (1 - tx) + z11 * tx;
  return z0 * (1 - ty) + z1 * ty;
}

/**
 * Ridge-aware lookup for landmarks that sit on narrow clifftops.
 * Compact DEM cells can otherwise sample the adjacent valley.
 */
export function lookupRidgeElevation(
  grid: ElevationGrid,
  point: LatLon,
  radiusCells = 1,
): number | null {
  const base = lookupElevation(grid, point);
  if (base == null) {
    return null;
  }

  const x =
    ((point.longitude - grid.west) / (grid.east - grid.west)) * grid.cols - 0.5;
  const y =
    ((grid.north - point.latitude) / (grid.north - grid.south)) * grid.rows - 0.5;
  const col = Math.round(x);
  const row = Math.round(y);
  let max = base;

  for (let r = row - radiusCells; r <= row + radiusCells; r++) {
    for (let c = col - radiusCells; c <= col + radiusCells; c++) {
      if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) {
        continue;
      }
      const z = grid.elevations[r * grid.cols + c];
      if (z !== grid.nodata && Number.isFinite(z)) {
        max = Math.max(max, z);
      }
    }
  }
  return max;
}

export function resolveElevation(
  grid: ElevationGrid,
  point: LatLon,
  fallbackMeters?: number,
  ridgeAware = false,
): number {
  const dem = ridgeAware
    ? lookupRidgeElevation(grid, point)
    : lookupElevation(grid, point);
  if (dem != null) {
    return dem;
  }
  if (fallbackMeters != null && Number.isFinite(fallbackMeters)) {
    return fallbackMeters;
  }
  return (grid.minElevation + grid.maxElevation) / 2;
}
