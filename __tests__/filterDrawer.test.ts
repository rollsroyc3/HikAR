import {
  FILTER_DRAWER_HEIGHT_RATIO,
  FILTER_DRAWER_MIN_HEIGHT,
  filterDrawerHeight,
  filterDrawerKeyboardLift,
} from '../src/layout/filterDrawer';

describe('filters drawer height', () => {
  it('locks the sheet near 65% of the screen so Nearby search cannot resize it', () => {
    const height = filterDrawerHeight({
      windowHeight: 844,
      screenHeight: 844,
      keyboardHeight: 0,
      topInset: 47,
    });
    expect(height).toBe(Math.round(844 * FILTER_DRAWER_HEIGHT_RATIO));
    expect(
      filterDrawerHeight({
        windowHeight: 844,
        screenHeight: 844,
        keyboardHeight: 0,
        topInset: 47,
      }),
    ).toBe(height);
  });

  it('shrinks the sheet above the keyboard without dropping below a usable floor', () => {
    const closed = filterDrawerHeight({
      windowHeight: 844,
      screenHeight: 844,
      keyboardHeight: 0,
      topInset: 47,
    });
    const open = filterDrawerHeight({
      windowHeight: 844,
      screenHeight: 844,
      keyboardHeight: 336,
      topInset: 47,
    });
    expect(open).toBeLessThan(closed);
    expect(open).toBeGreaterThanOrEqual(FILTER_DRAWER_MIN_HEIGHT);
    expect(open).toBeLessThanOrEqual(844 - 336 - 47);
  });

  it('does not subtract the keyboard twice after Android adjustResize shrinks the window', () => {
    const resized = filterDrawerHeight({
      windowHeight: 508,
      screenHeight: 844,
      keyboardHeight: 336,
      topInset: 24,
    });
    expect(resized).toBeLessThanOrEqual(508);
    expect(resized).toBeGreaterThanOrEqual(FILTER_DRAWER_MIN_HEIGHT);
    expect(
      filterDrawerKeyboardLift({
        windowHeight: 508,
        screenHeight: 844,
        keyboardHeight: 336,
      }),
    ).toBe(0);
  });

  it('lifts the sheet by the keyboard overlap when the window stays full height', () => {
    expect(
      filterDrawerKeyboardLift({
        windowHeight: 844,
        screenHeight: 844,
        keyboardHeight: 336,
      }),
    ).toBe(336);
  });
});
