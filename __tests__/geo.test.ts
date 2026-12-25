import { headingDelta, normalizeHeading } from '../src/geo/angles';
import { bearingDegrees, distanceMeters } from '../src/geo/haversine';
import { pitchDegrees } from '../src/geo/pitch';
import { magneticToTrue } from '../src/geo/declination';
import { smoothHeading } from '../src/geo/smoothing';
import { createHeadingFilter, OneEuroFilter } from '../src/geo/oneEuro';
import { declutterMarkers } from '../src/ar/declutter';
import { formatElevationDelta } from '../src/geo/units';
import { ProjectedPoi } from '../src/types';
import { applyHeadingOffset, headingOffsetToAlign } from '../src/geo/align';
import { lookupElevation, resolveElevation } from '../src/geo/dem';
import { checkLineOfSight } from '../src/geo/los';
import { PackManager } from '../src/packs/PackManager';
import { ElevationGrid, ParkPack } from '../src/types';
import rrgManifest from '../src/packs/rrg/manifest.json';
import rrgPois from '../src/packs/rrg/pois.json';
import rrgDem from '../src/packs/rrg/dem.json';
import rrgMap from '../src/packs/rrg/map.json';

const chimneyTop = { latitude: 37.822481, longitude: -83.623111 };
const chimneyParking = { latitude: 37.824828, longitude: -83.618233 };

describe('bearing and pitch math', () => {
  it('computes a south-southwest bearing from Chimney Top parking to the overlook', () => {
    const bearing = bearingDegrees(chimneyParking, chimneyTop);
    expect(bearing).toBeGreaterThan(200);
    expect(bearing).toBeLessThan(250);
    expect(distanceMeters(chimneyParking, chimneyTop)).toBeGreaterThan(400);
    expect(distanceMeters(chimneyParking, chimneyTop)).toBeLessThan(700);
  });

  it('returns positive pitch when the target is higher', () => {
    expect(pitchDegrees(300, 400, 1000)).toBeGreaterThan(5);
    expect(pitchDegrees(400, 300, 1000)).toBeLessThan(-5);
    expect(pitchDegrees(300, 300, 1000)).toBeCloseTo(0, 5);
  });
});

describe('0/360 smoothing', () => {
  it('crosses north on the short path', () => {
    expect(normalizeHeading(-10)).toBe(350);
    expect(headingDelta(350, 10)).toBe(20);
    expect(headingDelta(10, 350)).toBe(-20);
    const smoothed = smoothHeading(350, 10, 0.5);
    expect(smoothed).toBe(0);
  });
});

describe('magnetic declination', () => {
  it('applies RRG west declination to magnetic heading', () => {
    expect(magneticToTrue(10, -6.5)).toBeCloseTo(3.5, 5);
    expect(magneticToTrue(3, -6.5)).toBeCloseTo(356.5, 5);
  });
});

describe('tap-to-align offset', () => {
  it('locks camera heading onto a landmark bearing', () => {
    const offset = headingOffsetToAlign(190, 210);
    expect(offset).toBe(20);
    expect(applyHeadingOffset(190, offset)).toBe(210);
    expect(applyHeadingOffset(350, headingOffsetToAlign(350, 10))).toBe(10);
  });
});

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

