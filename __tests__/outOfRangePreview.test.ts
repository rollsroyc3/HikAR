import { packManager } from '../src/packs/PackManager';
import { distanceToBoundingBoxMeters } from '../src/geo/boundsDistance';
import {
  isOutOfPackRange,
  outOfRangeTitle,
  shouldShowOutOfRangeCard,
} from '../src/ar/outOfRange';
import {
  applyVirtualPreviewFix,
  defaultPreviewSpot,
  nextPreviewSpot,
  OUT_OF_RANGE_METERS,
  previewSpotsForPack,
} from '../src/ar/previewSpots';
import { projectNearbyPois } from '../src/ar/selectPois';
import { resolveElevation } from '../src/geo/dem';

const rrg = packManager.get('red-river-gorge');
const aurora = packManager.get('aurora-in-test');
const lexington = { latitude: 38.0406, longitude: -84.5037 };
const rrgInside = { latitude: 37.80, longitude: -83.64 };
const auroraInside = { latitude: 39.057, longitude: -84.901 };

describe('out-of-range pack distance', () => {
  it('returns 0 miles when the hiker is inside the active pack bounds', () => {
    expect(distanceToBoundingBoxMeters(rrgInside, rrg.manifest.boundingBox)).toBe(0);
    expect(distanceToBoundingBoxMeters(auroraInside, aurora.manifest.boundingBox)).toBe(0);
    expect(isOutOfPackRange(rrgInside, rrg.manifest.boundingBox)).toBe(false);
    expect(isOutOfPackRange(auroraInside, aurora.manifest.boundingBox)).toBe(false);
  });

  it('flags a GPS fix more than 20 miles from the pack box', () => {
    const meters = distanceToBoundingBoxMeters(lexington, rrg.manifest.boundingBox);
    expect(meters).toBeGreaterThan(OUT_OF_RANGE_METERS);
    expect(isOutOfPackRange(lexington, rrg.manifest.boundingBox)).toBe(true);
    expect(outOfRangeTitle(meters, rrg.manifest.name, 'imperial')).toMatch(
      /^You're \d+ mi from Red River Gorge$/,
    );
  });

  it('shows the card only on a live out-of-range camera view with no modal', () => {
    expect(
      shouldShowOutOfRangeCard({
        mapOpen: false,
        previewActive: false,
        cameraModalOpen: false,
        hasFix: true,
        outOfRange: true,
      }),
    ).toBe(true);
    expect(
      shouldShowOutOfRangeCard({
        mapOpen: false,
        previewActive: true,
        cameraModalOpen: false,
        hasFix: true,
        outOfRange: true,
      }),
    ).toBe(false);
    expect(
      shouldShowOutOfRangeCard({
        mapOpen: false,
        previewActive: false,
        cameraModalOpen: true,
        hasFix: true,
        outOfRange: true,
      }),
    ).toBe(false);
  });
});

describe('virtual AR preview spots', () => {
  it('resolves curated RRG and Aurora overlooks from pack POIs and DEM elevation', () => {
    const rrgSpots = previewSpotsForPack(rrg);
    expect(rrgSpots.map((spot) => spot.id)).toEqual(['natural-bridge', 'auxier-ridge']);
    expect(rrgSpots[0].name).toBe('Natural Bridge');
    expect(rrgSpots[1].name).toBe('Auxier Ridge Overlook');
    expect(rrgSpots[0].latitude).toBe(
      rrg.pois.find((poi) => poi.id === 'natural-bridge')?.latitude,
    );
    expect(rrgSpots[0].elevationMeters).toBeGreaterThan(200);

    const auroraSpots = previewSpotsForPack(aurora);
    expect(auroraSpots.map((spot) => spot.id)).toEqual(['hillforest', 'veraestau']);
    expect(defaultPreviewSpot(rrg)?.id).toBe('natural-bridge');
  });

  it('switches between the two curated preview spots', () => {
    expect(nextPreviewSpot(rrg, 'natural-bridge')?.id).toBe('auxier-ridge');
    expect(nextPreviewSpot(rrg, 'auxier-ridge')?.id).toBe('natural-bridge');
    expect(nextPreviewSpot(aurora, 'hillforest')?.id).toBe('veraestau');
  });

  it('overrides live GPS with the preview spot while keeping AR projection live', () => {
    const live = {
      latitude: lexington.latitude,
      longitude: lexington.longitude,
      accuracyMeters: 8,
      altitudeMeters: 300,
      timestamp: 1,
    };
    const spot = defaultPreviewSpot(rrg)!;
    const virtual = applyVirtualPreviewFix(live, spot)!;
    expect(virtual.latitude).toBe(spot.latitude);
    expect(virtual.longitude).toBe(spot.longitude);
    expect(virtual.altitudeMeters).toBe(spot.elevationMeters);
    expect(applyVirtualPreviewFix(live, null)).toEqual(live);

    const elevation = resolveElevation(rrg.dem, virtual, virtual.altitudeMeters);
    const projected = projectNearbyPois({
      user: virtual,
      userElevationM: elevation,
      headingDeg: 180,
      pitchDeg: 0,
      camera: {
        width: 390,
        height: 844,
        horizontalFovDeg: 66,
        verticalFovDeg: 110,
      },
      pois: rrg.pois,
      dem: rrg.dem,
      maxDistanceMeters: 12875,
      enabledCategories: new Set(rrg.pois.map((poi) => poi.category)),
      hideBehindRidge: false,
    });
    expect(projected.length).toBeGreaterThan(0);
    expect(projected.some((item) => item.distanceMeters < 8000)).toBe(true);
  });
});
