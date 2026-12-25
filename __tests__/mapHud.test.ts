import {
  MAP_CAMERA_BUTTON_WIDTH,
  MAP_HUD_BUTTON,
  MAP_HUD_GAP,
  MAP_MODE_BAR_HEIGHT,
  mapHudLayout,
  normalizeMapBearing,
  resolveCarHudPress,
} from '../src/map/mapHud';

describe('map HUD layout', () => {
  it('places the mode switcher at the top and the rail below it', () => {
    const layout = mapHudLayout({ top: 47, bottom: 34 }, false);
    expect(layout.modeBarTop).toBe(55);
    expect(layout.railTop).toBe(55 + MAP_MODE_BAR_HEIGHT + MAP_HUD_GAP);
    expect(layout.railTop).toBeGreaterThan(layout.modeBarTop + MAP_MODE_BAR_HEIGHT);
    expect(layout.railRight).toBe(16);
  });

  it('keeps the selected card beside the Camera button above the navbar', () => {
    const layout = mapHudLayout({ top: 24, bottom: 0 }, true);
    expect(layout.cameraBottom).toBeGreaterThanOrEqual(16);
    expect(layout.selectedCardBottom).toBe(layout.cameraBottom);
    expect(layout.selectedCardRight).toBe(
      layout.cameraRight + MAP_CAMERA_BUTTON_WIDTH + MAP_HUD_GAP,
    );
    expect(layout.attributionBottom).toBeGreaterThan(layout.selectedCardBottom);
    expect(MAP_HUD_BUTTON).toBe(40);
  });
});

describe('car HUD press', () => {
  it('drops, then focuses, then clears an active car pin', () => {
    expect(resolveCarHudPress(false, false)).toBe('drop');
    expect(resolveCarHudPress(true, false)).toBe('focus');
    expect(resolveCarHudPress(true, true)).toBe('clear');
  });
});

describe('map bearing', () => {
  it('normalizes compass rotation across 0 and 360', () => {
    expect(normalizeMapBearing(0)).toBe(0);
    expect(normalizeMapBearing(370)).toBe(10);
    expect(normalizeMapBearing(-20)).toBe(-20);
    expect(normalizeMapBearing(Number.NaN)).toBe(0);
  });
});
