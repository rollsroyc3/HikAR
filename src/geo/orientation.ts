import { Platform } from 'react-native';
import { normalizeHeading, toDegrees } from './angles';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function length(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

function normalize(v: Vec3): Vec3 {
  const n = length(v) || 1;
  return { x: v.x / n, y: v.y / n, z: v.z / n };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

/**
 * Convert a sensor vector into a common Android-style device frame:
 * +X right, +Y up the screen, +Z out of the screen toward the user.
 *
 * Magnetometer samples already use that frame on Android. iOS Core Motion
 * uses the opposite sign, so those axes are flipped.
 */
export function standardizeSensorVector(v: Vec3, os: typeof Platform.OS = Platform.OS): Vec3 {
  if (os === 'ios') {
    return { x: -v.x, y: -v.y, z: -v.z };
  }
  return v;
}

/**
 * Expo DeviceMotion `accelerationIncludingGravity` is not the raw accelerometer.
 * On Android, Expo publishes `accelerometer - 2 * gravity`, so a phone held
 * upright reports about -Y even though the Android accelerometer reports +Y.
 * iOS Core Motion gravity already points down. Negate both so "up" matches
 * the Android-style frame used by the magnetometer fusion.
 */
export function standardizeDeviceMotionGravity(
  v: Vec3,
  _os: typeof Platform.OS = Platform.OS,
): Vec3 {
  return { x: -v.x, y: -v.y, z: -v.z };
}

/**
 * Geographic heading is clockwise-positive. A right-handed yaw (`alpha`) is
 * counter-clockwise-positive, so turning left increases alpha and must
 * decrease compass heading.
 */
export function compassHeadingFromCounterClockwiseYaw(alphaRad: number): number {
  return normalizeHeading((-alphaRad * 180) / Math.PI);
}

export interface FusedOrientation {
  magneticHeadingDeg: number;
  pitchDeg: number;
}

/**
 * Fuse accelerometer + magnetometer into a camera heading/pitch for upright portrait use.
 * Back camera looks along -Z. Heading is magnetic, 0 = north, clockwise positive.
 * Pitch is 0 at the horizon and positive when looking up.
 *
 * DeviceMotion.rotation.alpha is intentionally unused: it is unstable when the
 * phone is held upright, which is the hiking AR pose.
 */
export function fuseUprightOrientation(
  accelerometer: Vec3,
  magnetometer: Vec3,
  os: typeof Platform.OS = Platform.OS,
): FusedOrientation | null {
  const acc = standardizeDeviceMotionGravity(accelerometer, os);
  const mag = standardizeSensorVector(magnetometer, os);

  if (length(acc) < 0.2 || length(mag) < 1) {
    return null;
  }

  // Accelerometer at rest reports the opposite of gravity, so "up" ≈ acc.
  const up = normalize(acc);
  const magN = normalize(mag);

  // East = mag × up, North = up × east. Then camera forward projected to horizon.
  let east = cross(magN, up);
  if (length(east) < 1e-4) {
    return null;
  }
  east = normalize(east);
  const north = normalize(cross(up, east));

  const cameraForward: Vec3 = { x: 0, y: 0, z: -1 };
  const forwardHoriz = {
    x: cameraForward.x - up.x * dot(cameraForward, up),
    y: cameraForward.y - up.y * dot(cameraForward, up),
    z: cameraForward.z - up.z * dot(cameraForward, up),
  };

  if (length(forwardHoriz) < 1e-3) {
    // Phone is flat; fall back to top-of-device (+Y) as the pointing axis.
    const top = { x: 0, y: 1, z: 0 };
    const topHoriz = {
      x: top.x - up.x * dot(top, up),
      y: top.y - up.y * dot(top, up),
      z: top.z - up.z * dot(top, up),
    };
    const heading = normalizeHeading(
      toDegrees(Math.atan2(dot(topHoriz, east), dot(topHoriz, north))),
    );
    return { magneticHeadingDeg: heading, pitchDeg: 0 };
  }

  const heading = normalizeHeading(
    toDegrees(Math.atan2(dot(forwardHoriz, east), dot(forwardHoriz, north))),
  );
  const pitch = toDegrees(Math.asin(Math.max(-1, Math.min(1, dot(cameraForward, up)))));

  return { magneticHeadingDeg: heading, pitchDeg: pitch };
}
