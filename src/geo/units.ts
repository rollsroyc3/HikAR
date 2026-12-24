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

export function formatElevationDelta(meters: number, units: UnitsSystem): string {
  const sign = meters > 0 ? '+' : meters < 0 ? '−' : '';
  const abs = Math.abs(meters);
  if (units === 'metric') {
    return `${sign}${Math.round(abs)} m`;
  }
  return `${sign}${Math.round(abs * METERS_TO_FEET)} ft`;
}

export function formatBearing(bearingDeg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round(bearingDeg / 45) % 8;
  return `${Math.round(bearingDeg)}° ${dirs[index]}`;
}
