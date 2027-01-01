import {
  isCameraOverlayModalOpen,
  isCameraPreviewActive,
  isOrientationLive,
  pickLiveOrFrozen,
  shouldRunArWork,
} from '../src/sensors/cameraPause';
import { OneEuroFilter } from '../src/geo/oneEuro';

const liveCamera = {
  hasCompletedOnboarding: true,
  introOpen: false,
  settingsOpen: false,
  detailOpen: false,
  clusterOpen: false,
  alignOpen: false,
  calibrateOpen: false,
  mapOpen: false,
};

describe('camera overlay pause state', () => {
  it('keeps the bare camera view live', () => {
    expect(isCameraOverlayModalOpen(liveCamera)).toBe(false);
    expect(isCameraPreviewActive(liveCamera)).toBe(true);
    expect(isOrientationLive(liveCamera)).toBe(true);
  });

  it('pauses camera and orientation for Filters, POI detail, clusters, and onboarding', () => {
    expect(isCameraOverlayModalOpen({ ...liveCamera, settingsOpen: true })).toBe(true);
    expect(isCameraOverlayModalOpen({ ...liveCamera, detailOpen: true })).toBe(true);
    expect(isCameraOverlayModalOpen({ ...liveCamera, clusterOpen: true })).toBe(true);
    expect(isCameraOverlayModalOpen({ ...liveCamera, introOpen: true })).toBe(true);
    expect(
      isCameraOverlayModalOpen({ ...liveCamera, hasCompletedOnboarding: false }),
    ).toBe(true);

    expect(isCameraPreviewActive({ ...liveCamera, settingsOpen: true })).toBe(false);
    expect(isOrientationLive({ ...liveCamera, detailOpen: true })).toBe(false);
    expect(isOrientationLive({ ...liveCamera, introOpen: true })).toBe(false);
  });

  it('keeps the calibrate compass sheet live so accuracy can recover', () => {
    const calibrating = { ...liveCamera, calibrateOpen: true };
    expect(isCameraOverlayModalOpen(calibrating)).toBe(false);
    expect(isOrientationLive(calibrating)).toBe(true);
  });

  it('keeps Tap-to-Align live so the hiker can pan onto a landmark', () => {
    const aligning = { ...liveCamera, alignOpen: true };
    expect(isCameraOverlayModalOpen(aligning)).toBe(false);
    expect(isCameraPreviewActive(aligning)).toBe(true);
    expect(isOrientationLive(aligning)).toBe(true);
  });

  it('keeps Map compass and view-cone heading live, including map sheets', () => {
    const map = { ...liveCamera, mapOpen: true };
    expect(isCameraPreviewActive(map)).toBe(false);
    expect(isOrientationLive(map)).toBe(true);
    expect(isCameraOverlayModalOpen(map)).toBe(false);

    const mapFilters = { ...map, settingsOpen: true };
    expect(isOrientationLive(mapFilters)).toBe(true);
    expect(isCameraPreviewActive(mapFilters)).toBe(false);

    const mapDetail = { ...map, detailOpen: true };
    expect(isOrientationLive(mapDetail)).toBe(true);
    expect(shouldRunArWork(map)).toBe(false);
    expect(shouldRunArWork(liveCamera)).toBe(true);
    expect(shouldRunArWork({ ...liveCamera, settingsOpen: true })).toBe(false);
    expect(shouldRunArWork({ ...liveCamera, calibrateOpen: true })).toBe(false);
  });

  it('holds the frozen overlay snapshot while paused and returns live values after resume', () => {
    expect(pickLiveOrFrozen(true, 210, 196)).toBe(196);
    expect(pickLiveOrFrozen(false, 210, 196)).toBe(210);
  });
});

describe('orientation pause resume', () => {
  it('snaps to the first sample after a pause reset instead of easing from stale filter state', () => {
    const filter = new OneEuroFilter({ minCutoff: 0.4, beta: 0.02, deadband: 0.4 }, true);
    expect(filter.filter(10, 1000)).toBe(10);
    const lagged = filter.filter(80, 1050);
    expect(lagged).toBeGreaterThan(10);
    expect(lagged).toBeLessThan(80);

    filter.reset();
    expect(filter.filter(80, 2000)).toBe(80);
  });
});
