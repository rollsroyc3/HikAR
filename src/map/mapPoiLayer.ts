import { distanceMeters } from '../geo/haversine';
import { LatLon, PoiCategory, PointOfInterest } from '../types';

export const MAP_POI_SOURCE_ID = 'hikar-pois';

export interface MapPoiFeatureProperties {
  id: string;
  category: PoiCategory;
  icon: string;
  selected: boolean;
}

export interface MapPoiFeature {
  type: 'Feature';
  id: string;
  properties: MapPoiFeatureProperties;
  geometry: {
    type: 'Point';
    coordinates: [number, number];
  };
}

export interface MapPoiCollection {
  type: 'FeatureCollection';
  features: MapPoiFeature[];
}

export function mapPoiIconId(category: PoiCategory): string {
  return `poi-${category}`;
}

export function visibleMapPois(
  pois: PointOfInterest[],
  enabledCategories: Set<PoiCategory>,
  user: LatLon | null,
  maxDistanceMeters: number | null,
): PointOfInterest[] {
  return pois.filter((poi) => {
    if (!enabledCategories.has(poi.category)) {
      return false;
    }
    if (!user || maxDistanceMeters == null) {
      return true;
    }
    return distanceMeters(user, poi) <= maxDistanceMeters;
  });
}

export function buildMapPoiCollection(
  pois: PointOfInterest[],
  enabledCategories: Set<PoiCategory>,
  selectedPoiId: string | null,
  user: LatLon | null = null,
  maxDistanceMeters: number | null = null,
): MapPoiCollection {
  const features = visibleMapPois(pois, enabledCategories, user, maxDistanceMeters).map(
    (poi) => ({
      type: 'Feature' as const,
      id: poi.id,
      properties: {
        id: poi.id,
        category: poi.category,
        icon: mapPoiIconId(poi.category),
        selected: poi.id === selectedPoiId,
      },
      geometry: {
        type: 'Point' as const,
        coordinates: [poi.longitude, poi.latitude] as [number, number],
      },
    }),
  );
  return { type: 'FeatureCollection', features };
}
