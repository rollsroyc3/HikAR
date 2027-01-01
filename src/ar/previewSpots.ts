import { lookupElevation, resolveElevation } from '../geo/dem';
import { distanceMeters } from '../geo/haversine';
import { LatLon, ParkPack, PointOfInterest, UserFix } from '../types';

export const OUT_OF_RANGE_MILES = 20;
export const OUT_OF_RANGE_METERS = OUT_OF_RANGE_MILES * 1609.344;
export const PREVIEW_SELF_POI_RADIUS_METERS = 15;

export interface PreviewSpot {
  id: string;
  name: string;
  poiId: string;
  latitude: number;
  longitude: number;
  elevationMeters: number;
}

const PACK_PREVIEW_POI: Record<string, { poiId: string; name: string }> = {
  'red-river-gorge': { poiId: 'auxier-ridge', name: 'Auxier Ridge' },
  'aurora-in-test': { poiId: 'hillforest', name: 'Hillforest' },
};

function fallbackPreviewPoi(pack: ParkPack): { poiId: string; name: string } | null {
  const poi = pack.pois
    .filter((item) => item.category === 'overlook' || item.category === 'arch')
    .sort((a, b) => b.notability - a.notability || a.name.localeCompare(b.name))[0];
  return poi ? { poiId: poi.id, name: poi.name } : null;
}

function spotFromPoi(
  pack: ParkPack,
  poi: PointOfInterest,
  name?: string,
): PreviewSpot {
  const elevationMeters =
    lookupElevation(pack.dem, poi) ??
    poi.elevationMeters ??
    resolveElevation(pack.dem, poi);
  return {
    id: poi.id,
    name: name ?? poi.name,
    poiId: poi.id,
    latitude: poi.latitude,
    longitude: poi.longitude,
    elevationMeters,
  };
}

export function previewSpotForPack(pack: ParkPack): PreviewSpot | null {
  const curated = PACK_PREVIEW_POI[pack.manifest.id] ?? fallbackPreviewPoi(pack);
  if (!curated) {
    return null;
  }
  const poi = pack.pois.find((item) => item.id === curated.poiId);
  return poi ? spotFromPoi(pack, poi, curated.name) : null;
}

export function defaultPreviewSpot(pack: ParkPack): PreviewSpot | null {
  return previewSpotForPack(pack);
}

export function previewSpotById(
  pack: ParkPack,
  spotId: string | null,
): PreviewSpot | null {
  const spot = previewSpotForPack(pack);
  if (!spot) {
    return null;
  }
  if (!spotId || spot.id === spotId) {
    return spot;
  }
  return spot;
}

export function excludePreviewSelfPois(
  pois: PointOfInterest[],
  spot: PreviewSpot | null,
  radiusMeters = PREVIEW_SELF_POI_RADIUS_METERS,
): PointOfInterest[] {
  if (!spot) {
    return pois;
  }
  return pois.filter((poi) => {
    if (poi.id === spot.poiId) {
      return false;
    }
    return distanceMeters(spot, poi) > radiusMeters;
  });
}

export function applyVirtualPreviewFix(
  liveFix: UserFix | null,
  spot: PreviewSpot | null,
): UserFix | null {
  if (!spot) {
    return liveFix;
  }
  return {
    latitude: spot.latitude,
    longitude: spot.longitude,
    altitudeMeters: spot.elevationMeters,
    accuracyMeters: liveFix?.accuracyMeters ?? 0,
    timestamp: liveFix?.timestamp ?? Date.now(),
  };
}

export function isPreviewSelfPoi(
  poi: LatLon & { id?: string },
  spot: PreviewSpot,
  radiusMeters = PREVIEW_SELF_POI_RADIUS_METERS,
): boolean {
  return poi.id === spot.poiId || distanceMeters(spot, poi) <= radiusMeters;
}
