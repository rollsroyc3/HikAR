import { normalizeHeading } from './angles';

/**
 * Convert a magnetic heading to true heading.
 * Declination is signed: west is negative (RRG ≈ -6.5°).
 * true = magnetic + declination
 */
export function magneticToTrue(
  magneticHeadingDeg: number,
  declinationDeg: number,
): number {
  return normalizeHeading(magneticHeadingDeg + declinationDeg);
}

export function trueToMagnetic(
  trueHeadingDeg: number,
  declinationDeg: number,
): number {
  return normalizeHeading(trueHeadingDeg - declinationDeg);
}
