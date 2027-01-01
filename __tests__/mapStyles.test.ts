import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  buildMapStyle,
  MAP_BASEMAP_LAYER_ID,
  MAP_MODES,
  mapAttribution,
  mapReliefUnderlayOrder,
  normalizeMapMode,
  RELIEF_CONTOUR_LAYER_ID,
  RELIEF_HILLSHADE_LAYER_ID,
  showsBundledReliefUnderlay,
  USGS_IMAGERY_TILES,
  USGS_TOPO_TILES,
} from '../src/map/styles';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
} from '../src/storage/settings';

describe('map style builders', () => {
  it('offers only Topo and Satellite, defaulting stored offline-topo to Topo', () => {
    expect(MAP_MODES.map((mode) => mode.id)).toEqual(['usgs-topo', 'satellite']);
    expect(MAP_MODES.map((mode) => mode.label)).toEqual(['Topo', 'Satellite']);
    expect(normalizeMapMode('offline-topo')).toBe('usgs-topo');
    expect(normalizeMapMode('satellite')).toBe('satellite');
    expect(normalizeMapMode('terrain-3d')).toBe('usgs-topo');
  });

  it('builds USGS topo and satellite raster styles over the dark fallback', () => {
    const topo = buildMapStyle('usgs-topo');
    const satellite = buildMapStyle('satellite');
    const migrated = buildMapStyle('offline-topo');

    expect(topo.sources.basemap.tiles).toEqual([USGS_TOPO_TILES]);
    expect(topo.sources.basemap.maxzoom).toBe(16);
    expect(topo.layers[0].paint).toEqual({ 'background-color': '#1b2618' });
    expect(topo.layers[1]).toMatchObject({ id: MAP_BASEMAP_LAYER_ID, type: 'raster' });
    expect(satellite.sources.basemap.tiles).toEqual([USGS_IMAGERY_TILES]);
    expect(migrated.sources.basemap.tiles).toEqual([USGS_TOPO_TILES]);
    expect(buildMapStyle('usgs-topo')).toBe(topo);
    expect(buildMapStyle('satellite')).toBe(satellite);
    expect(mapAttribution('usgs-topo', 'Pack DEM')).toContain('USGS National Map');
    expect(mapAttribution('satellite', 'Pack DEM')).toContain('Imagery');
  });

  it('shows bundled relief only when offline and the pack is not ready', () => {
    expect(showsBundledReliefUnderlay({ online: true, packReady: false })).toBe(false);
    expect(showsBundledReliefUnderlay({ online: true, packReady: true })).toBe(false);
    expect(showsBundledReliefUnderlay({ online: false, packReady: true })).toBe(false);
    expect(showsBundledReliefUnderlay({ online: false, packReady: false })).toBe(true);
    expect(mapReliefUnderlayOrder()).toEqual([
      'background',
      RELIEF_HILLSHADE_LAYER_ID,
      RELIEF_CONTOUR_LAYER_ID,
      MAP_BASEMAP_LAYER_ID,
    ]);
  });
});

describe('map mode settings persistence', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('defaults to Topo and restores a saved mode', async () => {
    expect((await loadSettings()).mapMode).toBe('usgs-topo');

    await saveSettings({ ...DEFAULT_SETTINGS, mapMode: 'satellite' });
    expect((await loadSettings()).mapMode).toBe('satellite');
  });

  it('migrates a stored offline-topo mode to Topo', async () => {
    await AsyncStorage.setItem(
      'hikar.settings.v1',
      JSON.stringify({ ...DEFAULT_SETTINGS, mapMode: 'offline-topo' }),
    );
    expect((await loadSettings()).mapMode).toBe('usgs-topo');
  });

  it('falls back to Topo when a stored mode is invalid', async () => {
    await AsyncStorage.setItem(
      'hikar.settings.v1',
      JSON.stringify({ ...DEFAULT_SETTINGS, mapMode: 'terrain-3d' }),
    );
    expect((await loadSettings()).mapMode).toBe('usgs-topo');
  });
});
