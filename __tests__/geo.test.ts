import { headingDelta, normalizeHeading } from '../src/geo/angles';
import { bearingDegrees, distanceMeters } from '../src/geo/haversine';
import { pitchDegrees } from '../src/geo/pitch';
import { magneticToTrue } from '../src/geo/declination';
import { smoothHeading } from '../src/geo/smoothing';
import { createHeadingFilter, OneEuroFilter } from '../src/geo/oneEuro';
import {
  boxesIntersect,
  declutterMarkers,
  LABEL_ANCHOR_GAP,
  LABEL_GAP,
  LABEL_HEIGHT,
  LaidOutMarker,
  layoutArOverlay,
  markerBox,
  suppressBlockedLeaders,
} from '../src/ar/declutter';
import {
  edgeBoxesOverlap,
  edgeIndicatorBox,
  layoutEdgeIndicators,
  MAX_EDGE_INDICATORS_PER_SIDE,
} from '../src/ar/edgeIndicators';
import { edgeSideForDelta, projectToScreen } from '../src/geo/projection';
import {
  compassHeadingFromCounterClockwiseYaw,
  fuseUprightOrientation,
  Vec3,
} from '../src/geo/orientation';
import { buildCompassTapeTicks } from '../src/geo/compassTape';
import {
  elevationSlopeDirection,
  formatElevationDelta,
  formatSignedElevationDelta,
} from '../src/geo/units';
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
    expect(aurora.pois.length).toBe(47);
    expect(new Set(aurora.pois.map((poi) => poi.id)).size).toBe(47);
    expect(aurora.pois.some((poi) => poi.id === 'big-bone-lick')).toBe(false);
    expect(aurora.pois.some((poi) => poi.id === 'cobb-hill')).toBe(true);
    expect(aurora.pois.some((poi) => poi.id === 'hough-lake')).toBe(true);
    for (const poi of aurora.pois) {
      expect(poi.longitude).toBeGreaterThanOrEqual(aurora.manifest.boundingBox.west);
      expect(poi.longitude).toBeLessThanOrEqual(aurora.manifest.boundingBox.east);
      expect(poi.latitude).toBeGreaterThanOrEqual(aurora.manifest.boundingBox.south);
      expect(poi.latitude).toBeLessThanOrEqual(aurora.manifest.boundingBox.north);
      expect(poi.longitude).toBeGreaterThanOrEqual(aurora.dem.west);
      expect(poi.longitude).toBeLessThanOrEqual(aurora.dem.east);
      expect(poi.latitude).toBeGreaterThanOrEqual(aurora.dem.south);
      expect(poi.latitude).toBeLessThanOrEqual(aurora.dem.north);
    }
    expect(
      aurora.pois
        .filter((poi) => poi.category === 'business')
        .every((poi) => poi.layer === 'business'),
    ).toBe(true);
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
    signedDeltaDeg: 0,
    edgeSide: null,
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
    expect(labels.every((marker) => marker.showLeader)).toBe(true);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].clusterItems).toHaveLength(2);
    expect(Math.abs(labels[0].y - labels[1].y)).toBeGreaterThan(30);
    for (const label of labels) {
      expect(label.y + LABEL_HEIGHT / 2).toBeLessThanOrEqual(
        label.anchorY - LABEL_ANCHOR_GAP,
      );
    }
  });

  it('collapses a single overflow landmark into a +1 pill clear of stacked badges', () => {
    const items = [
      fakeProjected('hillforest', 200, 300, {
        poi: { id: 'hillforest', name: 'Hillforest', category: 'overlook', latitude: 39.08, longitude: -84.85, notability: 5, note: '' },
      }),
      fakeProjected('veraestau', 206, 306, {
        poi: { id: 'veraestau', name: 'Veraestau', category: 'overlook', latitude: 39.08, longitude: -84.85, notability: 4, note: '' },
      }),
      fakeProjected('overflow', 198, 298, {
        poi: { id: 'overflow', name: 'Overflow Ridge', category: 'trailhead', latitude: 39.08, longitude: -84.85, notability: 2, note: '' },
      }),
    ];

    const laidOut = declutterMarkers(items, { screenWidth: 390, screenHeight: 844 });
    const labels = laidOut.filter((marker) => marker.kind === 'label');
    const clusters = laidOut.filter((marker) => marker.kind === 'cluster');
    const dots = laidOut.filter((marker) => marker.kind === 'dot');

    expect(labels).toHaveLength(2);
    expect(dots).toHaveLength(0);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].clusterItems).toHaveLength(1);
    expect(clusters[0].clusterItems?.[0].poi.id).toBe('overflow');

    const highestLabelY = Math.min(...labels.map((marker) => marker.y));
    expect(clusters[0].y).toBeLessThan(highestLabelY);
    const highestLabel = labels.find((marker) => marker.y === highestLabelY)!;
    expect(markerBox(highestLabel).top - markerBox(clusters[0]).bottom).toBeGreaterThanOrEqual(
      LABEL_GAP,
    );
    expect(markerBox(highestLabel).bottom - markerBox(highestLabel).top).toBe(LABEL_HEIGHT);
    for (const label of labels) {
      expect(boxesIntersect(markerBox(label), markerBox(clusters[0]))).toBe(false);
    }
  });

  it('keeps a selected upper badge in place instead of swapping stacked labels', () => {
    const items = [
      fakeProjected('hillforest', 200, 300, {
        poi: { id: 'hillforest', name: 'Hillforest', category: 'overlook', latitude: 39.08, longitude: -84.85, notability: 5, note: '' },
      }),
      fakeProjected('veraestau', 206, 306, {
        poi: { id: 'veraestau', name: 'Veraestau', category: 'overlook', latitude: 39.08, longitude: -84.85, notability: 4, note: '' },
      }),
    ];

    const before = declutterMarkers(items, { screenWidth: 390, screenHeight: 844 });
    const after = declutterMarkers(items, {
      selectedId: 'veraestau',
      screenWidth: 390,
      screenHeight: 844,
    });
    const beforeHillforest = before.find((marker) => marker.id === 'hillforest')!;
    const beforeVeraestau = before.find((marker) => marker.id === 'veraestau')!;
    const afterHillforest = after.find((marker) => marker.id === 'hillforest')!;
    const afterVeraestau = after.find((marker) => marker.id === 'veraestau')!;

    expect(beforeHillforest.kind).toBe('label');
    expect(beforeVeraestau.kind).toBe('label');
    expect(afterHillforest.y + LABEL_HEIGHT / 2).toBeLessThanOrEqual(
      afterHillforest.anchorY - LABEL_ANCHOR_GAP,
    );
    expect(afterVeraestau.y + LABEL_HEIGHT / 2).toBeLessThanOrEqual(
      afterVeraestau.anchorY - LABEL_ANCHOR_GAP,
    );
    expect(boxesIntersect(markerBox(afterHillforest), markerBox(afterVeraestau))).toBe(
      false,
    );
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
  it('formats a signed imperial delta without vs. you copy', () => {
    expect(formatElevationDelta(-82.6, 'imperial')).toBe('−271 ft');
    expect(formatSignedElevationDelta(-82.6, 'imperial')).toBe('−271 ft');
    expect(formatElevationDelta(-82.6, 'imperial')).not.toContain('vs. you');
  });

  it('classifies up, down, and level slopes in imperial and metric', () => {
    expect(elevationSlopeDirection(105, 'metric')).toBe('up');
    expect(formatSignedElevationDelta(105, 'metric')).toBe('+105 m');
    expect(elevationSlopeDirection(-95, 'metric')).toBe('down');
    expect(formatSignedElevationDelta(-95, 'metric')).toBe('−95 m');
    expect(elevationSlopeDirection(1.2, 'metric')).toBe('level');
    expect(formatSignedElevationDelta(1.2, 'metric')).toBe('0 m');

    expect(elevationSlopeDirection(105, 'imperial')).toBe('up');
    expect(formatSignedElevationDelta(105.156, 'imperial')).toBe('+345 ft');
    expect(elevationSlopeDirection(-95.1, 'imperial')).toBe('down');
    expect(formatSignedElevationDelta(-95.1, 'imperial')).toBe('−312 ft');
    expect(elevationSlopeDirection(0.4, 'imperial')).toBe('level');
    expect(formatSignedElevationDelta(0, 'imperial')).toBe('0 ft');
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

function expoAndroidPortraitSample(headingDeg: number, pitchDeg = 0): {
  gravity: Vec3;
  magnetometer: Vec3;
} {
  const heading = (headingDeg * Math.PI) / 180;
  // Positive pitchDeg looks up. The constructed device frame uses the opposite
  // rotation sign, so negate here and keep the test API geographic.
  const pitch = (-pitchDeg * Math.PI) / 180;
  // Clockwise heading h, pitch up positive. Device axes in ENU.
  const right = { e: Math.cos(heading), n: -Math.sin(heading), u: 0 };
  const up = {
    e: Math.sin(heading) * Math.sin(pitch),
    n: Math.cos(heading) * Math.sin(pitch),
    u: Math.cos(pitch),
  };
  const back = {
    e: -Math.sin(heading) * Math.cos(pitch),
    n: -Math.cos(heading) * Math.cos(pitch),
    u: Math.sin(pitch),
  };
  const toDevice = (v: { e: number; n: number; u: number }): Vec3 => ({
    x: v.e * right.e + v.n * right.n + v.u * right.u,
    y: v.e * up.e + v.n * up.n + v.u * up.u,
    z: v.e * back.e + v.n * back.n + v.u * back.u,
  });
  const accelerometer = toDevice({ e: 0, n: 0, u: 9.81 });
  // Expo Android DeviceMotion publishes accelerometer - 2 * gravity ≈ -accelerometer at rest.
  return {
    gravity: { x: -accelerometer.x, y: -accelerometer.y, z: -accelerometer.z },
    magnetometer: toDevice({ e: 0, n: 20, u: -40 }),
  };
}

describe('compass heading rotation direction', () => {
  it('decreases heading when right-handed yaw alpha increases on a left turn', () => {
    const start = compassHeadingFromCounterClockwiseYaw(0);
    const turnedLeft = compassHeadingFromCounterClockwiseYaw((12 * Math.PI) / 180);
    expect(headingDelta(start, turnedLeft)).toBeLessThan(0);
  });

  it('increases fused heading when the phone turns right and decreases it when turning left', () => {
    const facing = expoAndroidPortraitSample(20);
    const turnedRight = expoAndroidPortraitSample(48);
    const turnedLeft = expoAndroidPortraitSample(352);
    const start = fuseUprightOrientation(facing.gravity, facing.magnetometer, 'android');
    const right = fuseUprightOrientation(turnedRight.gravity, turnedRight.magnetometer, 'android');
    const left = fuseUprightOrientation(turnedLeft.gravity, turnedLeft.magnetometer, 'android');
    expect(start?.magneticHeadingDeg).toBeCloseTo(20, 4);
    expect(headingDelta(start!.magneticHeadingDeg, right!.magneticHeadingDeg)).toBeGreaterThan(0);
    expect(headingDelta(start!.magneticHeadingDeg, left!.magneticHeadingDeg)).toBeLessThan(0);
  });

  it('reports positive pitch when the upright camera tilts up', () => {
    const level = expoAndroidPortraitSample(0, 0);
    const tiltedUp = expoAndroidPortraitSample(0, 18);
    const levelFused = fuseUprightOrientation(level.gravity, level.magnetometer, 'android');
    const upFused = fuseUprightOrientation(tiltedUp.gravity, tiltedUp.magnetometer, 'android');
    expect(levelFused?.pitchDeg).toBeCloseTo(0, 3);
    expect(upFused?.pitchDeg).toBeGreaterThan(10);
  });
});

describe('off-screen edge arrows', () => {
  const halfFov = camera.horizontalFovDeg / 2;

  it('puts a counter-clockwise POI on the left edge and a clockwise POI on the right edge', () => {
    expect(headingDelta(350, 310)).toBe(-40);
    expect(edgeSideForDelta(-40, halfFov)).toBe('left');
    expect(edgeSideForDelta(40, halfFov)).toBe('right');

    const left = projectToScreen(310, 0, 350, 0, camera);
    const right = projectToScreen(30, 0, 350, 0, camera);
    expect(left.signedDeltaDeg).toBeLessThan(-halfFov);
    expect(left.edgeSide).toBe('left');
    expect(left.onScreen).toBe(false);
    expect(right.signedDeltaDeg).toBeGreaterThan(halfFov);
    expect(right.edgeSide).toBe('right');
    expect(right.onScreen).toBe(false);
  });

  it('hands a left-edge arrow to an on-screen marker at the left FOV boundary', () => {
    const poiBearing = 310;
    let heading = 350;
    let sawArrow = false;
    let previous = projectToScreen(poiBearing, 0, heading, 0, camera);
    expect(previous.edgeSide).toBe('left');

    while (heading > 280) {
      heading -= 1;
      const next = projectToScreen(poiBearing, 0, heading, 0, camera);
      if (previous.edgeSide === 'left') {
        sawArrow = true;
        if (next.onScreen) {
          expect(next.edgeSide).toBeNull();
          expect(next.x).toBeLessThan(camera.width / 2);
          expect(Math.abs(next.signedDeltaDeg)).toBeLessThanOrEqual(halfFov);
          break;
        }
        expect(next.edgeSide).toBe('left');
        expect(next.onScreen).toBe(false);
      }
      previous = next;
    }

    expect(sawArrow).toBe(true);
    expect(projectToScreen(poiBearing, 0, heading, 0, camera).onScreen).toBe(true);
  });

  it('hands a right-edge arrow to an on-screen marker at the right FOV boundary', () => {
    const poiBearing = 40;
    let heading = 350;
    let sawArrow = false;
    let previous = projectToScreen(poiBearing, 0, heading, 0, camera);
    expect(previous.edgeSide).toBe('right');

    for (let step = 0; step < 90; step++) {
      heading = normalizeHeading(heading + 1);
      const next = projectToScreen(poiBearing, 0, heading, 0, camera);
      if (previous.edgeSide === 'right') {
        sawArrow = true;
        if (next.onScreen) {
          expect(next.edgeSide).toBeNull();
          expect(next.x).toBeGreaterThan(camera.width / 2);
          expect(Math.abs(next.signedDeltaDeg)).toBeLessThanOrEqual(halfFov);
          break;
        }
        expect(next.edgeSide).toBe('right');
        expect(next.onScreen).toBe(false);
      }
      previous = next;
    }

    expect(sawArrow).toBe(true);
    expect(projectToScreen(poiBearing, 0, heading, 0, camera).onScreen).toBe(true);
  });

  it('keeps a horizontally framed POI on screen even when pitch is outside the old vertical window', () => {
    const projected = projectToScreen(160, 40, 160, -20, camera);
    expect(projected.edgeSide).toBeNull();
    expect(projected.onScreen).toBe(true);
  });
});

describe('marker pan tracking', () => {
  it('moves a laid-out marker smoothly and monotonically as heading sweeps its bearing', () => {
    const bearing = 180;
    const xs: number[] = [];
    for (let heading = 210; heading >= 150; heading -= 2) {
      const screen = projectToScreen(bearing, 0, heading, 0, camera);
      if (!screen.onScreen) {
        continue;
      }
      const laidOut = declutterMarkers(
        [
          fakeProjected('sweep', screen.x, screen.y, {
            bearingDeg: bearing,
            onScreen: true,
          }),
        ],
        { screenWidth: camera.width, screenHeight: camera.height },
      );
      expect(laidOut).toHaveLength(1);
      expect(laidOut[0].x).toBeCloseTo(screen.x, 5);
      if (xs.length > 0) {
        const step = laidOut[0].x - xs[xs.length - 1];
        expect(step).toBeGreaterThan(0);
        expect(step).toBeLessThan(24);
      }
      xs.push(laidOut[0].x);
    }
    expect(xs.length).toBeGreaterThan(8);
    expect(xs[xs.length - 1] - xs[0]).toBeGreaterThan(camera.width * 0.6);
  });
});

describe('edge indicator layout', () => {
  it('caps each edge and keeps indicator boxes from overlapping', () => {
    const items = [
      fakeProjected('veraestau', -20, 300, {
        edgeSide: 'left',
        onScreen: false,
        distanceMeters: 900,
        poi: { id: 'veraestau', name: 'Veraestau', category: 'overlook', latitude: 39.1, longitude: -84.9, notability: 5, note: '' },
      }),
      fakeProjected('lesko', -18, 308, {
        edgeSide: 'left',
        onScreen: false,
        distanceMeters: 700,
        poi: { id: 'lesko', name: 'Lesko Park', category: 'trailhead', latitude: 39.1, longitude: -84.88, notability: 4, note: '' },
      }),
      fakeProjected('subway', -16, 304, {
        edgeSide: 'left',
        onScreen: false,
        distanceMeters: 500,
        poi: { id: 'subway', name: 'Subway Aurora', category: 'business', latitude: 39.1, longitude: -84.87, notability: 3, note: '' },
      }),
      fakeProjected('extra', -14, 312, {
        edgeSide: 'left',
        onScreen: false,
        distanceMeters: 1200,
        poi: { id: 'extra', name: 'Extra', category: 'parking', latitude: 39.1, longitude: -84.86, notability: 2, note: '' },
      }),
    ];
    const laidOut = layoutEdgeIndicators(items, 390, 844);
    expect(laidOut.length).toBeLessThanOrEqual(MAX_EDGE_INDICATORS_PER_SIDE);
    expect(laidOut.every((indicator) => indicator.side === 'left')).toBe(true);
    for (let i = 0; i < laidOut.length; i++) {
      for (let j = i + 1; j < laidOut.length; j++) {
        expect(edgeBoxesOverlap(edgeIndicatorBox(laidOut[i]), edgeIndicatorBox(laidOut[j]))).toBe(false);
        expect(Math.abs(laidOut[i].y - laidOut[j].y)).toBeGreaterThanOrEqual(44);
      }
    }
  });
});

describe('AR overlay merged clusters, chip spacing, and leaders', () => {
  it('lets on-screen markers keep true bearing x even when edge pills are visible', () => {
    const items = [
      fakeProjected('offscreen-left', -20, 280, {
        edgeSide: 'left',
        onScreen: false,
        distanceMeters: 7200,
      }),
      fakeProjected('offscreen-right', 410, 280, {
        edgeSide: 'right',
        onScreen: false,
        distanceMeters: 5400,
      }),
      fakeProjected('ridge-chip', 36, 300, { visible: false }),
      fakeProjected('label-near-edge', 70, 250, {
        poi: { id: 'label-near-edge', name: 'Hillforest', category: 'overlook', latitude: 39.08, longitude: -84.85, notability: 5, note: '' },
      }),
    ];
    const laidOut = declutterMarkers(items, { screenWidth: 390, screenHeight: 844 });
    expect(laidOut.find((marker) => marker.id === 'ridge-chip')?.x).toBe(36);
    expect(laidOut.find((marker) => marker.id === 'label-near-edge')?.x).toBe(70);
  });

  it('keeps an in-view badge from drawing over an occupied edge-pill slot while panning', () => {
    const items = [
      fakeProjected('raven-rock', -24, 300, {
        edgeSide: 'left',
        onScreen: false,
        distanceMeters: 1450,
        poi: {
          id: 'raven-rock',
          name: 'Raven Rock',
          category: 'overlook',
          latitude: 37.8,
          longitude: -83.6,
          notability: 5,
          note: '',
        },
      }),
      fakeProjected('indian-staircase', 72, 300, {
        poi: {
          id: 'indian-staircase',
          name: 'Indian Staircase',
          category: 'arch',
          latitude: 37.81,
          longitude: -83.61,
          notability: 5,
          note: '',
        },
      }),
      fakeProjected('center-badge', 200, 300, {
        poi: {
          id: 'center-badge',
          name: 'Center Badge',
          category: 'overlook',
          latitude: 37.82,
          longitude: -83.62,
          notability: 4,
          note: '',
        },
      }),
    ];
    const overlay = layoutArOverlay(items, { screenWidth: 390, screenHeight: 844 });
    expect(overlay.edges.some((edge) => edge.item.poi.id === 'raven-rock')).toBe(true);
    expect(overlay.markers.find((marker) => marker.id === 'center-badge')?.x).toBe(200);
    for (const marker of overlay.markers) {
      for (const edge of overlay.edges) {
        expect(boxesIntersect(markerBox(marker), edgeIndicatorBox(edge))).toBe(false);
      }
    }
    const staircase = overlay.markers.find((marker) => marker.id === 'indian-staircase');
    const staircaseEdge = overlay.edges.find((edge) => edge.item.poi.id === 'indian-staircase');
    expect(Boolean(staircase) || Boolean(staircaseEdge)).toBe(true);
  });

  it('merges adjacent +N overflow pills into one cluster', () => {
    const items = [
      fakeProjected('hillforest', 200, 300, {
        poi: { id: 'hillforest', name: 'Hillforest', category: 'overlook', latitude: 39.08, longitude: -84.85, notability: 5, note: '' },
      }),
      fakeProjected('veraestau', 206, 306, {
        poi: { id: 'veraestau', name: 'Veraestau', category: 'overlook', latitude: 39.08, longitude: -84.85, notability: 4, note: '' },
      }),
      fakeProjected('overflow', 198, 298, {
        poi: { id: 'overflow', name: 'Overflow Ridge', category: 'trailhead', latitude: 39.08, longitude: -84.85, notability: 2, note: '' },
      }),
      ...['c1', 'c2', 'c3', 'c4', 'c5'].map((id, index) =>
        fakeProjected(id, 188 + index * 4, 340, { visible: false }),
      ),
    ];
    const laidOut = declutterMarkers(items, { screenWidth: 390, screenHeight: 844 });
    const clusters = laidOut.filter((marker) => marker.kind === 'cluster');
    expect(clusters).toHaveLength(1);
    expect(clusters[0].clusterItems?.length).toBeGreaterThan(1);
    const labels = laidOut.filter((marker) => marker.kind === 'label');
    const chips = laidOut.filter((marker) => marker.kind === 'dot');
    for (const other of [...labels, ...chips]) {
      expect(boxesIntersect(markerBox(clusters[0]), markerBox(other))).toBe(false);
    }
  });

  it('keeps behind-ridge chips from colliding and folds overflow into +N', () => {
    const items = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id, index) =>
      fakeProjected(id, 170 + index * 10, 320 + (index % 2) * 6, { visible: false }),
    );
    const laidOut = declutterMarkers(items, { screenWidth: 390, screenHeight: 844 });
    const chips = laidOut.filter((marker) => marker.kind === 'dot');
    const clusters = laidOut.filter((marker) => marker.kind === 'cluster');
    expect(chips.length).toBeLessThanOrEqual(3);
    expect(clusters.length).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < chips.length; i++) {
      for (let j = i + 1; j < chips.length; j++) {
        expect(boxesIntersect(markerBox(chips[i]), markerBox(chips[j]))).toBe(false);
      }
      for (const cluster of clusters) {
        expect(boxesIntersect(markerBox(chips[i]), markerBox(cluster))).toBe(false);
      }
    }
  });

  it('always draws a downward leader from each label to its anchor', () => {
    const items = [
      fakeProjected('open-label', 240, 520, {
        poi: { id: 'open-label', name: 'Open Label', category: 'trailhead', latitude: 39.08, longitude: -84.85, notability: 4, note: '' },
      }),
      fakeProjected('raised-label', 250, 120, {
        poi: { id: 'raised-label', name: 'Raised Label', category: 'trailhead', latitude: 39.08, longitude: -84.85, notability: 3, note: '' },
      }),
      fakeProjected('chip', 250, 600, { visible: false }),
    ];
    const laidOut = declutterMarkers(items, { screenWidth: 390, screenHeight: 844 });
    expect(laidOut.filter((marker) => marker.kind !== 'label').every((marker) => !marker.showLeader)).toBe(
      true,
    );
    for (const label of laidOut.filter((marker) => marker.kind === 'label')) {
      expect(label.showLeader).toBe(true);
      expect(label.y + LABEL_HEIGHT / 2).toBeLessThanOrEqual(
        label.anchorY - LABEL_ANCHOR_GAP,
      );
      expect(label.x).toBeCloseTo(label.anchorX, 5);
    }
  });
});

describe('behind-ridge chip stacks', () => {
  it('collapses a tight chip tower into a bounded stack and a +N pill', () => {
    const items = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, index) =>
      fakeProjected(id, 180 + index, 320, { visible: false }),
    );
    const laidOut = declutterMarkers(items, { screenWidth: 390, screenHeight: 844 });
    const chips = laidOut.filter((marker) => marker.kind === 'dot');
    const clusters = laidOut.filter((marker) => marker.kind === 'cluster');
    expect(chips.length).toBeLessThanOrEqual(3);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].clusterItems?.length).toBe(items.length - chips.length);
    const ys = chips.map((chip) => chip.y).sort((a, b) => a - b);
    if (ys.length >= 2) {
      expect(ys[ys.length - 1] - ys[0]).toBeLessThanOrEqual(3 * 34);
    }
  });
});

