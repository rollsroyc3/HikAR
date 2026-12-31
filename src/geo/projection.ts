import { headingDelta } from './angles';

export type EdgeSide = 'left' | 'right';

export interface ScreenProjection {
  x: number;
  y: number;
  onScreen: boolean;
  signedDeltaDeg: number;
  edgeSide: EdgeSide | null;
  edgeAngleDeg: number;
}

/**
 * A POI left of heading leaves the left edge; a POI right of heading leaves
 * the right edge. `signedDeltaDeg` is `headingDelta(cameraHeading, bearing)`.
 */
export function edgeSideForDelta(
  signedDeltaDeg: number,
  halfHorizontalFovDeg: number,
): EdgeSide | null {
  if (signedDeltaDeg < -halfHorizontalFovDeg) {
    return 'left';
  }
  if (signedDeltaDeg > halfHorizontalFovDeg) {
    return 'right';
  }
  return null;
}

/** Keep a behind-camera pill on its current side until the pan clears this band. */
export const EDGE_BEHIND_DEADBAND_DEG = 10;

export function stabilizeEdgeSide(
  signedDeltaDeg: number,
  halfHorizontalFovDeg: number,
  previousSide: EdgeSide | null | undefined,
): EdgeSide | null {
  const raw = edgeSideForDelta(signedDeltaDeg, halfHorizontalFovDeg);
  if (raw == null) {
    return null;
  }
  if (
    previousSide &&
    previousSide !== raw &&
    Math.abs(signedDeltaDeg) >= 180 - EDGE_BEHIND_DEADBAND_DEG
  ) {
    return previousSide;
  }
  return raw;
}

export interface CameraIntrinsics {
  width: number;
  height: number;
  horizontalFovDeg: number;
  verticalFovDeg: number;
}

export function verticalFovFromHorizontal(
  horizontalFovDeg: number,
  width: number,
  height: number,
): number {
  const aspect = height / Math.max(width, 1);
  const hFovRad = (horizontalFovDeg * Math.PI) / 180;
  return ((2 * Math.atan(Math.tan(hFovRad / 2) * aspect)) * 180) / Math.PI;
}

/**
 * Project a world bearing/pitch into screen space for a camera-first overlay.
 *
 * Horizontal: a POI clockwise/right of heading sits to the right of center.
 * Panning right (heading increases) moves a stationary POI left on screen.
 * Vertical: tilting the phone up moves a fixed POI down on screen.
 *
 * `x`/`y` stay unclamped so edge collision can run on true projected anchors.
 * Display clamping happens later in the declutter pass.
 */
export function projectToScreen(
  targetBearingDeg: number,
  targetPitchDeg: number,
  cameraHeadingDeg: number,
  cameraPitchDeg: number,
  camera: CameraIntrinsics,
): ScreenProjection {
  const dBearing = headingDelta(cameraHeadingDeg, targetBearingDeg);
  const dPitch = targetPitchDeg - cameraPitchDeg;

  const x =
    camera.width / 2 + (dBearing / (camera.horizontalFovDeg / 2)) * (camera.width / 2);
  const y =
    camera.height / 2 - (dPitch / (camera.verticalFovDeg / 2)) * (camera.height / 2);

  // Horizontal FOV decides the arrow/marker handoff. Vertical pitch only
  // moves the marker; it must not hide a POI that is already in front of the camera.
  const edgeSide = edgeSideForDelta(dBearing, camera.horizontalFovDeg / 2);

  return {
    x,
    y,
    onScreen: edgeSide == null,
    signedDeltaDeg: dBearing,
    edgeSide,
    edgeAngleDeg: edgeSide === 'left' ? -90 : edgeSide === 'right' ? 90 : 0,
  };
}

