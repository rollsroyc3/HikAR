import {
  clampSwipeTranslateY,
  shouldClaimSwipe,
  shouldDismissSwipe,
} from '../src/gestures/swipeDismiss';

describe('swipe dismiss threshold', () => {
  it('dismisses after a long downward drag or a fast downward flick', () => {
    expect(shouldDismissSwipe(65, 0)).toBe(true);
    expect(shouldDismissSwipe(20, 0.71)).toBe(true);
  });

  it('keeps the sheet open for short or slow drags', () => {
    expect(shouldDismissSwipe(64, 0.7)).toBe(false);
    expect(shouldDismissSwipe(12, 0.2)).toBe(false);
    expect(shouldDismissSwipe(-30, 1.2)).toBe(false);
    expect(shouldDismissSwipe(Number.NaN, 1)).toBe(false);
  });
});

describe('swipe drag helpers', () => {
  it('clamps upward drag to the bottom edge', () => {
    expect(clampSwipeTranslateY(24)).toBe(24);
    expect(clampSwipeTranslateY(-18)).toBe(0);
  });

  it('claims the gesture only after a small downward move', () => {
    expect(shouldClaimSwipe(4, 0)).toBe(false);
    expect(shouldClaimSwipe(9, 2)).toBe(true);
    expect(shouldClaimSwipe(12, 20)).toBe(false);
  });
});
