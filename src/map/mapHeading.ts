export const MAP_HEADING_MIN_INTERVAL_MS = 100;
export const MAP_HEADING_MIN_DELTA_DEG = 1.5;

export function headingDeltaDeg(fromDeg: number, toDeg: number): number {
  const delta = Math.abs(toDeg - fromDeg) % 360;
  return delta > 180 ? 360 - delta : delta;
}

export function shouldPublishMapHeading(
  previousDeg: number,
  nextDeg: number,
  elapsedMs: number,
  minIntervalMs = MAP_HEADING_MIN_INTERVAL_MS,
  minDeltaDeg = MAP_HEADING_MIN_DELTA_DEG,
): boolean {
  if (elapsedMs < minIntervalMs) {
    return false;
  }
  return headingDeltaDeg(previousDeg, nextDeg) >= minDeltaDeg;
}
