import { BoundingBox, ParkPack } from '../types';

export const OFFLINE_TOPO_MIN_ZOOM = 10;
export const OFFLINE_TOPO_MAX_ZOOM = 15;
/** About 2 miles, expressed as a lat/lon buffer. */
export const OFFLINE_BOUNDS_BUFFER_DEG = 0.03;
/** Rough average size of a USGS USTopo raster tile. */
export const OFFLINE_TOPO_BYTES_PER_TILE = 28_000;
/** Rough average size of a USGS imagery raster tile. */
export const OFFLINE_SATELLITE_BYTES_PER_TILE = 36_000;

export interface OfflineTopoEstimate {
  key: string;
  keys: { topo: string; satellite: string };
  bounds: [west: number, south: number, east: number, north: number];
  minZoom: number;
  maxZoom: number;
  tilesPerLayer: number;
  tileCount: number;
  estimatedBytes: number;
  estimatedMb: number;
}

export function offlineTopoPackKey(packId: string): string {
  return `hikar-topo-${packId}`;
}

export function offlineSatellitePackKey(packId: string): string {
  return `hikar-sat-${packId}`;
}

export function offlineMapPackKeys(packId: string): { topo: string; satellite: string } {
  return {
    topo: offlineTopoPackKey(packId),
    satellite: offlineSatellitePackKey(packId),
  };
}

export function isOfflineMapPackKey(key: string): boolean {
  return key.startsWith('hikar-topo-') || key.startsWith('hikar-sat-');
}

function unionBounds(pack: ParkPack): BoundingBox {
  const box = { ...pack.manifest.boundingBox };
  for (const poi of pack.pois) {
    box.west = Math.min(box.west, poi.longitude);
    box.east = Math.max(box.east, poi.longitude);
    box.south = Math.min(box.south, poi.latitude);
    box.north = Math.max(box.north, poi.latitude);
  }
  return box;
}

export function paddedOfflineBounds(
  pack: ParkPack,
  bufferDeg = OFFLINE_BOUNDS_BUFFER_DEG,
): [west: number, south: number, east: number, north: number] {
  const box = unionBounds(pack);
  return [
    box.west - bufferDeg,
    box.south - bufferDeg,
    box.east + bufferDeg,
    box.north + bufferDeg,
  ];
}

function lonToTileX(lon: number, zoom: number): number {
  const n = 2 ** zoom;
  return Math.min(n - 1, Math.max(0, Math.floor(((lon + 180) / 360) * n)));
}

function latToTileY(lat: number, zoom: number): number {
  const n = 2 ** zoom;
  const clamped = Math.min(85.05112878, Math.max(-85.05112878, lat));
  const rad = (clamped * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
  return Math.min(n - 1, Math.max(0, Math.floor(y)));
}

export function estimateOfflineTileCount(
  bounds: [number, number, number, number],
  minZoom = OFFLINE_TOPO_MIN_ZOOM,
  maxZoom = OFFLINE_TOPO_MAX_ZOOM,
): number {
  const [west, south, east, north] = bounds;
  let total = 0;
  for (let zoom = minZoom; zoom <= maxZoom; zoom++) {
    const x0 = lonToTileX(west, zoom);
    const x1 = lonToTileX(east, zoom);
    const y0 = latToTileY(north, zoom);
    const y1 = latToTileY(south, zoom);
    total += (Math.abs(x1 - x0) + 1) * (Math.abs(y1 - y0) + 1);
  }
  return total;
}

export function estimateOfflineTopo(pack: ParkPack): OfflineTopoEstimate {
  const bounds = paddedOfflineBounds(pack);
  const tilesPerLayer = estimateOfflineTileCount(bounds);
  const tileCount = tilesPerLayer * 2;
  const estimatedBytes =
    tilesPerLayer * (OFFLINE_TOPO_BYTES_PER_TILE + OFFLINE_SATELLITE_BYTES_PER_TILE);
  const keys = offlineMapPackKeys(pack.manifest.id);
  return {
    key: keys.topo,
    keys,
    bounds,
    minZoom: OFFLINE_TOPO_MIN_ZOOM,
    maxZoom: OFFLINE_TOPO_MAX_ZOOM,
    tilesPerLayer,
    tileCount,
    estimatedBytes,
    estimatedMb: Math.max(1, Math.round(estimatedBytes / (1024 * 1024))),
  };
}

export function formatCacheSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
