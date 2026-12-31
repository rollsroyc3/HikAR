import { PoiCategory, PointOfInterest } from '../types';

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
): PointOfInterest[] {
  return pois.filter((poi) => enabledCategories.has(poi.category));
}

export function buildMapPoiCollection(
  pois: PointOfInterest[],
  enabledCategories: Set<PoiCategory>,
  selectedPoiId: string | null,
): MapPoiCollection {
  const features = visibleMapPois(pois, enabledCategories).map((poi) => ({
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
  }));
  return { type: 'FeatureCollection', features };
}
