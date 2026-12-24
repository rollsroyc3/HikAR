import { toDegrees } from './angles';

/**
 * True vertical pitch from observer to target.
 * 0° is the horizon, positive is looking up.
 */
export function pitchDegrees(
  observerElevationM: number,
  targetElevationM: number,
  horizontalDistanceM: number,
): number {
  const distance = Math.max(horizontalDistanceM, 0.5);
  return toDegrees(Math.atan2(targetElevationM - observerElevationM, distance));
}
