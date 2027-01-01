import { buildContours, buildHillshadePolygons } from '../geo/contours';
import { ParkPack } from '../types';
import { paddedOfflineBounds } from './offlineBounds';
import { buildPackBoundsGeoJson } from './packBoundsGeoJson';

const hillshadeCache = new Map<string, ReturnType<typeof buildHillshadePolygons>>();
const contourCache = new Map<string, ReturnType<typeof buildContours>>();
const boundsCache = new Map<string, ReturnType<typeof buildPackBoundsGeoJson>>();
const bufferCache = new Map<string, ReturnType<typeof buildPackBoundsGeoJson>>();

export function cachedHillshade(pack: ParkPack) {
  const key = pack.dem.id;
  const cached = hillshadeCache.get(key);
  if (cached) {
    return cached;
  }
  const built = buildHillshadePolygons(pack.dem);
  hillshadeCache.set(key, built);
  return built;
}

export function cachedContours(pack: ParkPack) {
  const key = `${pack.dem.id}:${pack.map.contourIntervalMeters}`;
  const cached = contourCache.get(key);
  if (cached) {
    return cached;
  }
  const built = buildContours(pack.dem, pack.map.contourIntervalMeters);
  contourCache.set(key, built);
  return built;
}

export function cachedPackBounds(pack: ParkPack) {
  const key = pack.manifest.id;
  const cached = boundsCache.get(key);
  if (cached) {
    return cached;
  }
  const built = buildPackBoundsGeoJson(pack.manifest.boundingBox);
  boundsCache.set(key, built);
  return built;
}

export function cachedOfflineBuffer(pack: ParkPack) {
  const key = pack.manifest.id;
  const cached = bufferCache.get(key);
  if (cached) {
    return cached;
  }
  const built = buildPackBoundsGeoJson(paddedOfflineBounds(pack));
  bufferCache.set(key, built);
  return built;
}
