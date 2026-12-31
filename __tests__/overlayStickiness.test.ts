import { headingDelta } from '../src/geo/angles';
import {
  edgeSideForDelta,
  projectToScreen,
  stabilizeEdgeSide,
} from '../src/geo/projection';
import { layoutEdgeIndicators } from '../src/ar/edgeIndicators';
import { layoutArOverlay, LaidOutMarker } from '../src/ar/declutter';
import { stabilizeLabelSlots, StickySlot } from '../src/ar/labelStickiness';
import { ProjectedPoi } from '../src/types';

const portrait = {
  width: 390,
  height: 844,
  horizontalFovDeg: 66,
  verticalFovDeg: 110,
};
const landscape = {
  width: 844,
  height: 390,
  horizontalFovDeg: 66,
  verticalFovDeg: 40,
};

function fakeProjected(
  id: string,
  x: number,
  y: number,
  extras: Partial<ProjectedPoi> = {},
): ProjectedPoi {
  return {
    distanceMeters: extras.distanceMeters ?? 800,
    bearingDeg: extras.bearingDeg ?? 40,
    pitchDeg: 0,
    elevationMeters: 150,
    elevationDeltaMeters: -20,
    visible: extras.visible ?? true,
    onScreen: extras.onScreen ?? true,
    x,
    y,
    signedDeltaDeg: extras.signedDeltaDeg ?? 0,
    edgeSide: extras.edgeSide ?? null,
    edgeAngleDeg: 0,
    ...extras,
    poi: extras.poi ?? {
      id,
      name: id,
      category: 'overlook',
      latitude: 37.8,
      longitude: -83.6,
      notability: 4,
      note: '',
    },
  };
}

describe('edge-side hysteresis', () => {
  it('flips a behind-camera pill from right to left when heading crosses 180°', () => {
    const bearing = 193;
    const before = projectToScreen(bearing, 0, 14, 0, landscape);
    const after = projectToScreen(bearing, 0, 7, 0, landscape);
    expect(headingDelta(14, bearing)).toBeGreaterThan(170);
    expect(before.edgeSide).toBe('right');
    expect(after.edgeSide).toBe('left');
  });

  it('keeps the previous side inside a 10° dead-band around the behind point', () => {
    const halfFov = landscape.horizontalFovDeg / 2;
    expect(stabilizeEdgeSide(179, halfFov, 'right')).toBe('right');
    expect(stabilizeEdgeSide(-174, halfFov, 'right')).toBe('right');
    expect(stabilizeEdgeSide(-165, halfFov, 'right')).toBe('left');
    expect(edgeSideForDelta(-40, halfFov)).toBe('left');
  });

  it('uses the same left/right rule in landscape as in portrait', () => {
    expect(projectToScreen(340, 0, 20, 0, landscape).edgeSide).toBe('left');
    expect(projectToScreen(60, 0, 20, 0, landscape).edgeSide).toBe('right');
    expect(projectToScreen(20, 0, 20, 0, landscape).onScreen).toBe(true);
    expect(projectToScreen(340, 0, 20, 0, portrait).edgeSide).toBe('left');
  });

  it('keeps previously shown edge pills when a flipped landmark arrives on a full side', () => {
    const left = ['near-a', 'near-b', 'near-c'].map((id, index) =>
      fakeProjected(id, -20, 220 + index * 40, {
        edgeSide: 'left',
        onScreen: false,
        signedDeltaDeg: -80 - index,
        distanceMeters: 900 + index * 100,
        poi: {
          id,
          name: id,
          category: 'overlook',
          latitude: 37.8,
          longitude: -83.6,
          notability: 3,
          note: '',
        },
      }),
    );
    const first = layoutEdgeIndicators(left, 844, 390);
    expect(first).toHaveLength(3);
    const flipped = fakeProjected('behind', 900, 200, {
      edgeSide: 'left',
      onScreen: false,
      signedDeltaDeg: -174,
      distanceMeters: 5950,
      poi: {
        id: 'behind',
        name: 'Behind',
        category: 'overlook',
        latitude: 37.8,
        longitude: -83.6,
        notability: 5,
        note: '',
      },
    });
    const next = layoutEdgeIndicators([...left, flipped], 844, 390, first);
    expect(next.map((indicator) => indicator.item.poi.id).sort()).toEqual(
      first.map((indicator) => indicator.item.poi.id).sort(),
    );
  });
});

describe('label placement stickiness', () => {
  it('keeps a label below its anchor across a small pan when that slot is still clear', () => {
    const firstItems = [
      fakeProjected('raven-rock', 420, 180, {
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
    ];
    const first = layoutArOverlay(firstItems, {
      screenWidth: 844,
      screenHeight: 390,
    });
    const placedBelow: LaidOutMarker = {
      ...first.markers[0],
      y: first.markers[0].anchorY + 62,
      showLeader: true,
    };
    const previous = new Map<string, StickySlot>([
      [
        'raven-rock',
        {
          offsetX: 0,
          offsetY: 62,
          showLeader: true,
          invalidSinceMs: null,
        },
      ],
    ]);
    const panned = layoutArOverlay(
      [
        fakeProjected('raven-rock', 448, 182, {
          poi: firstItems[0].poi,
        }),
      ],
      { screenWidth: 844, screenHeight: 390 },
    );
    const sticky = stabilizeLabelSlots(
      panned.markers,
      panned.edges,
      previous,
      1_000,
      390,
    );
    const label = sticky.markers.find((marker) => marker.id === 'raven-rock');
    expect(label?.y).toBeCloseTo((label?.anchorY ?? 0) + 62, 5);
    expect(label?.showLeader).toBe(true);
    expect(placedBelow.y).toBeGreaterThan(placedBelow.anchorY);
  });

  it('moves a sticky slot only after a real collision lasts past the hold window', () => {
    const markers: LaidOutMarker[] = [
      {
        id: 'raven-rock',
        kind: 'label',
        item: fakeProjected('raven-rock', 400, 180),
        anchorX: 400,
        anchorY: 180,
        x: 400,
        y: 180,
        showLeader: false,
      },
      {
        id: 'blocker',
        kind: 'label',
        item: fakeProjected('blocker', 400, 242),
        anchorX: 400,
        anchorY: 242,
        x: 400,
        y: 242,
        showLeader: false,
      },
    ];
    const previous = new Map<string, StickySlot>([
      [
        'raven-rock',
        { offsetX: 0, offsetY: 62, showLeader: true, invalidSinceMs: null },
      ],
      [
        'blocker',
        { offsetX: 0, offsetY: 0, showLeader: false, invalidSinceMs: null },
      ],
    ]);
    const held = stabilizeLabelSlots(markers, [], previous, 1_000, 390);
    expect(held.markers.find((marker) => marker.id === 'raven-rock')?.y).toBe(242);
    const released = stabilizeLabelSlots(
      markers,
      [],
      held.slots,
      1_000 + 180,
      390,
    );
    expect(released.markers.find((marker) => marker.id === 'raven-rock')?.y).toBe(180);
  });
});