describe('DEM lookup and line of sight', () => {
  it('bilinearly samples the ridge crest', () => {
    const crest = lookupElevation(ridgeGrid, {
      latitude: 37.825,
      longitude: -83.62,
    });
    expect(crest).not.toBeNull();
    expect(crest as number).toBeGreaterThan(350);
    expect(
      resolveElevation(ridgeGrid, { latitude: 37.0, longitude: -83.0 }, 312),
    ).toBe(312);
    const ridge = resolveElevation(
      ridgeGrid,
      { latitude: 37.825, longitude: -83.62 },
      undefined,
      true,
    );
    expect(ridge).toBeGreaterThanOrEqual(crest as number);
  });

  it('flags a POI hidden behind a ridge', () => {
    const observer = { latitude: 37.828, longitude: -83.62 };
    const target = { latitude: 37.812, longitude: -83.62 };
    const result = checkLineOfSight(ridgeGrid, observer, 250, target, 245, 40);
    expect(result.visible).toBe(false);
    expect(result.blockedAtMeters).toBeGreaterThan(0);
  });

  it('keeps a nearby POI visible', () => {
    const observer = { latitude: 37.828, longitude: -83.62 };
    const target = { latitude: 37.8278, longitude: -83.62 };
    expect(checkLineOfSight(ridgeGrid, observer, 250, target, 250).visible).toBe(
      true,
    );
  });
});

describe('PackManager', () => {
  it('loads the bundled Red River Gorge pack', () => {
    const manager = new PackManager();
    const pack = manager.loadDefault();
    expect(pack.manifest.id).toBe('red-river-gorge');
    expect(pack.manifest.magneticDeclinationDeg).toBe(-6.5);
    expect(pack.pois.length).toBeGreaterThan(40);
    expect(pack.pois.some((poi) => poi.category === 'arch')).toBe(true);
    expect(pack.pois.filter((poi) => poi.category === 'business').length).toBeGreaterThan(0);
    expect(pack.dem.elevations.length).toBe(pack.dem.cols * pack.dem.rows);
  });

  it('registers a future park as data only', () => {
    const manager = new PackManager();
    const extra: ParkPack = {
      manifest: {
        ...(rrgManifest as ParkPack['manifest']),
        id: 'new-river-gorge',
        name: 'New River Gorge',
      },
      pois: rrgPois as ParkPack['pois'],
      dem: rrgDem as ParkPack['dem'],
      map: rrgMap as ParkPack['map'],
    };
    manager.register(extra);
    expect(manager.setActive('new-river-gorge').manifest.name).toBe('New River Gorge');
  });

  it('hides the Aurora dev pack until developer packs are enabled', () => {
    const manager = new PackManager();
    expect(manager.list(false).map((pack) => pack.manifest.id)).toEqual([
      'red-river-gorge',
    ]);
    expect(manager.list(true).map((pack) => pack.manifest.id)).toEqual(
      expect.arrayContaining(['red-river-gorge', 'aurora-in-test']),
    );
    const aurora = manager.get('aurora-in-test');
    expect(aurora.manifest.isDevPack).toBe(true);
    expect(aurora.manifest.magneticDeclinationDeg).toBe(-5.8);
    expect(aurora.pois.length).toBeGreaterThanOrEqual(15);
    expect(aurora.pois.length).toBeLessThanOrEqual(25);
    expect(aurora.dem.elevations.length).toBe(aurora.dem.cols * aurora.dem.rows);
  });

  it('auto-selects Aurora or RRG from GPS bounding boxes', () => {
    const manager = new PackManager();
    const auroraFix = { latitude: 39.057, longitude: -84.901 };
    const rrgFix = { latitude: 37.80, longitude: -83.64 };

    expect(
      manager.selectForLocation(auroraFix, { includeDevPacks: false }).manifest.id,
    ).toBe('red-river-gorge');
    expect(
      manager.selectForLocation(auroraFix, { includeDevPacks: true }).manifest.id,
    ).toBe('aurora-in-test');
    expect(
      manager.selectForLocation(rrgFix, { includeDevPacks: true }).manifest.id,
    ).toBe('red-river-gorge');
    expect(
      manager.selectForLocation(auroraFix, {
        includeDevPacks: true,
        manualPackId: 'red-river-gorge',
      }).manifest.id,
    ).toBe('red-river-gorge');
  });
});

