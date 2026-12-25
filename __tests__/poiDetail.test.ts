import { buildPoiDetail, formatPoiDetailDistance } from '../src/ar/poiDetail';
import { ElevationGrid, PointOfInterest } from '../src/types';

const dem: ElevationGrid = {
  id: 'flat',
  source: 'fixture',
  units: 'meters',
  crs: 'EPSG:4326',
  nodata: -9999,
  west: -84,
  south: 37,
  east: -83,
  north: 38,
  cols: 2,
  rows: 2,
  minElevation: 320,
  maxElevation: 320,
  elevations: [320, 320, 320, 320],
};

const poi: PointOfInterest = {
  id: 'sky-bridge',
  name: 'Sky Bridge',
  category: 'arch',
  latitude: 37.816,
  longitude: -83.641,
  notability: 5,
  note: 'Natural arch',
};

describe('map POI detail model', () => {
  it('computes distance, bearing, and elevation delta from a GPS fix', () => {
    const detail = buildPoiDetail(
      poi,
      { latitude: 37.824828, longitude: -83.618233 },
      340,
      dem,
    );
    expect(detail.distanceMeters).toBeGreaterThan(1000);
    expect(detail.bearingDeg).toBeGreaterThan(200);
    expect(detail.elevationMeters).toBeGreaterThan(300);
    expect(detail.elevationDeltaMeters).toBe(
      detail.elevationMeters - 340,
    );
    expect(detail.visible).not.toBeNull();
  });

  it('still returns elevation when there is no GPS fix', () => {
    const detail = buildPoiDetail(poi, null, 340, dem);
    expect(detail.distanceMeters).toBeNull();
    expect(detail.bearingDeg).toBeNull();
    expect(detail.elevationDeltaMeters).toBeNull();
    expect(detail.elevationMeters).toBeGreaterThan(0);
    expect(formatPoiDetailDistance(detail.distanceMeters, (meters) => `${meters}`)).toBe(
      '—',
    );
  });
});
