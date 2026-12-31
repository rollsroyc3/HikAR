import {
  ALL_CATEGORIES,
  ElevationGrid,
  LatLon,
  PoiCategory,
  PointOfInterest,
  ProjectedPoi,
} from '../types';
import { resolveElevation, usesRidgeElevation } from '../geo/dem';
import { bearingDegrees, distanceMeters } from '../geo/haversine';
import { checkLineOfSight } from '../geo/los';
import { pitchDegrees } from '../geo/pitch';
import {
  CameraIntrinsics,
  EdgeSide,
  projectToScreen,
  stabilizeEdgeSide,
} from '../geo/projection';

export interface SelectPoiOptions {
  user: LatLon;
  userElevationM: number;
  headingDeg: number;
  pitchDeg: number;
  camera: CameraIntrinsics;
  pois: PointOfInterest[];
  dem: ElevationGrid;
  maxDistanceMeters: number;
  enabledCategories: Set<PoiCategory>;
  hideBehindRidge?: boolean;
  previousEdgeSides?: ReadonlyMap<string, EdgeSide>;
}

function scorePoi(poi: PointOfInterest, distance: number, visible: boolean): number {
  const notability = poi.notability * 18;
  const visibility = visible ? 24 : 0;
  const proximity = Math.max(0, 20 - distance / 400);
  return notability + visibility + proximity;
}

export function projectNearbyPois(options: SelectPoiOptions): ProjectedPoi[] {
  const {
    user,
    userElevationM,
    headingDeg,
    pitchDeg,
    camera,
    pois,
    dem,
    maxDistanceMeters,
    enabledCategories,
    hideBehindRidge = false,
    previousEdgeSides,
  } = options;

  const projected: Array<ProjectedPoi & { score: number }> = [];

  for (const poi of pois) {
    if (!enabledCategories.has(poi.category)) {
      continue;
    }
    if (poi.layer === 'business' && !enabledCategories.has('business')) {
      continue;
    }

    const distance = distanceMeters(user, poi);
    if (distance > maxDistanceMeters) {
      continue;
    }

    const elevationMeters = resolveElevation(
      dem,
      { latitude: poi.latitude, longitude: poi.longitude },
      poi.elevationMeters,
      usesRidgeElevation(poi.category),
    );
    const bearingDeg = bearingDegrees(user, poi);
    const pitch = pitchDegrees(userElevationM, elevationMeters, distance);
    const los = checkLineOfSight(
      dem,
      user,
      userElevationM,
      { latitude: poi.latitude, longitude: poi.longitude },
      elevationMeters,
    );
    if (hideBehindRidge && !los.visible) {
      continue;
    }
    const screen = projectToScreen(
      bearingDeg,
      pitch,
      headingDeg,
      pitchDeg,
      camera,
    );
    const edgeSide = stabilizeEdgeSide(
      screen.signedDeltaDeg,
      camera.horizontalFovDeg / 2,
      previousEdgeSides?.get(poi.id),
    );

    projected.push({
      poi,
      distanceMeters: distance,
      bearingDeg,
      pitchDeg: pitch,
      elevationMeters,
      elevationDeltaMeters: elevationMeters - userElevationM,
      visible: los.visible,
      onScreen: edgeSide == null,
      x: screen.x,
      y: screen.y,
      signedDeltaDeg: screen.signedDeltaDeg,
      edgeSide,
      edgeAngleDeg: edgeSide === 'left' ? -90 : edgeSide === 'right' ? 90 : 0,
      score: scorePoi(poi, distance, los.visible),
    });
  }

  projected.sort((a, b) => b.score - a.score || a.distanceMeters - b.distanceMeters);

  const onScreen = projected.filter((item) => item.onScreen).slice(0, 22);
  // Same category, distance, and LOS filters as the on-screen markers.
  // An arrow is shown only while the POI is outside the horizontal FOV, so
  // panning toward it hands off to a badge at that same edge.
  const offScreen = projected
    .filter((item) => item.edgeSide != null)
    .slice(0, 8);

  return [...onScreen, ...offScreen].map(({ score: _score, ...item }) => item);
}

export function nearbyList(
  pois: PointOfInterest[],
  user: LatLon,
  maxDistanceMeters: number,
  enabledCategories: Set<PoiCategory>,
): Array<PointOfInterest & { distanceMeters: number }> {
  return pois
    .filter((poi) => enabledCategories.has(poi.category))
    .map((poi) => ({
      ...poi,
      distanceMeters: distanceMeters(user, poi),
    }))
    .filter((poi) => poi.distanceMeters <= maxDistanceMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
}

export function defaultEnabledCategories(includeBusiness = false): Set<PoiCategory> {
  const set = new Set<PoiCategory>(
    ALL_CATEGORIES.filter((category) => category !== 'business'),
  );
  if (includeBusiness) {
    set.add('business');
  }
  return set;
}
