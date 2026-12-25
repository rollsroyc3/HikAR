export type MapMode = 'offline-topo' | 'usgs-topo' | 'satellite';

export const MAP_MODES: Array<{ id: MapMode; label: string }> = [
  { id: 'offline-topo', label: 'Offline' },
  { id: 'usgs-topo', label: 'Topo' },
  { id: 'satellite', label: 'Satellite' },
];

export const MAP_BACKGROUND = '#1b2618';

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
  return value === 'offline-topo' || value === 'usgs-topo' || value === 'satellite';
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

export function showsOfflineTerrain(mode: MapMode): boolean {
  return mode === 'offline-topo';
}

export function buildMapStyle(mode: MapMode): MapStyleSpec {
  const background = {
    id: 'background',
    type: 'background' as const,
    paint: { 'background-color': MAP_BACKGROUND },
  };

  if (mode === 'offline-topo') {
    return {
      version: 8,
      name: 'HikAR offline topo',
      sources: {},
      layers: [background],
    };
  }

  const tiles = mode === 'usgs-topo' ? USGS_TOPO_TILES : USGS_IMAGERY_TILES;
  const attribution =
    mode === 'usgs-topo' ? 'USGS National Map' : 'USGS National Map Imagery';

  return {
    version: 8,
    name: mode === 'usgs-topo' ? 'HikAR USGS topo' : 'HikAR satellite',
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
        id: 'basemap-raster',
        type: 'raster',
        source: 'basemap',
        paint: { 'raster-opacity': 1 },
      },
    ],
  };
}
