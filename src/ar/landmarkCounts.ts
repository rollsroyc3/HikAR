import {
  ALL_CATEGORIES,
  ElevationGrid,
  LatLon,
  PoiCategory,
  PointOfInterest,
} from '../types';
import { resolveElevation, usesRidgeElevation } from '../geo/dem';
import { distanceMeters } from '../geo/haversine';
import { checkLineOfSight } from '../geo/los';

export interface LandmarkCountInput {
  pois: PointOfInterest[];
  user: LatLon | null;
  userElevationM: number;
  dem: ElevationGrid;
  maxDistanceMeters: number;
  enabledCategories: Set<PoiCategory>;
  hideBehindRidge: boolean;
}

export interface LandmarkCounts {
  packCount: number;
  inRangeCount: number;
  categoryCounts: Record<PoiCategory, number>;
}

function emptyCategoryCounts(): Record<PoiCategory, number> {
  const counts = {} as Record<PoiCategory, number>;
  for (const category of ALL_CATEGORIES) {
    counts[category] = 0;
  }
  return counts;
}

function isInRange(
  poi: PointOfInterest,
  input: LandmarkCountInput,
): boolean {
  if (!input.user) {
    return false;
  }
  const distance = distanceMeters(input.user, poi);
  if (!Number.isFinite(distance) || distance > input.maxDistanceMeters) {
    return false;
  }
  if (!input.hideBehindRidge) {
    return true;
  }
  const elevationMeters = resolveElevation(
    input.dem,
    poi,
    poi.elevationMeters,
    usesRidgeElevation(poi.category),
  );
  return checkLineOfSight(
    input.dem,
    input.user,
    input.userElevationM,
    poi,
    elevationMeters,
  ).visible;
}

export function countLandmarks(input: LandmarkCountInput): LandmarkCounts {
  const categoryCounts = emptyCategoryCounts();
  let inRangeCount = 0;

  for (const poi of input.pois) {
    if (!isInRange(poi, input)) {
      continue;
    }
    categoryCounts[poi.category] += 1;
    if (input.enabledCategories.has(poi.category)) {
      inRangeCount += 1;
    }
  }

  return {
    packCount: input.pois.length,
    inRangeCount,
    categoryCounts,
  };
}

export function formatLandmarkRangeSummary(
  counts: LandmarkCounts,
  maxDistanceLabel: string,
  hasFix: boolean,
): string {
  if (!hasFix) {
    return `0 within ${maxDistanceLabel} · ${counts.packCount} in pack`;
  }
  if (counts.inRangeCount === 0) {
    return `0 within ${maxDistanceLabel} · ${counts.packCount} in pack`;
  }
  return `${counts.inRangeCount} of ${counts.packCount} landmarks in range`;
}
