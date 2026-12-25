import { headingDelta, normalizeHeading } from './angles';

/**
 * Exponential heading smoother that takes the short path across 0°/360°.
 * `alpha` is the blend toward the new sample (0-1). Higher = snappier.
 */
export function smoothHeading(
  previousDeg: number,
  sampleDeg: number,
  alpha: number,
): number {
  const delta = headingDelta(previousDeg, sampleDeg);
  return normalizeHeading(previousDeg + delta * alpha);
}

export function smoothScalar(
  previous: number,
  sample: number,
  alpha: number,
): number {
  return previous + (sample - previous) * alpha;
}

export function applyDeadband(
  previous: number,
  sample: number,
  deadband: number,
): number {
  return Math.abs(sample - previous) < deadband ? previous : sample;
}
