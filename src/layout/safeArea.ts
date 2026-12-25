import { Platform } from 'react-native';

/** Gesture bars are often reported near this height; 3-button bars are taller. */
export const ANDROID_MIN_BOTTOM_INSET = 24;
/** Used when Android reports no inset even though the overlay is drawn edge to edge. */
export const ANDROID_FALLBACK_BOTTOM_INSET = 48;

/**
 * Resolve the bottom system inset for overlays that sit on the screen edge.
 * Android can report 0 or a very small value with 3-button or gesture nav,
 * so keep a floor that still clears the navigation bar.
 */
export function resolvedBottomInset(
  insetBottom: number,
  platform: typeof Platform.OS = Platform.OS,
): number {
  const reported = Number.isFinite(insetBottom) ? Math.max(0, insetBottom) : 0;
  if (platform !== 'android') {
    return reported;
  }
  if (reported < ANDROID_MIN_BOTTOM_INSET) {
    return Math.max(reported, ANDROID_FALLBACK_BOTTOM_INSET);
  }
  return reported;
}

export function bottomOverlayPadding(
  insetBottom: number,
  extra = 16,
  platform: typeof Platform.OS = Platform.OS,
): number {
  return resolvedBottomInset(insetBottom, platform) + extra;
}
