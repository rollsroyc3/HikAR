import { headingDelta, normalizeHeading } from '../src/geo/angles';
import { bearingDegrees, distanceMeters } from '../src/geo/haversine';
import { pitchDegrees } from '../src/geo/pitch';
import { magneticToTrue } from '../src/geo/declination';
import { smoothHeading } from '../src/geo/smoothing';
import { createHeadingFilter, OneEuroFilter } from '../src/geo/oneEuro';
import { boxesIntersect, declutterMarkers, markerBox } from '../src/ar/declutter';
import { projectToScreen } from '../src/geo/projection';
import { buildCompassTapeTicks } from '../src/geo/compassTape';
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

  it('keeps 28px behind-ridge chips from overlapping', () => {
    const items = [
      fakeProjected('ridge-a', 180, 320, { visible: false }),
      fakeProjected('ridge-b', 186, 324, { visible: false }),
      fakeProjected('ridge-c', 174, 318, { visible: false }),
    ];
    const laidOut = declutterMarkers(items, { screenWidth: 390, screenHeight: 844 });
    const chips = laidOut.filter((marker) => marker.kind === 'dot');
    expect(chips).toHaveLength(3);
    for (const chip of chips) {
      const box = markerBox(chip);
      expect(box.right - box.left).toBe(28);
      expect(box.bottom - box.top).toBe(28);
    }
    for (let i = 0; i < chips.length; i++) {
      for (let j = i + 1; j < chips.length; j++) {
        expect(boxesIntersect(markerBox(chips[i]), markerBox(chips[j]))).toBe(false);
      }
    }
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

const camera = {
  width: 390,
  height: 844,
  horizontalFovDeg: 66,
  verticalFovDeg: 110,
};

describe('AR projection signs', () => {
  it('moves a stationary POI left on screen when heading increases', () => {
    const before = projectToScreen(160, 0, 150, 0, camera);
    const after = projectToScreen(160, 0, 170, 0, camera);
    expect(before.x).toBeGreaterThan(camera.width / 2);
    expect(after.x).toBeLessThan(camera.width / 2);
    expect(after.x).toBeLessThan(before.x);
  });

  it('moves a fixed POI downward on screen when the phone tilts up', () => {
    const level = projectToScreen(160, 0, 160, 0, camera);
    const tiltedUp = projectToScreen(160, 0, 160, 12, camera);
    expect(tiltedUp.y).toBeGreaterThan(level.y);
  });

  it('places an aligned landmark at screen center', () => {
    const offset = headingOffsetToAlign(150, 160);
    const aligned = applyHeadingOffset(150, offset);
    const projected = projectToScreen(160, 0, aligned, 0, camera);
    expect(projected.x).toBeCloseTo(camera.width / 2, 5);
  });
});

describe('compass tape ticks', () => {
  it.each([0, 180, 359.6, 360])(
    'stays continuous and non-empty at heading %s',
    (heading) => {
      const ticks = buildCompassTapeTicks(heading);
      expect(ticks).toHaveLength(9);
      expect(ticks.every((tick) => tick.label.length > 0)).toBe(true);
      expect(ticks[4].center).toBe(true);
      expect(ticks[4].label.length).toBeGreaterThan(0);
    },
  );
});

describe('edge-clamped decluttering', () => {
  it('does not leave overlapping label boxes near the left screen edge', () => {
    const items = [
      fakeProjected('aurora', -40, 300, {
        poi: { id: 'aurora', name: 'Aurora, Indiana', category: 'business', latitude: 39.05, longitude: -84.9, notability: 4, note: '' },
      }),
      fakeProjected('greendale', -28, 308, {
        poi: { id: 'greendale', name: 'Greendale', category: 'trailhead', latitude: 39.12, longitude: -84.85, notability: 3, note: '' },
      }),
      fakeProjected('lawrenceburg', -12, 296, {
        poi: { id: 'lawrenceburg', name: 'Lawrenceburg', category: 'trailhead', latitude: 39.09, longitude: -84.85, notability: 3, note: '' },
      }),
    ].map((item) => ({ ...item, onScreen: true }));

    const laidOut = declutterMarkers(items, { screenWidth: 390, screenHeight: 844 });
    const labels = laidOut.filter((marker) => marker.kind === 'label' || marker.kind === 'cluster');
    for (let i = 0; i < labels.length; i++) {
      for (let j = i + 1; j < labels.length; j++) {
        expect(boxesIntersect(markerBox(labels[i]), markerBox(labels[j]))).toBe(false);
      }
    }
  });
});
