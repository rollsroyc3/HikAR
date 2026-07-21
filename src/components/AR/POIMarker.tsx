// AR POI Marker component - PeakVisor-style angled labels with borders
import React, { useRef, useEffect, useState } from 'react';
import {
  ViroNode,
  ViroText,
  ViroFlexView,
} from '@reactvision/react-viro';
import { PointOfInterest, POICategory, POI_CATEGORY_MAP } from '../../types';
import { formatDistanceMiles } from '../../utils/location';

// Position smoothing factor: lower = smoother but more lag
const POSITION_SMOOTHING = 0.15;

// Category colors for borders
const CATEGORY_COLORS: Record<POICategory, string> = {
  attraction: '#FF6B00',
  trail: '#28A745',
  facility: '#007BFF',
  safety: '#DC3545',
  business: '#FFC107',
};

interface POIMarkerProps {
  poi: PointOfInterest;
  position: [number, number, number];
  onSelect: (poi: PointOfInterest) => void;
  scaledDistance?: number;
  zoomLevel?: number;
  stackOffset?: number; // Vertical offset for stacking overlapping markers
}

const POIMarker: React.FC<POIMarkerProps> = ({ poi, position, onSelect, scaledDistance, zoomLevel = 1, stackOffset = 0 }) => {
  const category = POI_CATEGORY_MAP[poi.type];
  const borderColor = CATEGORY_COLORS[category];
  
  // Smoothed position for stabilization
  const smoothedPos = useRef<[number, number, number]>([position[0], position[1] + stackOffset, position[2]]);
  const [displayPos, setDisplayPos] = useState<[number, number, number]>([position[0], position[1] + stackOffset, position[2]]);
  
  // Smooth position updates to reduce hand shake jitter
  useEffect(() => {
    const targetPos: [number, number, number] = [position[0], position[1] + stackOffset, position[2]];
    
    // Apply exponential smoothing
    smoothedPos.current = [
      smoothedPos.current[0] + (targetPos[0] - smoothedPos.current[0]) * POSITION_SMOOTHING,
      smoothedPos.current[1] + (targetPos[1] - smoothedPos.current[1]) * POSITION_SMOOTHING,
      smoothedPos.current[2] + (targetPos[2] - smoothedPos.current[2]) * POSITION_SMOOTHING,
    ];
    
    setDisplayPos([...smoothedPos.current] as [number, number, number]);
  }, [position, stackOffset]);
  
  // Format distance - poi.distance is set by filterPOIsByDistance
  const distanceText = typeof poi.distance === 'number' && poi.distance > 0 
    ? formatDistanceMiles(poi.distance) 
    : '';

  // Scale based on distance, then apply user zoom
  // Larger base scale for better readability at distance
  const baseScale = 1.4;
  const distanceScale = scaledDistance ? Math.min(1 + (scaledDistance / 30), 2.0) : 1;
  const finalScale = baseScale * distanceScale * zoomLevel;
  const scale: [number, number, number] = [finalScale, finalScale, finalScale];

  // Consistent 45 degree angle for all markers
  const pillAngle = 45;

  const handleClick = () => {
    onSelect(poi);
  };

  // Format display text: "Name 1.2mi"
  // Truncate name to ensure distance always fits at the end
  const distanceSuffix = distanceText ? `  ${distanceText}` : '';
  const maxNameLength = 35;
  const displayName = poi.name.length > maxNameLength ? poi.name.substring(0, maxNameLength - 3) + '...' : poi.name;
  const labelText = `${displayName}${distanceSuffix}`;

  // Label dimensions - dynamic width based on FULL text length including distance
  const charWidth = 0.06; // approximate width per character
  const minWidth = 0.8;
  const maxWidth = 4.5;
  const nameWidth = displayName.length * charWidth;
  const distanceWidth = distanceSuffix.length * charWidth;
  const calculatedWidth = nameWidth + distanceWidth + 0.5; // extra padding for text
  const labelWidth = Math.min(Math.max(calculatedWidth, minWidth), maxWidth);
  const labelHeight = 0.22;
  const borderThickness = 0.04;
  const lineHeight = 0.35;

  return (
    <ViroNode
      position={displayPos}
      scale={scale}
      onClick={handleClick}
      transformBehaviors={['billboard']}
    >
      {/* Pointer line - overlaps slightly into label for solid connection */}
      <ViroFlexView
        position={[0, lineHeight / 2 - 0.02, 0]}
        width={0.04}
        height={lineHeight}
        style={{ backgroundColor: borderColor }}
      />

      {/* Rotated label - pivot at bottom-left corner */}
      <ViroNode position={[0, lineHeight - 0.05, 0]} rotation={[0, 0, pillAngle]}>
        {/* White background */}
        <ViroFlexView
          position={[labelWidth / 2, labelHeight / 2, 0]}
          width={labelWidth}
          height={labelHeight}
          style={{ backgroundColor: '#FFFFFF' }}
        />

        {/* Colored bottom line */}
        <ViroFlexView
          position={[labelWidth / 2, borderThickness / 2, 0.005]}
          width={labelWidth}
          height={borderThickness}
          style={{ backgroundColor: borderColor }}
        />

        {/* Label text - nudged down to visually center */}
        <ViroText
          text={labelText}
          position={[labelWidth / 2, labelHeight / 2 - 0.03, 0.01]}
          style={{
            fontFamily: 'Arial',
            fontSize: 14,
            fontWeight: 'bold',
            color: '#222222',
            textAlign: 'center',
            textAlignVertical: 'center',
          }}
          width={labelWidth - borderThickness * 4 + 50}
          height={labelHeight}
        />
      </ViroNode>
    </ViroNode>
  );
};

export default POIMarker;
