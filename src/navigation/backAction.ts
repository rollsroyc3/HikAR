export type BackAction =
  | 'close-intro'
  | 'close-align'
  | 'close-calibrate'
  | 'close-settings'
  | 'close-detail'
  | 'close-cluster'
  | 'close-preview'
  | 'close-offline-map'
  | 'clear-map-selection'
  | 'close-map'
  | 'exit';

export interface BackNavigationState {
  hasCompletedOnboarding: boolean;
  introOpen: boolean;
  settingsOpen: boolean;
  detailOpen: boolean;
  clusterOpen: boolean;
  alignOpen: boolean;
  calibrateOpen: boolean;
  mapOpen: boolean;
  mapSelectionOpen: boolean;
  offlineMapOpen?: boolean;
  previewOpen?: boolean;
}

export function resolveBackAction(state: BackNavigationState): BackAction {
  if (state.introOpen && state.hasCompletedOnboarding) {
    return 'close-intro';
  }
  if (!state.hasCompletedOnboarding) {
    return 'close-intro';
  }
  if (state.alignOpen) {
    return 'close-align';
  }
  if (state.calibrateOpen) {
    return 'close-calibrate';
  }
  if (state.settingsOpen) {
    return 'close-settings';
  }
  if (state.detailOpen) {
    return 'close-detail';
  }
  if (state.clusterOpen) {
    return 'close-cluster';
  }
  if (state.previewOpen && !state.mapOpen) {
    return 'close-preview';
  }
  if (state.mapOpen && state.offlineMapOpen) {
    return 'close-offline-map';
  }
  if (state.mapOpen && state.mapSelectionOpen) {
    return 'clear-map-selection';
  }
  if (state.mapOpen) {
    return 'close-map';
  }
  return 'exit';
}

export function backActionConsumesPress(action: BackAction): boolean {
  return action !== 'exit';
}
