import { bottomOverlayPadding } from '../layout/safeArea';

export const MAP_HUD_BUTTON = 40;
export const MAP_HUD_GAP = 10;
export const MAP_MODE_BAR_HEIGHT = 40;
export const MAP_HUD_EDGE = 16;
export const MAP_DOCK_BUTTON_HEIGHT = 44;
export const MAP_ORNAMENT_GAP = 10;

export interface MapHudInsets {
  top: number;
  bottom: number;
}

export interface MapHudLayout {
  modeBarTop: number;
  railTop: number;
  railRight: number;
  cameraBottom: number;
  attributionBottom: number;
  ornamentBottom: number;
  logoPosition: { bottom: number; left: number };
  attributionPosition: { bottom: number; right: number };
}

export function mapHudLayout(insets: MapHudInsets): MapHudLayout {
  const modeBarTop = Math.max(0, insets.top) + 8;
  const cameraBottom = bottomOverlayPadding(insets.bottom, 16);
  const ornamentBottom = cameraBottom + MAP_DOCK_BUTTON_HEIGHT + MAP_ORNAMENT_GAP;
  return {
    modeBarTop,
    railTop: modeBarTop + MAP_MODE_BAR_HEIGHT + MAP_HUD_GAP,
    railRight: MAP_HUD_EDGE,
    cameraBottom,
    ornamentBottom,
    attributionBottom: ornamentBottom + 22,
    logoPosition: { bottom: ornamentBottom, left: 10 },
    attributionPosition: { bottom: ornamentBottom, right: 10 },
  };
}

export type CarHudAction = 'drop' | 'focus' | 'clear';

export function resolveCarHudPress(
  hasCar: boolean,
  focusedOnCar: boolean,
): CarHudAction {
  if (!hasCar) {
    return 'drop';
  }
  if (!focusedOnCar) {
    return 'focus';
  }
  return 'clear';
}

export function normalizeMapBearing(bearing: number): number {
  if (!Number.isFinite(bearing)) {
    return 0;
  }
  const wrapped = ((bearing % 360) + 360) % 360;
  return wrapped > 180 ? wrapped - 360 : wrapped;
}
