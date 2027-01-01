import { UnitsSystem } from '../types';

const METERS_TO_FEET = 3.28084;
const METERS_TO_MILES = 0.000621371;

export function formatDistance(meters: number, units: UnitsSystem): string {
  if (units === 'metric') {
    if (meters < 1000) {
      return `${Math.round(meters)} m`;
    }
    const km = meters / 1000;
    return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
  }

  const miles = meters * METERS_TO_MILES;
  if (miles < 0.1) {
    return `${Math.round(meters * METERS_TO_FEET)} ft`;
  }
  if (miles < 10) {
    return `${miles.toFixed(1)} mi`;
  }
  return `${Math.round(miles)} mi`;
}

export const ELEVATION_LEVEL_METERS = 1.5;

export type ElevationSlope = 'up' | 'down' | 'level';

function roundedElevationDelta(meters: number, units: UnitsSystem): number {
  if (!Number.isFinite(meters)) {
    return 0;
  }
  return units === 'metric'
    ? Math.round(meters)
    : Math.round(meters * METERS_TO_FEET);
}

export function elevationSlopeDirection(
  meters: number,
  units: UnitsSystem,
): ElevationSlope {
  if (!Number.isFinite(meters) || Math.abs(meters) <= ELEVATION_LEVEL_METERS) {
    return 'level';
  }
  const rounded = roundedElevationDelta(meters, units);
  if (rounded > 0) {
    return 'up';
  }
  if (rounded < 0) {
    return 'down';
  }
  return 'level';
}

export function formatSignedElevationDelta(
  meters: number,
  units: UnitsSystem,
): string {
  const slope = elevationSlopeDirection(meters, units);
  const unit = units === 'metric' ? 'm' : 'ft';
  if (slope === 'level') {
    return `0 ${unit}`;
  }
  const rounded = roundedElevationDelta(meters, units);
  const sign = rounded > 0 ? '+' : '−';
  return `${sign}${Math.abs(rounded)} ${unit}`;
}

export function formatElevationDelta(meters: number, units: UnitsSystem): string {
  return formatSignedElevationDelta(meters, units);
}

export function formatElevationAbsolute(meters: number, units: UnitsSystem): string {
  if (units === 'metric') {
    return `${Math.round(meters)} m`;
  }
  return `${Math.round(meters * METERS_TO_FEET)} ft`;
}

export function formatBearing(bearingDeg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round(bearingDeg / 45) % 8;
  return `${Math.round(bearingDeg)}° ${dirs[index]}`;
}
