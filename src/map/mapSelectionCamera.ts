import { resolvedBottomInset } from '../layout/safeArea';

export interface MapCameraPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const MAP_SELECTION_TARGET_RATIO = 0.4;
export const MAP_SELECTION_MIN_TOP_PADDING = 72;
export const MAP_SELECTION_SHEET_BODY = 242;

export function clearedMapCameraPadding(): MapCameraPadding {
  return { top: 0, right: 0, bottom: 0, left: 0 };
}

export function selectedPoiCameraPadding(
  viewportHeight: number,
  insetTop: number,
  insetBottom: number,
  platform?: 'ios' | 'android' | 'windows' | 'macos' | 'web',
): MapCameraPadding {
  const height = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : 844;
  const top = Math.max(
    MAP_SELECTION_MIN_TOP_PADDING,
    (Number.isFinite(insetTop) ? Math.max(0, insetTop) : 0) + 48,
  );
  const sheetClearance =
    MAP_SELECTION_SHEET_BODY + resolvedBottomInset(insetBottom, platform);
  const targetCenter = MAP_SELECTION_TARGET_RATIO * height;
  const bottomForTarget = height + top - 2 * targetCenter;

  return {
    top: Math.round(top),
    right: 0,
    bottom: Math.round(Math.max(sheetClearance, bottomForTarget)),
    left: 0,
  };
}

export function paddedViewportCenterRatio(
  viewportHeight: number,
  padding: MapCameraPadding,
): number {
  const height = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : 844;
  return (height + padding.top - padding.bottom) / 2 / height;
}
