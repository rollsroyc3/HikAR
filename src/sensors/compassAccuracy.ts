export const EARTH_FIELD_MIN_UT = 25;
export const EARTH_FIELD_MAX_UT = 65;

export type CompassAccuracyLevel = 'high' | 'medium' | 'low' | 'unavailable';

export function magneticFieldMicroTesla(x: number, y: number, z: number): number {
  if (![x, y, z].every((value) => Number.isFinite(value))) {
    return Number.NaN;
  }
  return Math.hypot(x, y, z);
}

export function compassAccuracyFromSample(options: {
  x: number;
  y: number;
  z: number;
  sensorAccuracy?: number | string | null;
}): CompassAccuracyLevel {
  const sensor = options.sensorAccuracy;
  if (sensor === 0 || sensor === 'unreliable' || sensor === 'low' || sensor === 'no_contact') {
    return 'low';
  }
  const magnitude = magneticFieldMicroTesla(options.x, options.y, options.z);
  if (!Number.isFinite(magnitude)) {
    return 'unavailable';
  }
  if (magnitude < EARTH_FIELD_MIN_UT || magnitude > EARTH_FIELD_MAX_UT) {
    return 'low';
  }
  if (sensor === 1 || sensor === 'low') {
    return 'low';
  }
  return 'high';
}

export function isCompassAccuracyAlert(accuracy: CompassAccuracyLevel): boolean {
  return accuracy === 'low';
}

export function compassAccuracyLabel(accuracy: CompassAccuracyLevel): 'Low' | 'Good' {
  return isCompassAccuracyAlert(accuracy) ? 'Low' : 'Good';
}
