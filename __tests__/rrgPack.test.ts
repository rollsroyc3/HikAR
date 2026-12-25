import { packManager } from '../src/packs/PackManager';
import { ALL_CATEGORIES, CATEGORY_COLORS } from '../src/types';
import { defaultEnabledCategories } from '../src/ar/selectPois';
import { lookupElevation, resolveElevation, usesRidgeElevation } from '../src/geo/dem';
import { ElevationGrid } from '../src/types';
import { categoryIconMark } from '../src/components/icons/CategoryIcon';

const ridgeGrid: ElevationGrid = {
  id: 'test-ridge',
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

describe('waterfall category', () => {
  it('is a default hiking category with its own color and icon', () => {
    expect(ALL_CATEGORIES).toContain('waterfall');
    expect(CATEGORY_COLORS.waterfall).toBe('#38BDF8');
    expect(categoryIconMark('waterfall')).toBe('waterfall');
    expect(defaultEnabledCategories(false).has('waterfall')).toBe(true);
  });
});

describe('RRG pack integrity', () => {
  const pack = packManager.get('red-river-gorge');

  it('keeps unique ids and places every POI inside the pack bounds', () => {
    const ids = pack.pois.map((poi) => poi.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const poi of pack.pois) {
      expect(poi.longitude).toBeGreaterThanOrEqual(pack.manifest.boundingBox.west);
      expect(poi.longitude).toBeLessThanOrEqual(pack.manifest.boundingBox.east);
      expect(poi.latitude).toBeGreaterThanOrEqual(pack.manifest.boundingBox.south);
      expect(poi.latitude).toBeLessThanOrEqual(pack.manifest.boundingBox.north);
      expect(ALL_CATEGORIES).toContain(poi.category);
    }
  });

  it('uses the verified Creation Falls waterfall coordinate', () => {
    const falls = pack.pois.find((poi) => poi.id === 'creation-falls');
    expect(falls?.category).toBe('waterfall');
    expect(falls?.latitude).toBe(37.769411);
    expect(falls?.longitude).toBe(-83.561751);
    expect(pack.pois.some((poi) => poi.id === 'copperas-falls')).toBe(true);
    expect(pack.pois.some((poi) => poi.id === 'raven-rock')).toBe(true);
  });
});

describe('category-aware elevation lookup', () => {
  const valley = { latitude: 37.821, longitude: -83.624 };

  it('uses direct DEM elevation for valley categories and ridge max for clifftops', () => {
    expect(usesRidgeElevation('waterfall')).toBe(false);
    expect(usesRidgeElevation('overlook')).toBe(true);
    const direct = lookupElevation(ridgeGrid, valley);
    const valleyElev = resolveElevation(ridgeGrid, valley, undefined, usesRidgeElevation('waterfall'));
    const cliffElev = resolveElevation(ridgeGrid, valley, undefined, usesRidgeElevation('arch'));
    expect(direct).not.toBeNull();
    expect(valleyElev).toBeCloseTo(direct as number, 5);
    expect(cliffElev).toBeGreaterThan(valleyElev);
  });
});
