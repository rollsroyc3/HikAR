export type MapMode = 'usgs-topo' | 'satellite';
export type StoredMapMode = MapMode | 'offline-topo';

export const MAP_MODES: Array<{ id: MapMode; label: string }> = [
  { id: 'usgs-topo', label: 'Topo' },
  { id: 'satellite', label: 'Satellite' },
];

export const MAP_BACKGROUND = '#1b2618';
export const MAP_BASEMAP_LAYER_ID = 'basemap-raster';
export const RELIEF_HILLSHADE_LAYER_ID = 'hillshade-fill';
export const RELIEF_CONTOUR_LAYER_ID = 'contour-lines';

export const USGS_TOPO_TILES =
  'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}';
export const USGS_IMAGERY_TILES =
  'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}';
export const ESRI_IMAGERY_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

export interface MapStyleSpec {
  version: 8;
  name: string;
  sources: Record<
    string,
    {
      type: 'raster';
      tiles: string[];
      tileSize: number;
      maxzoom: number;
      attribution: string;
    }
  >;
  layers: Array<
    | {
        id: string;
        type: 'background';
        paint: { 'background-color': string };
      }
    | {
        id: string;
        type: 'raster';
        source: string;
        paint?: { 'raster-opacity': number };
      }
  >;
}

export function isMapMode(value: unknown): value is MapMode {
  return value === 'usgs-topo' || value === 'satellite';
}

export function normalizeMapMode(value: unknown): MapMode {
  if (value === 'satellite') {
    return 'satellite';
  }
  return 'usgs-topo';
}

export function mapAttribution(mode: MapMode, packAttribution: string): string {
  if (mode === 'usgs-topo') {
    return 'USGS National Map · USTopo';
  }
  if (mode === 'satellite') {
    return 'USGS National Map · Imagery';
  }
  return packAttribution;
}

/**
 * Bundled hillshade and contours are the offline fallback only.
 * Online tiles or a ready offline pack already draw the basemap.
 */
export function showsBundledReliefUnderlay(options: {
  online: boolean;
  packReady: boolean;
}): boolean {
  return !options.online && !options.packReady;
}

export function mapReliefUnderlayOrder(): string[] {
  return [
    'background',
    RELIEF_HILLSHADE_LAYER_ID,
    RELIEF_CONTOUR_LAYER_ID,
    MAP_BASEMAP_LAYER_ID,
  ];
}

const mapStyleCache = new Map<string, MapStyleSpec>();

export function buildMapStyle(mode: MapMode | StoredMapMode): MapStyleSpec {
  const resolved = normalizeMapMode(mode);
  const cached = mapStyleCache.get(resolved);
  if (cached) {
    return cached;
  }
  const built = buildMapStyleUncached(resolved);
  mapStyleCache.set(resolved, built);
  return built;
}

function buildMapStyleUncached(resolved: MapMode): MapStyleSpec {
  const background = {
    id: 'background',
    type: 'background' as const,
    paint: { 'background-color': MAP_BACKGROUND },
  };

  const tiles = resolved === 'usgs-topo' ? USGS_TOPO_TILES : USGS_IMAGERY_TILES;
  const attribution =
    resolved === 'usgs-topo' ? 'USGS National Map' : 'USGS National Map Imagery';

  return {
    version: 8,
    name: resolved === 'usgs-topo' ? 'HikAR USGS topo' : 'HikAR satellite',
    sources: {
      basemap: {
        type: 'raster',
        tiles: [tiles],
        tileSize: 256,
        maxzoom: 16,
        attribution,
      },
    },
    layers: [
      background,
      {
        id: MAP_BASEMAP_LAYER_ID,
        type: 'raster',
        source: 'basemap',
        paint: { 'raster-opacity': 1 },
      },
    ],
  };
}

export function buildOfflineCacheStyle(): MapStyleSpec {
  return {
    version: 8,
    name: 'HikAR offline topo and satellite',
    sources: {
      topo: {
        type: 'raster',
        tiles: [USGS_TOPO_TILES],
        tileSize: 256,
        maxzoom: 16,
        attribution: 'USGS National Map',
      },
      satellite: {
        type: 'raster',
        tiles: [USGS_IMAGERY_TILES],
        tileSize: 256,
        maxzoom: 16,
        attribution: 'USGS National Map Imagery',
      },
    },
    layers: [
      {
        id: 'background',
        type: 'background',
        paint: { 'background-color': MAP_BACKGROUND },
      },
      {
        id: 'offline-topo-raster',
        type: 'raster',
        source: 'topo',
        paint: { 'raster-opacity': 1 },
      },
      {
        id: 'offline-satellite-raster',
        type: 'raster',
        source: 'satellite',
        paint: { 'raster-opacity': 0 },
      },
    ],
  };
}
