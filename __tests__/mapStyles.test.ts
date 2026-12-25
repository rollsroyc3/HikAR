import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  buildMapStyle,
  mapAttribution,
  showsOfflineTerrain,
  USGS_IMAGERY_TILES,
  USGS_TOPO_TILES,
} from '../src/map/styles';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
} from '../src/storage/settings';

describe('map style builders', () => {
  it('builds a dark offline style with no remote raster sources', () => {
    const style = buildMapStyle('offline-topo');
    expect(style.layers[0]).toMatchObject({
      type: 'background',
      paint: { 'background-color': '#1b2618' },
    });
    expect(Object.keys(style.sources)).toHaveLength(0);
    expect(showsOfflineTerrain('offline-topo')).toBe(true);
    expect(mapAttribution('offline-topo', 'Pack DEM')).toBe('Pack DEM');
  });

  it('builds USGS topo and satellite raster styles over the dark fallback', () => {
    const topo = buildMapStyle('usgs-topo');
    const satellite = buildMapStyle('satellite');

    expect(topo.sources.basemap.tiles).toEqual([USGS_TOPO_TILES]);
    expect(topo.sources.basemap.maxzoom).toBe(16);
    expect(topo.layers[0].paint).toEqual({ 'background-color': '#1b2618' });
    expect(satellite.sources.basemap.tiles).toEqual([USGS_IMAGERY_TILES]);
    expect(showsOfflineTerrain('usgs-topo')).toBe(false);
    expect(mapAttribution('usgs-topo', 'Pack DEM')).toContain('USGS National Map');
    expect(mapAttribution('satellite', 'Pack DEM')).toContain('Imagery');
  });
});

describe('map mode settings persistence', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('defaults to offline topo and restores a saved mode', async () => {
    expect((await loadSettings()).mapMode).toBe('offline-topo');

    await saveSettings({ ...DEFAULT_SETTINGS, mapMode: 'satellite' });
    expect((await loadSettings()).mapMode).toBe('satellite');
  });

  it('falls back to offline topo when a stored mode is invalid', async () => {
    await AsyncStorage.setItem(
      'hikar.settings.v1',
      JSON.stringify({ ...DEFAULT_SETTINGS, mapMode: 'terrain-3d' }),
    );
    expect((await loadSettings()).mapMode).toBe('offline-topo');
  });
});
