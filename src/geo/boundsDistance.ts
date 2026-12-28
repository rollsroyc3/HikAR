import { isInsideBoundingBox } from '../packs/PackManager';
import { BoundingBox, LatLon } from '../types';
import { distanceMeters } from './haversine';

export function clampPointToBoundingBox(box: BoundingBox, point: LatLon): LatLon {
  return {
    latitude: Math.min(box.north, Math.max(box.south, point.latitude)),
    longitude: Math.min(box.east, Math.max(box.west, point.longitude)),
  };
}

/** Distance from a point to a pack bounding box. Inside the box this is 0. */
export function distanceToBoundingBoxMeters(point: LatLon, box: BoundingBox): number {
  if (isInsideBoundingBox(box, point)) {
    return 0;
  }
  return distanceMeters(point, clampPointToBoundingBox(box, point));
}
