import { buildPackBoundsGeoJson } from '../src/map/packBoundsGeoJson';
import { paddedOfflineBounds } from '../src/map/offlineBounds';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '../src/storage/settings';
import AsyncStorage from '@react-native-async-storage/async-storage';
import rrgManifest from '../src/packs/rrg/manifest.json';
import rrgPois from '../src/packs/rrg/pois.json';
import rrgDem from '../src/packs/rrg/dem.json';
import rrgMap from '../src/packs/rrg/map.json';
import { ParkPack } from '../src/types';

describe('pack bounds GeoJSON', () => {
  it('builds a closed polygon from a bounding box', () => {
    const geojson = buildPackBoundsGeoJson({
      west: -83.86,
      south: 37.7,
      east: -83.52,
      north: 37.88,
    });
    const ring = geojson.features[0].geometry.coordinates[0];
    expect(ring).toHaveLength(5);
    expect(ring[0]).toEqual([-83.86, 37.7]);
    expect(ring[4]).toEqual(ring[0]);
    expect(ring[2]).toEqual([-83.52, 37.88]);
  });

  it('uses the same padded offline bounds helper as the topo cache', () => {
    const pack = {
      manifest: rrgManifest,
      pois: rrgPois,
      dem: rrgDem,
      map: rrgMap,
    } as unknown as ParkPack;
    const padded = paddedOfflineBounds(pack);
    const ring = buildPackBoundsGeoJson(padded).features[0].geometry.coordinates[0];
    expect(ring[0]).toEqual([padded[0], padded[1]]);
    expect(ring[2]).toEqual([padded[2], padded[3]]);
  });
});

describe('show pack bounds setting', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('defaults off and persists only while developer mode is on', async () => {
    expect(DEFAULT_SETTINGS.showPackBounds).toBe(false);
    await saveSettings({
      ...DEFAULT_SETTINGS,
      developerMode: true,
      showPackBounds: true,
    });
    expect((await loadSettings()).showPackBounds).toBe(true);

    await AsyncStorage.setItem(
      'hikar.settings.v1',
      JSON.stringify({ ...DEFAULT_SETTINGS, developerMode: false, showPackBounds: true }),
    );
    expect((await loadSettings()).showPackBounds).toBe(false);
  });
});

describe('sun and moon path setting', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('defaults off and persists only while developer mode is on', async () => {
    expect(DEFAULT_SETTINGS.showSunMoonPath).toBe(false);
    await saveSettings({
      ...DEFAULT_SETTINGS,
      developerMode: true,
      showSunMoonPath: true,
    });
    expect((await loadSettings()).showSunMoonPath).toBe(true);

    await AsyncStorage.setItem(
      'hikar.settings.v1',
      JSON.stringify({ ...DEFAULT_SETTINGS, developerMode: false, showSunMoonPath: true }),
    );
    expect((await loadSettings()).showSunMoonPath).toBe(false);
  });
});