describe('leader anchor occlusion', () => {
  const label = (
    id: string,
    x: number,
    y: number,
    anchorX: number,
    anchorY: number,
    showLeader: boolean,
  ): LaidOutMarker => ({
    id,
    kind: 'label',
    anchorX,
    anchorY,
    x,
    y,
    showLeader,
  });

  it('suppresses a leader whose anchor sits inside another badge and keeps an open leader', () => {
    const hillforest = label('hillforest', 200, 300, 200, 300, false);
    const blocked = label('veraestau', 200, 248, 200, 300, true);
    const open = label('open-ridge', 80, 180, 80, 240, true);

    const laidOut = suppressBlockedLeaders([hillforest, blocked, open]);

    expect(laidOut.find((marker) => marker.id === 'veraestau')?.showLeader).toBe(false);
    expect(laidOut.find((marker) => marker.id === 'open-ridge')?.showLeader).toBe(true);
    expect(laidOut.find((marker) => marker.id === 'hillforest')?.showLeader).toBe(false);
  });

  it('suppresses a leader whose anchor sits within 4 px of another badge', () => {
    const hillforest = label('hillforest', 200, 300, 200, 300, false);
    const box = markerBox(hillforest);
    const near = label('veraestau', 200, 248, box.right + 3, 300, true);

    expect(suppressBlockedLeaders([hillforest, near])[1].showLeader).toBe(false);
  });
});

