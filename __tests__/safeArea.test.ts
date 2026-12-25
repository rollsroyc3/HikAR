import {
  ANDROID_FALLBACK_BOTTOM_INSET,
  bottomOverlayPadding,
  resolvedBottomInset,
} from '../src/layout/safeArea';

describe('bottom safe-area inset', () => {
  it('keeps a reported Android inset that already clears the navigation bar', () => {
    expect(resolvedBottomInset(48, 'android')).toBe(48);
    expect(resolvedBottomInset(34, 'android')).toBe(34);
  });

  it('falls back when Android reports a missing or tiny bottom inset', () => {
    expect(resolvedBottomInset(0, 'android')).toBe(ANDROID_FALLBACK_BOTTOM_INSET);
    expect(resolvedBottomInset(12, 'android')).toBe(ANDROID_FALLBACK_BOTTOM_INSET);
  });

  it('does not invent a bottom inset on iOS', () => {
    expect(resolvedBottomInset(0, 'ios')).toBe(0);
    expect(resolvedBottomInset(34, 'ios')).toBe(34);
  });

  it('adds overlay padding above the resolved inset', () => {
    expect(bottomOverlayPadding(0, 16, 'android')).toBe(
      ANDROID_FALLBACK_BOTTOM_INSET + 16,
    );
    expect(bottomOverlayPadding(48, 16, 'android')).toBe(64);
  });
});
