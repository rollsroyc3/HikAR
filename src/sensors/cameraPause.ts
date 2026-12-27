export interface CameraOverlayState {
  hasCompletedOnboarding: boolean;
  introOpen: boolean;
  settingsOpen: boolean;
  detailOpen: boolean;
  clusterOpen: boolean;
  alignOpen: boolean;
  calibrateOpen: boolean;
  mapOpen: boolean;
}

/**
 * True when a camera-view modal or sheet should freeze the live preview.
 * Tap-to-Align stays live so the hiker can pan onto a landmark. Map view is
 * not a camera overlay, so its compass and view cone keep updating.
 */
export function isCameraOverlayModalOpen(state: CameraOverlayState): boolean {
  if (!state.hasCompletedOnboarding || state.introOpen) {
    return true;
  }
  if (state.mapOpen || state.alignOpen || state.calibrateOpen) {
    return false;
  }
  return state.settingsOpen || state.detailOpen || state.clusterOpen;
}

export function isCameraPreviewActive(state: CameraOverlayState): boolean {
  return !state.mapOpen && !isCameraOverlayModalOpen(state);
}

export function isOrientationLive(state: CameraOverlayState): boolean {
  if (state.mapOpen) {
    return true;
  }
  return !isCameraOverlayModalOpen(state);
}

export function pickLiveOrFrozen<T>(paused: boolean, live: T, frozen: T): T {
  return paused ? frozen : live;
}
