import { headingDelta, normalizeHeading } from './angles';

/**
 * Heading offset that rotates the current camera heading onto a known landmark.
 * After alignment, `applyHeadingOffset(current, offset)` equals the landmark bearing.
 */
export function headingOffsetToAlign(
  currentHeadingDeg: number,
  landmarkBearingDeg: number,
): number {
  return headingDelta(currentHeadingDeg, landmarkBearingDeg);
}

export function applyHeadingOffset(
  headingDeg: number,
  offsetDeg: number,
): number {
  return normalizeHeading(headingDeg + offsetDeg);
}