function fakeProjected(
  id: string,
  x: number,
  y: number,
  extras: Partial<ProjectedPoi> = {},
): ProjectedPoi {
  return {
    distanceMeters: extras.distanceMeters ?? 800,
    bearingDeg: 40,
    pitchDeg: 0,
    elevationMeters: 150,
    elevationDeltaMeters: -20,
    visible: extras.visible ?? true,
    onScreen: true,
    x,
    y,
    edgeAngleDeg: 0,
    ...extras,
    poi: extras.poi ?? {
      id,
      name: id,
      category: 'trailhead',
      latitude: 39.08,
      longitude: -84.85,
      notability: 3,
      note: '',
    },
  };
}

describe('marker decluttering', () => {
  it('staggers overlapping labels and collapses the rest into a +N pill', () => {
    const items = [
      fakeProjected('lawrenceburg-trailhead', 200, 300, {
        poi: { id: 'lawrenceburg-trailhead', name: 'Lawrenceburg Trailhead', category: 'trailhead', latitude: 39.08, longitude: -84.85, notability: 5, note: '' },
      }),
      fakeProjected('vevay', 208, 306, {
        poi: { id: 'vevay', name: 'Vevay', category: 'overlook', latitude: 39.08, longitude: -84.85, notability: 4, note: '' },
      }),
      fakeProjected('nearby-a', 214, 298, {
        poi: { id: 'nearby-a', name: 'Nearby A', category: 'parking', latitude: 39.08, longitude: -84.85, notability: 2, note: '' },
      }),
      fakeProjected('nearby-b', 196, 310, {
        poi: { id: 'nearby-b', name: 'Nearby B', category: 'water', latitude: 39.08, longitude: -84.85, notability: 2, note: '' },
      }),
    ];

    const laidOut = declutterMarkers(items);
    const labels = laidOut.filter((marker) => marker.kind === 'label');
    const clusters = laidOut.filter((marker) => marker.kind === 'cluster');

    expect(labels).toHaveLength(2);
    expect(labels.some((marker) => marker.showLeader)).toBe(true);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].clusterItems).toHaveLength(2);
    expect(Math.abs(labels[0].y - labels[1].y)).toBeGreaterThan(30);
  });

  it('hides behind-ridge markers when requested', () => {
    const items = [
      fakeProjected('visible', 120, 240, { visible: true }),
      fakeProjected('hidden', 260, 240, { visible: false }),
    ];
    expect(declutterMarkers(items, { hideBehindRidge: true })).toHaveLength(1);
    expect(declutterMarkers(items, { hideBehindRidge: false }).some((m) => m.kind === 'dot')).toBe(true);
  });
});

describe('adaptive smoothing', () => {
  it('holds steady through micro-tremor and tracks a real pan', () => {
    const filter = createHeadingFilter();
    let t = 0;
    let value = filter.filter(350, t);
    for (let i = 0; i < 8; i++) {
      t += 50;
      value = filter.filter(i % 2 === 0 ? 350.15 : 349.9, t);
    }
    expect(Math.abs(value - 350) < 0.4 || value > 349.5 || value < 0.5).toBe(true);

    for (let i = 0; i < 10; i++) {
      t += 50;
      value = filter.filter(20, t);
    }
    const delta = Math.min(Math.abs(value - 20), 360 - Math.abs(value - 20));
    expect(delta).toBeLessThan(6);
  });

  it('smooths scalar pitch without jumping to each sample', () => {
    const filter = new OneEuroFilter({ minCutoff: 1, beta: 0.02, deadband: 0.1 });
    const first = filter.filter(0, 0);
    const second = filter.filter(4, 50);
    expect(first).toBe(0);
    expect(second).toBeGreaterThan(0);
    expect(second).toBeLessThan(4);
  });
});

describe('elevation delta labeling', () => {
  it('states that the delta is relative to the hiker', () => {
    expect(formatElevationDelta(-82.6, 'imperial')).toContain('vs. you');
    expect(formatElevationDelta(-82.6, 'imperial')).toContain('−271 ft');
  });
});
