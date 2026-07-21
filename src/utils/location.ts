// Location utilities for AR positioning
import { Coordinates, PointOfInterest } from '../types';

const EARTH_RADIUS_METERS = 6371000;

/**
 * Calculate the distance between two coordinates using Haversine formula
 */
export function calculateDistance(
  from: Coordinates,
  to: Coordinates
): number {
  const lat1 = toRadians(from.latitude);
  const lat2 = toRadians(to.latitude);
  const deltaLat = toRadians(to.latitude - from.latitude);
  const deltaLon = toRadians(to.longitude - from.longitude);

  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(lat1) *
      Math.cos(lat2) *
      Math.sin(deltaLon / 2) *
      Math.sin(deltaLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_METERS * c;
}

/**
 * Calculate bearing from one point to another
 */
export function calculateBearing(
  from: Coordinates,
  to: Coordinates
): number {
  const lat1 = toRadians(from.latitude);
  const lat2 = toRadians(to.latitude);
  const deltaLon = toRadians(to.longitude - from.longitude);

  const y = Math.sin(deltaLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLon);

  const bearing = Math.atan2(y, x);
  return (toDegrees(bearing) + 360) % 360;
}

/**
 * Convert GPS coordinates to AR world position
 * Returns [x, y, z] position for ViroReact
 */
export function gpsToARPosition(
  userCoords: Coordinates,
  poiCoords: Coordinates,
  userHeading: number = 0
): [number, number, number] {
  const distance = calculateDistance(userCoords, poiCoords);
  const bearing = calculateBearing(userCoords, poiCoords);

  // Adjust bearing based on user's heading (device orientation)
  const adjustedBearing = toRadians(bearing - userHeading);

  // Scale factor - reduces real-world distances for AR view
  // POIs further than 5km are scaled more aggressively
  const scaleFactor = distance > 5000 ? 0.001 : distance > 1000 ? 0.01 : 0.1;
  const scaledDistance = Math.min(distance * scaleFactor, 100);

  // Convert polar coordinates (distance, bearing) to cartesian (x, z)
  // In ViroReact: x = right, y = up, z = forward (negative z is in front)
  const x = scaledDistance * Math.sin(adjustedBearing);
  const z = -scaledDistance * Math.cos(adjustedBearing);

  // Y position based on elevation difference
  // Scale elevation more aggressively so differences are visible in AR
  // 10m real elevation diff = 1 AR unit
  // Use fallback altitude of 300m if GPS doesn't provide it (consistent with demo POIs)
  const userAltitude = userCoords.altitude ?? 300;
  const poiAltitude = poiCoords.altitude ?? 300;
  const elevationDiff = poiAltitude - userAltitude;
  const elevationScale = 0.1; // 10m = 1 AR unit
  const y = Math.min(Math.max(elevationDiff * elevationScale, -8), 15);

  return [x, y, z];
}

/**
 * Filter POIs by distance from user
 */
export function filterPOIsByDistance(
  pois: PointOfInterest[],
  userCoords: Coordinates,
  maxDistanceMeters: number = 10000
): PointOfInterest[] {
  return pois
    .map((poi) => ({
      ...poi,
      distance: calculateDistance(userCoords, poi.coordinates),
    }))
    .filter((poi) => poi.distance <= maxDistanceMeters)
    .sort((a, b) => (a.distance || 0) - (b.distance || 0));
}

/**
 * Format distance for display
 */
export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)}m`;
  }
  const km = meters / 1000;
  if (km < 10) {
    return `${km.toFixed(1)}km`;
  }
  return `${Math.round(km)}km`;
}

/**
 * Convert meters to miles
 */
export function metersToMiles(meters: number): number {
  return meters * 0.000621371;
}

/**
 * Format distance in miles
 */
export function formatDistanceMiles(meters: number): string {
  const miles = metersToMiles(meters);
  if (miles < 0.1) {
    const feet = meters * 3.28084;
    return `${Math.round(feet)}ft`;
  }
  if (miles < 10) {
    return `${miles.toFixed(1)}mi`;
  }
  return `${Math.round(miles)}mi`;
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

function toDegrees(radians: number): number {
  return radians * (180 / Math.PI);
}
