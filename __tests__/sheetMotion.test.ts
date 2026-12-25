import {
  SHEET_BACKDROP_OPACITY,
  SHEET_ENTER_MS,
  SHEET_EXIT_MS,
  sheetOffscreenY,
} from '../src/gestures/sheetMotion';

describe('bottom sheet motion', () => {
  it('uses a quicker exit than entrance and a real off-screen offset', () => {
    expect(SHEET_ENTER_MS).toBe(240);
    expect(SHEET_EXIT_MS).toBe(180);
    expect(SHEET_EXIT_MS).toBeLessThan(SHEET_ENTER_MS);
    expect(SHEET_BACKDROP_OPACITY).toBeGreaterThan(0);
    expect(sheetOffscreenY(800)).toBe(800);
    expect(sheetOffscreenY(Number.NaN)).toBe(844);
  });
});
