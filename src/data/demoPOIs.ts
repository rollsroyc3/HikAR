// Demo POI Generator - Creates test POIs around user's current location
import { PointOfInterest, POIType, Coordinates } from '../types';

/**
 * Generate demo POIs in a circle around the user's location
 * Great for testing AR functionality from any location
 */
export function generateDemoPOIs(
  userLocation: Coordinates,
  options: {
    count?: number;
    minDistanceMeters?: number;
    maxDistanceMeters?: number;
  } = {}
): PointOfInterest[] {
  const {
    count = 8,
    minDistanceMeters = 50,
    maxDistanceMeters = 500,
  } = options;

  const poiTypes: POIType[] = [
    'viewpoint',
    'trailhead',
    'summit',
    'waterfall',
    'arch',
    'cave',
    'campsite',
    'shelter',
    'junction',
    'water_source',
    'climbing',
    'hazard',
  ];

  const poiNames = [
    { type: 'viewpoint', names: ['Scenic Overlook', 'Vista Point', 'Eagle View', 'Sunset Lookout'] },
    { type: 'trailhead', names: ['North Trail', 'Loop Trail Start', 'Ridge Path', 'Valley Trail'] },
    { type: 'summit', names: ['High Point', 'Rocky Peak', 'Cloud Top', 'Wind Ridge'] },
    { type: 'waterfall', names: ['Crystal Falls', 'Hidden Falls', 'Misty Cascade', 'Silver Creek Falls'] },
    { type: 'arch', names: ['Stone Arch', 'Natural Bridge', 'Window Rock', 'Cathedral Arch'] },
    { type: 'cave', names: ['Echo Cave', 'Bear Den', 'Crystal Cavern', 'Shadow Grotto'] },
    { type: 'campsite', names: ['Riverside Camp', 'Pine Grove', 'Meadow Site', 'Hilltop Camp'] },
    { type: 'shelter', names: ['Trail Shelter', 'Lean-to', 'Rest Stop', 'Waystation'] },
    { type: 'junction', names: ['Trail Junction', 'Fork Point', 'Crossroads', 'Split Trail'] },
    { type: 'water_source', names: ['Spring', 'Creek Crossing', 'Water Fill', 'Brook Access'] },
    { type: 'climbing', names: ['Sport Crag', 'Boulder Field', 'Wall Access', 'Climbing Area'] },
    { type: 'hazard', names: ['Cliff Edge', 'Steep Drop', 'Unstable Ground', 'Danger Zone'] },
  ];

  const descriptions = [
    'A beautiful spot perfect for taking in the surroundings.',
    'Popular destination with excellent views of the area.',
    'Hidden gem off the beaten path.',
    'Great for photography, especially at golden hour.',
    'Family-friendly location with easy access.',
    'Challenging to reach but worth the effort.',
    'Perfect rest stop along the trail.',
    'Historic site with interesting geological features.',
  ];

  const difficulties: Array<'easy' | 'moderate' | 'difficult'> = ['easy', 'moderate', 'difficult'];

  const pois: PointOfInterest[] = [];

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * 2 * Math.PI; // Distribute evenly in a circle
    const distance = minDistanceMeters + Math.random() * (maxDistanceMeters - minDistanceMeters);
    
    const typeIndex = i % poiTypes.length;
    const type = poiTypes[typeIndex];
    const typeNames = poiNames.find(p => p.type === type)?.names || ['Demo Point'];
    const name = typeNames[Math.floor(Math.random() * typeNames.length)];

    // Calculate new coordinates
    const coords = offsetCoordinates(userLocation, distance, angle);

    // Add dramatic elevation variation for testing
    // Types get different elevation patterns:
    // summits/viewpoints are higher, caves are lower
    const baseElevation = userLocation.altitude || 300;
    let elevationOffset = 0;
    if (type === 'summit' || type === 'viewpoint' || type === 'climbing') {
      elevationOffset = 30 + Math.random() * 70; // +30 to +100m (above)
    } else if (type === 'cave') {
      elevationOffset = -20 - Math.random() * 40; // -20 to -60m (below)
    } else if (type === 'waterfall' || type === 'water_source') {
      elevationOffset = -10 - Math.random() * 30; // -10 to -40m (slightly below)
    } else if (type === 'hazard') {
      elevationOffset = 20 + Math.random() * 50; // +20 to +70m (elevated danger zones)
    } else {
      elevationOffset = (Math.random() - 0.5) * 40; // ±20m (roughly level)
    }

    pois.push({
      id: `demo-${i}-${Date.now()}`,
      name: `${name} (Demo)`,
      description: descriptions[i % descriptions.length],
      type,
      coordinates: {
        latitude: coords.latitude,
        longitude: coords.longitude,
        altitude: baseElevation + elevationOffset,
      },
      elevation: Math.round((baseElevation + elevationOffset) * 3.28084), // Convert to feet
      difficulty: difficulties[Math.floor(Math.random() * difficulties.length)],
      distance, // Pre-calculate distance since we know it
    });
  }

  return pois;
}

/**
 * Offset coordinates by a distance and bearing
 */
function offsetCoordinates(
  origin: Coordinates,
  distanceMeters: number,
  bearingRadians: number
): Coordinates {
  const EARTH_RADIUS = 6371000; // meters

  const lat1 = toRadians(origin.latitude);
  const lon1 = toRadians(origin.longitude);

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(distanceMeters / EARTH_RADIUS) +
    Math.cos(lat1) * Math.sin(distanceMeters / EARTH_RADIUS) * Math.cos(bearingRadians)
  );

  const lon2 = lon1 + Math.atan2(
    Math.sin(bearingRadians) * Math.sin(distanceMeters / EARTH_RADIUS) * Math.cos(lat1),
    Math.cos(distanceMeters / EARTH_RADIUS) - Math.sin(lat1) * Math.sin(lat2)
  );

  return {
    latitude: toDegrees(lat2),
    longitude: toDegrees(lon2),
    altitude: origin.altitude,
  };
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

function toDegrees(radians: number): number {
  return radians * (180 / Math.PI);
}

export default generateDemoPOIs;
