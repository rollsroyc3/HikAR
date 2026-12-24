import { ElevationGrid, LatLon } from '../types';
import { destinationPoint, distanceMeters, bearingDegrees } from './haversine';
import { lookupElevation } from './dem';

export interface LineOfSightResult {
  visible: boolean;
  blockedAtMeters?: number;
  sampleCount: number;
}

const EYE_HEIGHT_METERS = 1.6;
const TARGET_HEIGHT_METERS = 1.0;
const CLEARANCE_METERS = 4;
const MIN_DISTANCE_METERS = 40;

/**
 * Ray-march the DEM between observer and target.
 * A POI is hidden when terrain along the ray rises above the sight line.
 */
export function checkLineOfSight(
  grid: ElevationGrid,
  observer: LatLon,
  observerElevationM: number,
  target: LatLon,
  targetElevationM: number,
  stepMeters = 35,
): LineOfSightResult {
  const distance = distanceMeters(observer, target);
  if (distance < MIN_DISTANCE_METERS) {
    return { visible: true, sampleCount: 0 };
  }

  const bearing = bearingDegrees(observer, target);
  const eye = observerElevationM + EYE_HEIGHT_METERS;
  const aim = targetElevationM + TARGET_HEIGHT_METERS;
  const steps = Math.max(2, Math.ceil(distance / stepMeters));
  let samples = 0;

  for (let i = 1; i < steps; i++) {
    const traveled = (i / steps) * distance;
    // Ignore the last 8% so the target ridge itself is not treated as a blocker.
    if (traveled > distance * 0.92) {
      break;
    }
    const point = destinationPoint(observer, traveled, bearing);
    const terrain = lookupElevation(grid, point);
    if (terrain == null) {
      continue;
    }
    samples += 1;
    const sightHeight = eye + (aim - eye) * (traveled / distance);
    if (terrain + CLEARANCE_METERS > sightHeight) {
      return {
        visible: false,
        blockedAtMeters: traveled,
        sampleCount: samples,
      };
    }
  }

  return { visible: true, sampleCount: samples };
}
