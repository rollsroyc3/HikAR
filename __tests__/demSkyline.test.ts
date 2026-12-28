import { packManager } from '../src/packs/PackManager';
import { defaultPreviewSpot } from '../src/ar/previewSpots';
import {
  buildDemSkyline,
  clearDemSkylineCache,
  getDemSkyline,
  horizonLineY,
  projectSkylineBand,
  sampleSkylineBand,
  sampleSkylineRidge,
  SKYLINE_BANDS,
  SKYLINE_SAMPLE_COUNT,
} from '../src/ar/demSkyline';
import { bearingDegrees, distanceMeters } from '../src/geo/haversine';
import { pitchDegrees } from '../src/geo/pitch';
import { projectToScreen } from '../src/geo/projection';
import { resolveElevation, usesRidgeElevation } from '../src/geo/dem';

const rrg = packManager.get('red-river-gorge');
const camera = {
  width: 390,
  height: 844,
  horizontalFovDeg: 66,
  verticalFovDeg: 110,
};

describe('DEM skyline precompute', () => {
  beforeEach(() => {
    clearDemSkylineCache();
  });

  it('samples a full 360° table for each of the five distance bands', () => {
    const spot = defaultPreviewSpot(rrg)!;
    const skyline = buildDemSkyline(rrg.dem, spot);
    expect(skyline.bands).toHaveLength(5);
    expect(skyline.bands.map((band) => band.id)).toEqual(SKYLINE_BANDS.map((band) => band.id));
    expect(skyline.bands.every((band) => band.pitchDeg.length === SKYLINE_SAMPLE_COUNT)).toBe(
      true,
    );
    expect(skyline.bands[0].minMeters).toBeLessThan(skyline.bands[4].minMeters);
    expect(skyline.bands.every((band) => band.pitchDeg.some((pitch) => Number.isFinite(pitch)))).toBe(
      true,
    );
  });

  it('wraps skyline samples cleanly across 0° and 360°', () => {
    const spot = defaultPreviewSpot(rrg)!;
    const skyline = buildDemSkyline(rrg.dem, spot);
    expect(sampleSkylineBand(skyline, 0, 0)).toBeCloseTo(sampleSkylineBand(skyline, 0, 360), 5);
    expect(sampleSkylineRidge(skyline, -1)).toBeCloseTo(sampleSkylineRidge(skyline, 359), 5);
    expect(sampleSkylineBand(skyline, 2, 0.5)).toBeGreaterThan(-90);
  });

  it('memoizes the skyline for the same pack and preview spot', () => {
    const spot = defaultPreviewSpot(rrg)!;
    const first = getDemSkyline(rrg.dem, spot);
    const second = getDemSkyline(rrg.dem, spot);
    expect(second).toBe(first);
  });

  it('projects skyline ridges with the same heading, pitch, and FOV as AR landmarks', () => {
    const spot = defaultPreviewSpot(rrg)!;
    const skyline = buildDemSkyline(rrg.dem, spot);
    const poi = rrg.pois.find((item) => item.id === 'raven-rock')!;
    const observer = { latitude: spot.latitude, longitude: spot.longitude };
    const bearing = bearingDegrees(observer, poi);
    const distance = distanceMeters(observer, poi);
    const elevation = resolveElevation(
      rrg.dem,
      poi,
      poi.elevationMeters,
      usesRidgeElevation(poi.category),
    );
    const poiPitch = pitchDegrees(spot.elevationMeters, elevation, distance);
    const heading = bearing;
    const cameraPitch = 0;
    const ridgePitch = sampleSkylineRidge(skyline, bearing);
    const ridgeScreen = projectToScreen(bearing, ridgePitch, heading, cameraPitch, camera);
    const poiScreen = projectToScreen(bearing, poiPitch, heading, cameraPitch, camera);
    const bandPoints = projectSkylineBand(skyline, 0, heading, cameraPitch, camera);
    const center = bandPoints.reduce((best, point) =>
      Math.abs(point.x - camera.width / 2) < Math.abs(best.x - camera.width / 2) ? point : best,
    );
    const expected = projectToScreen(
      center.azimuthDeg,
      center.pitchDeg,
      heading,
      cameraPitch,
      camera,
    );

    expect(ridgeScreen.x).toBeCloseTo(camera.width / 2, 0);
    expect(poiScreen.x).toBeCloseTo(camera.width / 2, 0);
    expect(center.x).toBeCloseTo(expected.x, 5);
    expect(center.y).toBeCloseTo(expected.y, 5);
    expect(horizonLineY(heading, cameraPitch, camera)).toBeCloseTo(camera.height / 2, 5);
    expect(distance).toBeGreaterThan(150);
  });
});
