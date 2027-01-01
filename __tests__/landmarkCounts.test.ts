import { countLandmarks, formatLandmarkRangeSummary } from '../src/ar/landmarkCounts';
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
  minElevation: 300,
  maxElevation: 300,
  elevations: [300, 300, 300, 300],
};

const user = { latitude: 37.8, longitude: -83.6 };

function poi(
  id: string,
  category: PointOfInterest['category'],
  latitude: number,
): PointOfInterest {
  return {
    id,
    name: id,
    category,
    latitude,
    longitude: -83.6,
    notability: 3,
    note: '',
  };
}

const pois = [
  poi('near-arch', 'arch', 37.801),
  poi('near-falls', 'waterfall', 37.802),
  poi('far-arch', 'arch', 37.95),
];

describe('landmark filter counts', () => {
  it('counts only landmarks inside the max distance and enabled categories', () => {
    const counts = countLandmarks({
      pois,
      user,
      userElevationM: 300,
      dem,
      maxDistanceMeters: 2000,
      enabledCategories: new Set(['arch']),
      hideBehindRidge: false,
    });
    expect(counts.inRangeCount).toBe(1);
    expect(counts.matchingCount).toBe(1);
    expect(counts.inRangeTotal).toBe(2);
    expect(counts.packCount).toBe(3);
    expect(counts.categoryCounts.arch).toBe(1);
    expect(counts.categoryCounts.waterfall).toBe(1);
    expect(formatLandmarkRangeSummary(counts, '1.2 mi', true)).toBe(
      '1 of 2 within 1.2 mi',
    );
  });

  it('keeps a category chip count even when that category is toggled off', () => {
    const counts = countLandmarks({
      pois,
      user,
      userElevationM: 300,
      dem,
      maxDistanceMeters: 2000,
      enabledCategories: new Set(['waterfall']),
      hideBehindRidge: false,
    });
    expect(counts.categoryCounts.arch).toBe(1);
    expect(counts.inRangeCount).toBe(1);
    expect(counts.inRangeTotal).toBe(2);
  });

  it('uses in-range landmarks as the summary denominator and a singular match line', () => {
    const allNearby = countLandmarks({
      pois,
      user,
      userElevationM: 300,
      dem,
      maxDistanceMeters: 2000,
      enabledCategories: new Set(['arch', 'waterfall']),
      hideBehindRidge: false,
    });
    expect(allNearby.inRangeTotal).toBe(2);
    expect(allNearby.matchingCount).toBe(2);
    expect(formatLandmarkRangeSummary(allNearby, '1.2 mi', true)).toBe(
      '2 landmarks within 1.2 mi',
    );

    const oneNearby = countLandmarks({
      pois: [pois[0]],
      user,
      userElevationM: 300,
      dem,
      maxDistanceMeters: 2000,
      enabledCategories: new Set(['arch']),
      hideBehindRidge: false,
    });
    expect(formatLandmarkRangeSummary(oneNearby, '1.0 mi', true)).toBe(
      '1 landmark within 1.0 mi',
    );
  });

  it('drops behind-ridge landmarks from the in-range count when In sight only is on', () => {
    const ridgeGrid: ElevationGrid = {
      id: 'ridge',
      source: 'fixture',
      units: 'meters',
      crs: 'EPSG:4326',
      nodata: -9999,
      west: -83.63,
      south: 37.81,
      east: -83.61,
      north: 37.83,
      cols: 5,
      rows: 5,
      minElevation: 240,
      maxElevation: 420,
      elevations: [
        250, 250, 250, 250, 250,
        260, 300, 420, 300, 260,
        250, 280, 400, 280, 250,
        240, 250, 260, 250, 240,
        230, 240, 245, 240, 230,
      ],
    };
    const observer = { latitude: 37.828, longitude: -83.62 };
    const hidden: PointOfInterest = {
      id: 'hidden-overlook',
      name: 'Hidden overlook',
      category: 'overlook',
      latitude: 37.812,
      longitude: -83.62,
      elevationMeters: 245,
      notability: 3,
      note: '',
    };
    const allRidges = countLandmarks({
      pois: [hidden],
      user: observer,
      userElevationM: 250,
      dem: ridgeGrid,
      maxDistanceMeters: 4000,
      enabledCategories: new Set(['overlook']),
      hideBehindRidge: false,
    });
    const losOnly = countLandmarks({
      pois: [hidden],
      user: observer,
      userElevationM: 250,
      dem: ridgeGrid,
      maxDistanceMeters: 4000,
      enabledCategories: new Set(['overlook']),
      hideBehindRidge: true,
    });
    expect(allRidges.inRangeCount).toBe(1);
    expect(allRidges.inRangeTotal).toBe(1);
    expect(allRidges.categoryCounts.overlook).toBe(1);
    expect(losOnly.inRangeCount).toBe(0);
    expect(losOnly.inRangeTotal).toBe(1);
    expect(losOnly.matchingCount).toBe(0);
    expect(losOnly.categoryCounts.overlook).toBe(0);
    expect(formatLandmarkRangeSummary(losOnly, '2.5 mi', true)).toBe(
      '0 of 1 within 2.5 mi',
    );
  });

  it('reports zero in range when there is no fix or nothing is nearby', () => {
    const noFix = countLandmarks({
      pois,
      user: null,
      userElevationM: 300,
      dem,
      maxDistanceMeters: 4800,
      enabledCategories: new Set(['arch', 'waterfall']),
      hideBehindRidge: false,
    });
    expect(noFix.inRangeCount).toBe(0);
    expect(noFix.categoryCounts.arch).toBe(0);
    expect(formatLandmarkRangeSummary(noFix, '3 mi', false)).toBe(
      '0 within 3 mi · 3 in pack',
    );

    const far = countLandmarks({
      pois,
      user: { latitude: 39.05, longitude: -84.9 },
      userElevationM: 150,
      dem,
      maxDistanceMeters: 4800,
      enabledCategories: new Set(['arch']),
      hideBehindRidge: false,
    });
    expect(far.inRangeCount).toBe(0);
    expect(formatLandmarkRangeSummary(far, '3 mi', true)).toBe(
      '0 within 3 mi · 3 in pack',
    );
  });
});
