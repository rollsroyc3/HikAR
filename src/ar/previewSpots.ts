import { lookupElevation, resolveElevation } from '../geo/dem';
import { ParkPack, PointOfInterest, UserFix } from '../types';

export const OUT_OF_RANGE_MILES = 20;
export const OUT_OF_RANGE_METERS = OUT_OF_RANGE_MILES * 1609.344;

export interface PreviewSpot {
  id: string;
  name: string;
  poiId: string;
  latitude: number;
  longitude: number;
  elevationMeters: number;
}

const PACK_PREVIEW_POIS: Record<string, Array<{ poiId: string; name?: string }>> = {
  'red-river-gorge': [
    { poiId: 'natural-bridge', name: 'Natural Bridge' },
    { poiId: 'auxier-ridge', name: 'Auxier Ridge Overlook' },
  ],
  'aurora-in-test': [
    { poiId: 'hillforest', name: 'Hillforest' },
    { poiId: 'veraestau', name: 'Veraestau' },
  ],
};

function fallbackPreviewPois(pack: ParkPack): Array<{ poiId: string; name?: string }> {
  return pack.pois
    .filter((poi) => poi.category === 'overlook' || poi.category === 'arch')
    .sort((a, b) => b.notability - a.notability || a.name.localeCompare(b.name))
    .slice(0, 2)
    .map((poi) => ({ poiId: poi.id, name: poi.name }));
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

export function previewSpotsForPack(pack: ParkPack): PreviewSpot[] {
  const curated = PACK_PREVIEW_POIS[pack.manifest.id] ?? fallbackPreviewPois(pack);
  return curated
    .map((entry) => {
      const poi = pack.pois.find((item) => item.id === entry.poiId);
      return poi ? spotFromPoi(pack, poi, entry.name) : null;
    })
    .filter((spot): spot is PreviewSpot => spot != null);
}

export function defaultPreviewSpot(pack: ParkPack): PreviewSpot | null {
  return previewSpotsForPack(pack)[0] ?? null;
}

export function nextPreviewSpot(
  pack: ParkPack,
  currentId: string | null,
): PreviewSpot | null {
  const spots = previewSpotsForPack(pack);
  if (spots.length === 0) {
    return null;
  }
  const index = spots.findIndex((spot) => spot.id === currentId);
  return spots[(index + 1) % spots.length];
}

export function previewSpotById(
  pack: ParkPack,
  spotId: string | null,
): PreviewSpot | null {
  if (!spotId) {
    return defaultPreviewSpot(pack);
  }
  return previewSpotsForPack(pack).find((spot) => spot.id === spotId) ?? defaultPreviewSpot(pack);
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
