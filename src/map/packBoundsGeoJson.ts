import { BoundingBox } from '../types';

export interface PackBoundsFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    properties: Record<string, never>;
    geometry: {
      type: 'Polygon';
      coordinates: number[][][];
    };
  }>;
}

export function boundsTuple(
  bounds: BoundingBox | [west: number, south: number, east: number, north: number],
): [west: number, south: number, east: number, north: number] {
  if (Array.isArray(bounds)) {
    return bounds;
  }
  return [bounds.west, bounds.south, bounds.east, bounds.north];
}

export function buildPackBoundsGeoJson(
  bounds: BoundingBox | [west: number, south: number, east: number, north: number],
): PackBoundsFeatureCollection {
  const [west, south, east, north] = boundsTuple(bounds);
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [west, south],
              [east, south],
              [east, north],
              [west, north],
              [west, south],
            ],
          ],
        },
      },
    ],
  };
}
