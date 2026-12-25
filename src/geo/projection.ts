import { headingDelta } from './angles';
import { clamp } from './angles';

export interface ScreenProjection {
  x: number;
  y: number;
  onScreen: boolean;
  edgeAngleDeg: number;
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

  const marginX = 36;
  const marginY = 72;
  const onScreen =
    x >= marginX &&
    x <= camera.width - marginX &&
    y >= marginY &&
    y <= camera.height - marginY;

  return {
    x,
    y,
    onScreen,
    edgeAngleDeg: (Math.atan2(x - camera.width / 2, camera.height / 2 - y) * 180) / Math.PI,
  };
}

export function clampToScreen(
  x: number,
  y: number,
  camera: Pick<CameraIntrinsics, 'width' | 'height'>,
): { x: number; y: number } {
  return {
    x: clamp(x, 36, camera.width - 36),
    y: clamp(y, 72, camera.height - 72),
  };
}
