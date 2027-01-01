import { ElevationGrid } from '../types';

export interface ContourFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    properties: { elevation: number };
    geometry: { type: 'LineString'; coordinates: [number, number][] };
  }>;
}

function cellLonLat(
  grid: ElevationGrid,
  col: number,
  row: number,
): [number, number] {
  const lon = grid.west + ((col + 0.5) / grid.cols) * (grid.east - grid.west);
  const lat = grid.north - ((row + 0.5) / grid.rows) * (grid.north - grid.south);
  return [lon, lat];
}

function interp(
  a: [number, number],
  b: [number, number],
  za: number,
  zb: number,
  level: number,
): [number, number] {
  const t = zb === za ? 0.5 : (level - za) / (zb - za);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Marching-squares contours for the offline topo map. */
export function buildContours(
  grid: ElevationGrid,
  intervalMeters: number,
): ContourFeatureCollection {
  const features: ContourFeatureCollection['features'] = [];
  const start =
    Math.ceil(grid.minElevation / intervalMeters) * intervalMeters;
  const end = Math.floor(grid.maxElevation / intervalMeters) * intervalMeters;

  for (let level = start; level <= end; level += intervalMeters) {
    for (let row = 0; row < grid.rows - 1; row++) {
      for (let col = 0; col < grid.cols - 1; col++) {
        const z00 = grid.elevations[row * grid.cols + col];
        const z10 = grid.elevations[row * grid.cols + col + 1];
        const z01 = grid.elevations[(row + 1) * grid.cols + col];
        const z11 = grid.elevations[(row + 1) * grid.cols + col + 1];
        const p00 = cellLonLat(grid, col, row);
        const p10 = cellLonLat(grid, col + 1, row);
        const p01 = cellLonLat(grid, col, row + 1);
        const p11 = cellLonLat(grid, col + 1, row + 1);

        const pts: [number, number][] = [];
        if ((z00 - level) * (z10 - level) < 0) {
          pts.push(interp(p00, p10, z00, z10, level));
        }
        if ((z10 - level) * (z11 - level) < 0) {
          pts.push(interp(p10, p11, z10, z11, level));
        }
        if ((z01 - level) * (z11 - level) < 0) {
          pts.push(interp(p01, p11, z01, z11, level));
        }
        if ((z00 - level) * (z01 - level) < 0) {
          pts.push(interp(p00, p01, z00, z01, level));
        }
        if (pts.length >= 2) {
          features.push({
            type: 'Feature',
            properties: { elevation: level },
            geometry: { type: 'LineString', coordinates: [pts[0], pts[1]] },
          });
        }
      }
    }
  }

  return { type: 'FeatureCollection', features };
}

/** Shade bands used to merge the fallback hillshade into a handful of features. */
export const HILLSHADE_SHADE_BANDS = 16;

function hillshadeBandColor(band: number): string {
  const t = (band + 0.5) / HILLSHADE_SHADE_BANDS;
  const r = Math.round(34 + t * 90);
  const g = Math.round(62 + t * 70);
  const b = Math.round(36 + t * 28);
  return `rgb(${r},${g},${b})`;
}

export function buildHillshadePolygons(grid: ElevationGrid): {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    properties: { color: string };
    geometry: { type: 'MultiPolygon'; coordinates: [number, number][][][] };
  }>;
} {
  const bands: Array<Array<Array<[number, number]>>>[] = Array.from(
    { length: HILLSHADE_SHADE_BANDS },
    () => [],
  );
  const span = Math.max(1, grid.maxElevation - grid.minElevation);
  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      const z = grid.elevations[row * grid.cols + col];
      const t = (z - grid.minElevation) / span;
      const band = Math.min(
        HILLSHADE_SHADE_BANDS - 1,
        Math.max(0, Math.floor(t * HILLSHADE_SHADE_BANDS)),
      );
      const west = grid.west + (col / grid.cols) * (grid.east - grid.west);
      const east = grid.west + ((col + 1) / grid.cols) * (grid.east - grid.west);
      const north = grid.north - (row / grid.rows) * (grid.north - grid.south);
      const south = grid.north - ((row + 1) / grid.rows) * (grid.north - grid.south);
      bands[band].push([
        [
          [west, north],
          [east, north],
          [east, south],
          [west, south],
          [west, north],
        ],
      ]);
    }
  }
  const features = bands.flatMap((polygons, band) =>
    polygons.length === 0
      ? []
      : [
          {
            type: 'Feature' as const,
            properties: { color: hillshadeBandColor(band) },
            geometry: {
              type: 'MultiPolygon' as const,
              coordinates: polygons,
            },
          },
        ],
  );
  return { type: 'FeatureCollection' as const, features };
}
