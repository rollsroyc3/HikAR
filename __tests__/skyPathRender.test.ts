import {
  dashedSkySegments,
  layoutHorizonLabel,
  SKY_PATH_STROKE_WIDTH,
  skyBodyVisibleInView,
  splitSkyPathSegments,
} from '../src/ar/skyPathRender';
import { EDGE_INDICATOR_INSET, EDGE_INDICATOR_WIDTH } from '../src/ar/edgeIndicators';

describe('sky path rendering', () => {
  it('keeps arc strokes in the thin hairline range', () => {
    expect(SKY_PATH_STROKE_WIDTH).toBeGreaterThanOrEqual(1.5);
    expect(SKY_PATH_STROKE_WIDTH).toBeLessThanOrEqual(2);
  });

  it('builds short dash segments instead of a single thick polyline', () => {
    const dashes = dashedSkySegments(
      [
        { x: 0, y: 0 },
        { x: 40, y: 0 },
      ],
      5,
      5,
    );
    expect(dashes.length).toBeGreaterThan(2);
    expect(dashes.every((dash) => Math.hypot(dash.x2 - dash.x1, dash.y2 - dash.y1) <= 5.05)).toBe(
      true,
    );
  });

  it('drops path samples that sit far outside the camera view', () => {
    const segments = splitSkyPathSegments(
      [
        { x: 20, y: 40 },
        { x: 80, y: 50 },
        { x: 900, y: 50 },
        { x: 120, y: 60 },
        { x: 160, y: 70 },
      ],
      390,
      844,
    );
    expect(segments).toHaveLength(2);
    expect(segments[0]).toHaveLength(2);
    expect(segments[1]).toHaveLength(2);
  });

  it('shows sun and moon icons only when the body is above the horizon and in view', () => {
    expect(skyBodyVisibleInView(12, 180, 220, 390, 844)).toBe(true);
    expect(skyBodyVisibleInView(-0.8, 180, 400, 390, 844)).toBe(true);
    expect(skyBodyVisibleInView(-4, 180, 400, 390, 844)).toBe(false);
    expect(skyBodyVisibleInView(8, 900, 220, 390, 844)).toBe(false);
  });
});

describe('sunrise and sunset horizon labels', () => {
  it('keeps a mid-screen label fully inside the viewport', () => {
    const layout = layoutHorizonLabel({
      label: 'Sunrise 7:58 AM',
      x: 200,
      y: 420,
      screenWidth: 390,
      screenHeight: 844,
    });
    expect(layout.visible).toBe(true);
    expect(layout.left).toBeGreaterThanOrEqual(10);
    expect(layout.left + layout.width).toBeLessThanOrEqual(380);
  });

  it('hides a clipped right-edge sunrise label instead of truncating it', () => {
    const layout = layoutHorizonLabel({
      label: 'Sunrise 7:58 AM',
      x: 382,
      y: 120,
      screenWidth: 390,
      screenHeight: 844,
    });
    expect(layout.visible).toBe(false);
  });

  it('shifts a near-edge label inward so it does not collide with edge pills', () => {
    const layout = layoutHorizonLabel({
      label: 'Sunset 6:12 PM',
      x: 300,
      y: 400,
      screenWidth: 390,
      screenHeight: 844,
    });
    expect(layout.visible).toBe(true);
    expect(layout.left + layout.width).toBeLessThanOrEqual(
      390 - EDGE_INDICATOR_INSET - EDGE_INDICATOR_WIDTH - 8,
    );
  });
});
