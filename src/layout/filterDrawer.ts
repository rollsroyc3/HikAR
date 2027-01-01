export const FILTER_DRAWER_HEIGHT_RATIO = 0.65;
export const FILTER_DRAWER_MIN_HEIGHT = 280;
export const FILTER_DRAWER_TOP_GAP = 12;

export interface FilterDrawerHeightInput {
  windowHeight: number;
  screenHeight?: number;
  keyboardHeight?: number;
  topInset?: number;
}

function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/**
 * Steady Filters drawer height (~65% of the screen) that still clears the
 * keyboard. If the window already shrank for the keyboard (Android
 * adjustResize), the remaining keyboard overlap is not subtracted twice.
 */
export function filterDrawerHeight(input: FilterDrawerHeightInput): number {
  const windowHeight = Math.max(0, finiteOr(input.windowHeight, 0));
  const screenHeight = Math.max(
    windowHeight,
    finiteOr(input.screenHeight, windowHeight),
  );
  const keyboardHeight = Math.max(0, finiteOr(input.keyboardHeight, 0));
  const topInset = Math.max(0, finiteOr(input.topInset, 0));

  const base = Math.round(screenHeight * FILTER_DRAWER_HEIGHT_RATIO);
  const windowShrink = Math.max(0, screenHeight - windowHeight);
  const remainingKeyboard = Math.max(0, keyboardHeight - windowShrink);
  const available = Math.max(
    0,
    windowHeight - remainingKeyboard - topInset - FILTER_DRAWER_TOP_GAP,
  );
  const minHeight = Math.min(FILTER_DRAWER_MIN_HEIGHT, available || base);
  return Math.round(Math.max(minHeight, Math.min(base, available || base)));
}

export function filterDrawerKeyboardLift(input: {
  windowHeight: number;
  screenHeight?: number;
  keyboardHeight?: number;
}): number {
  const windowHeight = Math.max(0, finiteOr(input.windowHeight, 0));
  const screenHeight = Math.max(
    windowHeight,
    finiteOr(input.screenHeight, windowHeight),
  );
  const keyboardHeight = Math.max(0, finiteOr(input.keyboardHeight, 0));
  const windowShrink = Math.max(0, screenHeight - windowHeight);
  return Math.max(0, keyboardHeight - windowShrink);
}
