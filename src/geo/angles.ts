const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

export function toRadians(degrees: number): number {
  return degrees * DEG;
}

export function toDegrees(radians: number): number {
  return radians * RAD;
}

/** Normalize degrees into [0, 360). */
export function normalizeHeading(degrees: number): number {
  const wrapped = degrees % 360;
  return wrapped < 0 ? wrapped + 360 : wrapped;
}

/** Smallest signed delta from `from` to `to`, in (-180, 180]. */
export function headingDelta(from: number, to: number): number {
  let delta = normalizeHeading(to) - normalizeHeading(from);
  if (delta > 180) {
    delta -= 360;
  } else if (delta <= -180) {
    delta += 360;
  }
  return delta;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
