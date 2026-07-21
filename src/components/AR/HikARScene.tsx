// Main AR Scene for HikAR
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ViroARScene,
  ViroText,
  ViroAmbientLight,
  ViroNode,
  ViroTrackingStateConstants,
} from '@reactvision/react-viro';
import POIMarker from './POIMarker';
import { PointOfInterest, Coordinates, POIType } from '../../types';
import { gpsToARPosition, filterPOIsByDistance, calculateBearing } from '../../utils/location';
import { redRiverGorgePOIs } from '../../data/redRiverGorge';

// Limit markers to prevent render overload and crashes
const MAX_VISIBLE_MARKERS = 15;
// Minimum angular separation (degrees) before stacking
const OVERLAP_THRESHOLD_DEGREES = 8;

interface ViroAppProps {
  userLocation: Coordinates | null;
  userHeading: number;
  onPOISelect: (poi: PointOfInterest) => void;
  maxDistance?: number;
  zoomLevel?: number;
  enabledTypes?: Set<POIType>;
}

interface HikARSceneProps {
  sceneNavigator?: {
    viroAppProps?: ViroAppProps;
  };
}

const HikARScene: React.FC<HikARSceneProps> = ({ sceneNavigator }) => {
  // Get props from viroAppProps (allows dynamic updates)
  const props = sceneNavigator?.viroAppProps;
  const userLocation = props?.userLocation ?? null;
  const userHeading = props?.userHeading ?? 0;
  const onPOISelect = props?.onPOISelect;
  const maxDistance = props?.maxDistance ?? 10000;
  const zoomLevel = props?.zoomLevel ?? 1;
  const enabledTypes = props?.enabledTypes;

  const [nearbyPOIs, setNearbyPOIs] = useState<PointOfInterest[]>([]);
  const [trackingState, setTrackingState] = useState<string>('TRACKING_UNAVAILABLE');
  const [debugText, setDebugText] = useState('Initializing AR...');

  // Filter and sort POIs based on user location and enabled types
  useEffect(() => {
    if (userLocation) {
      let filtered = filterPOIsByDistance(
        redRiverGorgePOIs,
        userLocation,
        maxDistance
      );

      // Filter by enabled types if provided
      if (enabledTypes) {
        filtered = filtered.filter(poi => enabledTypes.has(poi.type));
      }

      // Limit to closest N markers to prevent render overload
      // filterPOIsByDistance already sorts by distance
      const limited = filtered.slice(0, MAX_VISIBLE_MARKERS);

      setNearbyPOIs(limited);
      setDebugText(`${limited.length}/${filtered.length} POIs`);
    } else {
      setDebugText('Waiting for location...');
    }
  }, [userLocation, maxDistance, enabledTypes]);

  const handleTrackingUpdated = useCallback(
    (state: number, _reason: number) => {
      switch (state) {
        case ViroTrackingStateConstants.TRACKING_NORMAL:
          setTrackingState('TRACKING');
          break;
        case ViroTrackingStateConstants.TRACKING_LIMITED:
          setTrackingState('LIMITED');
          break;
        case ViroTrackingStateConstants.TRACKING_UNAVAILABLE:
          setTrackingState('UNAVAILABLE');
          break;
        default:
          setTrackingState('UNKNOWN');
      }
    },
    []
  );

  const handlePOISelect = useCallback(
    (poi: PointOfInterest) => {
      if (onPOISelect) {
        onPOISelect(poi);
      }
    },
    [onPOISelect]
  );

  // Calculate AR positions for each POI
  const getMarkerPosition = (poi: PointOfInterest): [number, number, number] => {
    if (!userLocation) {
      return [0, 0, -5]; // Default position
    }
    return gpsToARPosition(userLocation, poi.coordinates, userHeading);
  };

  // Calculate vertical stacking offsets for overlapping markers
  const stackingOffsets = useMemo(() => {
    if (!userLocation || nearbyPOIs.length === 0) {
      return new Map<string, number>();
    }

    // Calculate bearing for each POI
    const poiWithBearings = nearbyPOIs.map(poi => ({
      poi,
      bearing: calculateBearing(userLocation, poi.coordinates),
    }));

    // Sort by bearing to group nearby markers
    poiWithBearings.sort((a, b) => a.bearing - b.bearing);

    const offsets = new Map<string, number>();
    let currentGroup: { poiId: string; bearing: number }[] = [];
    let groupBaseBearing = poiWithBearings[0]?.bearing ?? 0;

    const assignGroupOffsets = (group: { poiId: string; bearing: number }[]) => {
      // Within a group, closer POIs get lower offset (they're rendered in front)
      group.forEach((item, idx) => {
        offsets.set(item.poiId, idx * 1.8); // 1.8 meters vertical offset per overlap
      });
    };

    for (const item of poiWithBearings) {
      // Handle wrap-around at 360 degrees
      let bearingDiff = Math.abs(item.bearing - groupBaseBearing);
      if (bearingDiff > 180) bearingDiff = 360 - bearingDiff;

      if (bearingDiff <= OVERLAP_THRESHOLD_DEGREES) {
        currentGroup.push({ poiId: item.poi.id, bearing: item.bearing });
      } else {
        // Finish current group and start new one
        if (currentGroup.length > 0) {
          assignGroupOffsets(currentGroup);
        }
        currentGroup = [{ poiId: item.poi.id, bearing: item.bearing }];
        groupBaseBearing = item.bearing;
      }
    }

    // Handle last group
    if (currentGroup.length > 0) {
      assignGroupOffsets(currentGroup);
    }

    return offsets;
  }, [userLocation, nearbyPOIs]);

  return (
    <ViroARScene onTrackingUpdated={handleTrackingUpdated}>
      {/* Ambient lighting for the scene */}
      <ViroAmbientLight color="#FFFFFF" intensity={1000} />

      {/* Debug/Status text (can be hidden in production) */}
      <ViroText
        text={`${debugText}\nTracking: ${trackingState}`}
        position={[0, 3, -5]}
        style={{
          fontFamily: 'Arial',
          fontSize: 12,
          color: '#FFFFFF',
          textAlign: 'center',
        }}
        width={4}
        height={0.5}
      />

      {/* Render POI markers */}
      {userLocation &&
        nearbyPOIs.map((poi, index) => {
          const position = getMarkerPosition(poi);
          // Calculate distance in AR space for scaling (x-z plane)
          const scaledDistance = Math.sqrt(position[0] ** 2 + position[2] ** 2);
          // Get stacking offset for overlapping markers
          const stackOffset = stackingOffsets.get(poi.id) ?? 0;
          return (
            <POIMarker
              key={poi.id}
              poi={poi}
              position={position}
              scaledDistance={scaledDistance}
              zoomLevel={zoomLevel}
              onSelect={handlePOISelect}
              stackOffset={stackOffset}
            />
          );
        })}

      {/* Compass direction indicators */}
      <ViroNode position={[0, 1, -10]}>
        <ViroText
          text="N"
          position={[0, 0, 0]}
          style={{
            fontFamily: 'Arial',
            fontSize: 24,
            fontWeight: 'bold',
            color: '#FF0000',
            textAlign: 'center',
          }}
          width={1}
          height={0.5}
        />
      </ViroNode>
    </ViroARScene>
  );
};

export default HikARScene;
