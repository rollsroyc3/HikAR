import {
  clearedMapCameraPadding,
  paddedViewportCenterRatio,
  selectedPoiCameraPadding,
} from '../src/map/mapSelectionCamera';

describe('selected POI camera padding', () => {
  it('lifts the selected pin into the upper map above the detail sheet', () => {
    const padding = selectedPoiCameraPadding(844, 47, 34, 'android');
    expect(padding.left).toBe(0);
    expect(padding.right).toBe(0);
    expect(padding.top).toBeGreaterThanOrEqual(72);
    expect(padding.bottom).toBeGreaterThan(padding.top);
    const ratio = paddedViewportCenterRatio(844, padding);
    expect(ratio).toBeGreaterThanOrEqual(0.36);
    expect(ratio).toBeLessThanOrEqual(0.42);
  });

  it('clears padding for user and car recentering', () => {
    expect(clearedMapCameraPadding()).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
  });
});
