import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
} from '../src/storage/settings';

describe('onboarding persistence', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('defaults fresh installs to incomplete onboarding', async () => {
    expect(DEFAULT_SETTINGS.hasCompletedOnboarding).toBe(false);
    expect((await loadSettings()).hasCompletedOnboarding).toBe(false);
  });

  it('persists completion and restores it on the next launch', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, hasCompletedOnboarding: true });
    expect((await loadSettings()).hasCompletedOnboarding).toBe(true);
  });

  it('does not force onboarding onto installs that already saved settings', async () => {
    const { hasCompletedOnboarding: _ignored, ...legacy } = DEFAULT_SETTINGS;
    await AsyncStorage.setItem('hikar.settings.v1', JSON.stringify(legacy));
    expect((await loadSettings()).hasCompletedOnboarding).toBe(true);
  });
});
