import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { ElevationSlope } from '../../geo/units';

interface ElevationSlopeIconProps {
  slope: ElevationSlope;
  size?: number;
  color?: string;
}

export function ElevationSlopeIcon({
  slope,
  size = 12,
  color,
}: ElevationSlopeIconProps) {
  const stroke =
    color ??
    (slope === 'up' ? '#86EFAC' : slope === 'down' ? '#F0B429' : 'rgba(255,255,255,0.72)');
  const path =
    slope === 'up'
      ? 'M3 16 L8 12 L12 14 L21 6'
      : slope === 'down'
        ? 'M3 7 L8 11 L12 9 L21 17'
        : 'M3 12 H21';

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={path}
        stroke={stroke}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
