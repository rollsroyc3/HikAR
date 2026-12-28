import { resolveBackAction } from '../src/navigation/backAction';

const bare = {
  hasCompletedOnboarding: true,
  introOpen: false,
  settingsOpen: false,
  detailOpen: false,
  clusterOpen: false,
  alignOpen: false,
  calibrateOpen: false,
  mapOpen: false,
  mapSelectionOpen: false,
};

describe('Android back navigation', () => {
  it('closes the settings intro before any other layer', () => {
    expect(resolveBackAction({ ...bare, introOpen: true, settingsOpen: true })).toBe(
      'close-intro',
    );
  });

  it('keeps the mandatory first-run intro from being skipped', () => {
    expect(
      resolveBackAction({ ...bare, hasCompletedOnboarding: false, introOpen: false }),
    ).toBe('close-intro');
  });

  it('closes the topmost sheet in align, settings, detail, cluster order', () => {
    expect(resolveBackAction({ ...bare, alignOpen: true, settingsOpen: true })).toBe(
      'close-align',
    );
    expect(resolveBackAction({ ...bare, settingsOpen: true, detailOpen: true })).toBe(
      'close-settings',
    );
    expect(resolveBackAction({ ...bare, detailOpen: true, clusterOpen: true })).toBe(
      'close-detail',
    );
    expect(resolveBackAction({ ...bare, clusterOpen: true })).toBe('close-cluster');
  });

  it('clears a map selection before leaving map view', () => {
    expect(
      resolveBackAction({ ...bare, mapOpen: true, mapSelectionOpen: true }),
    ).toBe('clear-map-selection');
    expect(resolveBackAction({ ...bare, mapOpen: true })).toBe('close-map');
  });

  it('dismisses the unified map POI sheet before returning to camera', () => {
    expect(
      resolveBackAction({
        ...bare,
        mapOpen: true,
        mapSelectionOpen: true,
        detailOpen: false,
      }),
    ).toBe('clear-map-selection');
    expect(
      resolveBackAction({
        ...bare,
        mapOpen: true,
        mapSelectionOpen: false,
        detailOpen: false,
      }),
    ).toBe('close-map');
  });

  it('closes the offline map sheet before leaving map view', () => {
    expect(
      resolveBackAction({ ...bare, mapOpen: true, offlineMapOpen: true }),
    ).toBe('close-offline-map');
    expect(
      resolveBackAction({
        ...bare,
        mapOpen: true,
        offlineMapOpen: true,
        settingsOpen: true,
      }),
    ).toBe('close-settings');
  });

  it('closes map filters before leaving map view', () => {
    expect(
      resolveBackAction({ ...bare, mapOpen: true, settingsOpen: true }),
    ).toBe('close-settings');
    expect(resolveBackAction({ ...bare, mapOpen: true })).toBe('close-map');
  });

  it('exits Virtual AR Preview before leaving the camera view', () => {
    expect(resolveBackAction({ ...bare, previewOpen: true })).toBe('close-preview');
    expect(
      resolveBackAction({ ...bare, previewOpen: true, settingsOpen: true }),
    ).toBe('close-settings');
  });

  it('exits only from the bare camera view', () => {
    expect(resolveBackAction(bare)).toBe('exit');
  });
});
