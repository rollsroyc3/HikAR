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
  inRangeTotal: number;
  matchingCount: number;
  categoryCounts: Record<PoiCategory, number>;
}

function emptyCategoryCounts(): Record<PoiCategory, number> {
  const counts = {} as Record<PoiCategory, number>;
  for (const category of ALL_CATEGORIES) {
    counts[category] = 0;
  }
  return counts;
}

function isWithinDistance(
  poi: PointOfInterest,
  input: LandmarkCountInput,
): boolean {
  if (!input.user) {
    return false;
  }
  const distance = distanceMeters(input.user, poi);
  return Number.isFinite(distance) && distance <= input.maxDistanceMeters;
}

function isVisibleFromUser(
  poi: PointOfInterest,
  input: LandmarkCountInput,
): boolean {
  if (!input.hideBehindRidge) {
    return true;
  }
  if (!input.user) {
    return false;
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
  let inRangeTotal = 0;
  let matchingCount = 0;

  for (const poi of input.pois) {
    if (!isWithinDistance(poi, input)) {
      continue;
    }
    inRangeTotal += 1;
    if (!isVisibleFromUser(poi, input)) {
      continue;
    }
    categoryCounts[poi.category] += 1;
    if (input.enabledCategories.has(poi.category)) {
      matchingCount += 1;
    }
  }

  return {
    packCount: input.pois.length,
    inRangeCount: matchingCount,
    inRangeTotal,
    matchingCount,
    categoryCounts,
  };
}

export function formatLandmarkRangeSummary(
  counts: LandmarkCounts,
  maxDistanceLabel: string,
  hasFix: boolean,
): string {
  if (!hasFix || counts.inRangeTotal === 0) {
    return `0 within ${maxDistanceLabel} · ${counts.packCount} in pack`;
  }
  if (counts.matchingCount === counts.inRangeTotal) {
    const noun = counts.matchingCount === 1 ? 'landmark' : 'landmarks';
    return `${counts.matchingCount} ${noun} within ${maxDistanceLabel}`;
  }
  return `${counts.matchingCount} of ${counts.inRangeTotal} within ${maxDistanceLabel}`;
}
