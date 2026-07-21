// Types for HikAR app

export interface Coordinates {
  latitude: number;
  longitude: number;
  altitude?: number;
}

// Main POI categories
export type POICategory = 'attraction' | 'trail' | 'facility' | 'safety' | 'business';

// Specific POI types within each category
export type POIType = 
  // Attraction: scenic and natural features
  | 'viewpoint'
  | 'summit'
  | 'arch'
  | 'waterfall'
  | 'cave'
  | 'climbing'
  // Trail: navigation points
  | 'trailhead'
  | 'junction'
  // Facility: infrastructure
  | 'parking'
  | 'restroom'
  | 'shelter'
  | 'campsite'
  | 'picnic'
  | 'ranger_station'
  // Safety: hazards and resources
  | 'hazard'
  | 'water_source'
  // Business: food, retail, etc
  | 'restaurant'
  | 'shop'
  | 'store';

// Map POI types to their category
export const POI_CATEGORY_MAP: Record<POIType, POICategory> = {
  // Attractions
  viewpoint: 'attraction',
  summit: 'attraction',
  arch: 'attraction',
  waterfall: 'attraction',
  cave: 'attraction',
  climbing: 'attraction',
  // Trail
  trailhead: 'trail',
  junction: 'trail',
  // Facility
  parking: 'facility',
  restroom: 'facility',
  shelter: 'facility',
  campsite: 'facility',
  picnic: 'facility',
  ranger_station: 'facility',
  // Safety
  hazard: 'safety',
  water_source: 'safety',
  // Business
  restaurant: 'business',
  shop: 'business',
  store: 'business',
};

export interface PointOfInterest {
  id: string;
  name: string;
  description: string;
  type: POIType;
  coordinates: Coordinates;
  elevation?: number; // in feet
  difficulty?: 'easy' | 'moderate' | 'difficult';
  distance?: number; // distance from user in meters
  imageUrl?: string;
}

export interface ARMarkerProps {
  poi: PointOfInterest;
  position: [number, number, number];
  onSelect?: (poi: PointOfInterest) => void;
}

export interface UserLocation {
  coords: Coordinates;
  heading: number | null;
  accuracy: number;
}
