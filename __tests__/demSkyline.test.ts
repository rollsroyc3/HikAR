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
import { PREVIEW_SKYLINE_PALETTE } from '../src/components/ar/SyntheticTerrainBackdrop';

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

  it('uses a lighter daylight palette with distinct fills for all five ridge bands', () => {
    expect(PREVIEW_SKYLINE_PALETTE.skyZenith).toBe('#284660');
    expect(PREVIEW_SKYLINE_PALETTE.skyMid).toBe('#547b91');
    expect(PREVIEW_SKYLINE_PALETTE.skyHaze).toBe('#a9b9ae');
    expect(PREVIEW_SKYLINE_PALETTE.skyHorizon).toBe('#d8c6a3');
    expect(PREVIEW_SKYLINE_PALETTE.bands.far).toEqual({
      fill: '#5d7b77',
      stroke: 'rgba(255, 244, 214, 0.45)',
    });
    expect(PREVIEW_SKYLINE_PALETTE.bands['mid-far']).toEqual({
      fill: '#46665b',
      stroke: 'rgba(240, 212, 150, 0.38)',
    });
    expect(PREVIEW_SKYLINE_PALETTE.bands.mid).toEqual({
      fill: '#335043',
      stroke: 'rgba(240, 180, 41, 0.30)',
    });
    expect(PREVIEW_SKYLINE_PALETTE.bands['mid-near']).toEqual({
      fill: '#223a2e',
      stroke: 'rgba(240, 180, 41, 0.24)',
    });
    expect(PREVIEW_SKYLINE_PALETTE.bands.near).toEqual({
      fill: '#15261d',
      stroke: 'rgba(240, 180, 41, 0.35)',
    });
  });
});
