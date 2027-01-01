import { distanceToBoundingBoxMeters } from '../geo/boundsDistance';
import { formatDistance } from '../geo/units';
import { BoundingBox, LatLon, UnitsSystem } from '../types';
import { OUT_OF_RANGE_METERS } from './previewSpots';

export function isOutOfPackRange(
  point: LatLon | null,
  box: BoundingBox,
  thresholdMeters = OUT_OF_RANGE_METERS,
): boolean {
  if (!point) {
    return false;
  }
  return distanceToBoundingBoxMeters(point, box) > thresholdMeters;
}

export function shouldShowOutOfRangeCard(options: {
  mapOpen: boolean;
  previewActive: boolean;
  cameraModalOpen: boolean;
  hasFix: boolean;
  outOfRange: boolean;
}): boolean {
  return (
    !options.mapOpen &&
    !options.previewActive &&
    !options.cameraModalOpen &&
    options.hasFix &&
    options.outOfRange
  );
}

export function outOfRangeTitle(
  distanceMeters: number,
  packName: string,
  units: UnitsSystem,
): string {
  return `You're ${formatDistance(distanceMeters, units)} from ${packName}`;
}

export const OUT_OF_RANGE_BODY =
  'No landmarks are in range here, but you can preview AR from an overlook or explore the park on the map.';
