export type PoiCategory =
  | 'arch'
  | 'overlook'
  | 'trailhead'
  | 'campsite'
  | 'water'
  | 'waterfall'
  | 'parking'
  | 'junction'
  | 'business';

export type UnitsSystem = 'imperial' | 'metric';

export interface LatLon {
  latitude: number;
  longitude: number;
}

export interface BoundingBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface ParkManifest {
  id: string;
  name: string;
  region: string;
  version: string;
  boundingBox: BoundingBox;
  center: LatLon;
  magneticDeclinationDeg: number;
  defaultMaxDistanceMeters: number;
  /** Hidden from the default public experience unless developer packs are enabled. */
  isDevPack?: boolean;
  map: {
    minZoom: number;
    maxZoom: number;
    defaultZoom: number;
  };
}

export interface PointOfInterest {
  id: string;
  name: string;
  category: PoiCategory;
  latitude: number;
  longitude: number;
  /** Optional surveyed elevation in meters. DEM is preferred at runtime. */
  elevationMeters?: number;
  notability: 1 | 2 | 3 | 4 | 5;
  note: string;
  layer?: 'hiking' | 'business';
}

export interface ElevationGrid {
  id: string;
  source: string;
  units: 'meters';
  crs: 'EPSG:4326';
  nodata: number;
  west: number;
  south: number;
  east: number;
  north: number;
  cols: number;
  rows: number;
  minElevation: number;
  maxElevation: number;
  elevations: number[];
}

export interface OfflineMapConfig {
  styleName: string;
  attribution: string;
  hillshade: boolean;
  contourIntervalMeters: number;
}

export interface ParkPack {
  manifest: ParkManifest;
  pois: PointOfInterest[];
  dem: ElevationGrid;
  map: OfflineMapConfig;
}

export interface UserFix {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  altitudeMeters?: number;
  speedMps?: number;
  timestamp: number;
}

export interface DeviceOrientation {
  /** True heading of the back camera, degrees clockwise from true north. */
  headingDeg: number;
  /** Camera pitch, degrees. 0 = horizon, positive = looking up. */
  pitchDeg: number;
  magneticHeadingDeg: number;
  accuracy: 'high' | 'medium' | 'low' | 'unavailable';
}

export interface ProjectedPoi {
  poi: PointOfInterest;
  distanceMeters: number;
  bearingDeg: number;
  pitchDeg: number;
  elevationMeters: number;
  elevationDeltaMeters: number;
  visible: boolean;
  onScreen: boolean;
  x: number;
  y: number;
  signedDeltaDeg: number;
  edgeSide: 'left' | 'right' | null;
  edgeAngleDeg: number;
}

export const HIKING_CATEGORIES: PoiCategory[] = [
  'arch',
  'overlook',
  'trailhead',
  'campsite',
  'water',
  'waterfall',
  'parking',
  'junction',
];

export const ALL_CATEGORIES: PoiCategory[] = [...HIKING_CATEGORIES, 'business'];

export const CATEGORY_LABELS: Record<PoiCategory, string> = {
  arch: 'Arch',
  overlook: 'Overlook',
  trailhead: 'Trailhead',
  campsite: 'Campsite',
  water: 'Water',
  waterfall: 'Waterfall',
  parking: 'Parking',
  junction: 'Junction',
  business: 'Business',
};

export const CATEGORY_COLORS: Record<PoiCategory, string> = {
  arch: '#F0B429',
  overlook: '#7DD3FC',
  trailhead: '#86EFAC',
  campsite: '#FDBA74',
  water: '#67E8F9',
  waterfall: '#38BDF8',
  parking: '#93C5FD',
  junction: '#C4B5FD',
  business: '#F9A8D4',
};