describe('above-anchor label slots', () => {
  const assertAbove = (markers: ReturnType<typeof declutterMarkers>) => {
    for (const label of markers.filter((marker) => marker.kind === 'label')) {
      expect(label.y + LABEL_HEIGHT / 2).toBeLessThanOrEqual(
        label.anchorY - LABEL_ANCHOR_GAP + 0.01,
      );
      expect(label.showLeader).toBe(true);
      expect(label.y).toBeLessThan(label.anchorY);
    }
  };

  it('keeps crowded, edge-hit, top-clamped, and expanded labels above their anchors', () => {
    const crowded = declutterMarkers(
      [
        fakeProjected('a', 200, 300, {
          poi: { id: 'a', name: 'A', category: 'overlook', latitude: 37.8, longitude: -83.6, notability: 5, note: '' },
        }),
        fakeProjected('b', 206, 304, {
          poi: { id: 'b', name: 'B', category: 'overlook', latitude: 37.8, longitude: -83.6, notability: 4, note: '' },
        }),
        fakeProjected('c', 198, 298, {
          poi: { id: 'c', name: 'C', category: 'trailhead', latitude: 37.8, longitude: -83.6, notability: 2, note: '' },
        }),
      ],
      { screenWidth: 390, screenHeight: 844 },
    );
    assertAbove(crowded);
    const labels = crowded.filter((marker) => marker.kind === 'label');
    const cluster = crowded.find((marker) => marker.kind === 'cluster');
    if (cluster && labels.length > 0) {
      expect(cluster.y).toBeLessThan(Math.min(...labels.map((label) => label.y)));
    }

    const edgeHit = layoutArOverlay(
      [
        fakeProjected('raven-rock', -24, 300, {
          edgeSide: 'left',
          onScreen: false,
          distanceMeters: 1450,
        }),
        fakeProjected('indian-staircase', 72, 300, {
          poi: { id: 'indian-staircase', name: 'Indian Staircase', category: 'arch', latitude: 37.81, longitude: -83.61, notability: 5, note: '' },
        }),
      ],
      { screenWidth: 390, screenHeight: 844 },
    );
    assertAbove(edgeHit.markers);

    const top = declutterMarkers(
      [
        fakeProjected('high-a', 180, 70, {
          poi: { id: 'high-a', name: 'High A', category: 'overlook', latitude: 37.8, longitude: -83.6, notability: 5, note: '' },
        }),
        fakeProjected('high-b', 186, 74, {
          poi: { id: 'high-b', name: 'High B', category: 'overlook', latitude: 37.8, longitude: -83.6, notability: 3, note: '' },
        }),
      ],
      { screenWidth: 390, screenHeight: 844 },
    );
    assertAbove(top);

    const expandedId = crowded.find((marker) => marker.kind === 'cluster')?.id;
    const expanded = declutterMarkers(
      [
        fakeProjected('a', 200, 300, {
          poi: { id: 'a', name: 'A', category: 'overlook', latitude: 37.8, longitude: -83.6, notability: 5, note: '' },
        }),
        fakeProjected('b', 206, 304, {
          poi: { id: 'b', name: 'B', category: 'overlook', latitude: 37.8, longitude: -83.6, notability: 4, note: '' },
        }),
        fakeProjected('c', 198, 298, {
          poi: { id: 'c', name: 'C', category: 'trailhead', latitude: 37.8, longitude: -83.6, notability: 2, note: '' },
        }),
      ],
      {
        screenWidth: 390,
        screenHeight: 844,
        expandedClusterId: expandedId,
      },
    );
    assertAbove(expanded);
  });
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
