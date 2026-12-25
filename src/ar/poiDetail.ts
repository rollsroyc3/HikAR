import { ElevationGrid, LatLon, PointOfInterest, ProjectedPoi } from '../types';
import { resolveElevation, usesRidgeElevation } from '../geo/dem';
import { bearingDegrees, distanceMeters } from '../geo/haversine';
import { checkLineOfSight } from '../geo/los';

export interface PoiDetailModel {
  poi: PointOfInterest;
  distanceMeters: number | null;
  bearingDeg: number | null;
  elevationMeters: number;
  elevationDeltaMeters: number | null;
  visible: boolean | null;
}

export function poiDetailFromProjected(item: ProjectedPoi): PoiDetailModel {
  return {
    poi: item.poi,
    distanceMeters: item.distanceMeters,
    bearingDeg: item.bearingDeg,
    elevationMeters: item.elevationMeters,
    elevationDeltaMeters: item.elevationDeltaMeters,
    visible: item.visible,
  };
}

export function buildPoiDetail(
  poi: PointOfInterest,
  user: LatLon | null,
  userElevationM: number,
  dem: ElevationGrid,
): PoiDetailModel {
  const elevationMeters = resolveElevation(
    dem,
    poi,
    poi.elevationMeters,
    usesRidgeElevation(poi.category),
  );

  if (!user) {
    return {
      poi,
      distanceMeters: null,
      bearingDeg: null,
      elevationMeters,
      elevationDeltaMeters: null,
      visible: null,
    };
  }

  const distance = distanceMeters(user, poi);
  const bearing = bearingDegrees(user, poi);
  const los = checkLineOfSight(dem, user, userElevationM, poi, elevationMeters);

  return {
    poi,
    distanceMeters: Number.isFinite(distance) ? distance : null,
    bearingDeg: Number.isFinite(bearing) ? bearing : null,
    elevationMeters,
    elevationDeltaMeters: elevationMeters - userElevationM,
    visible: los.visible,
  };
}

export function formatPoiDetailDistance(
  distanceMetersValue: number | null,
  format: (meters: number) => string,
): string {
  return distanceMetersValue == null ? '—' : format(distanceMetersValue);
}
