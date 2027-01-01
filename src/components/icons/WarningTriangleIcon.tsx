import React from 'react';
import Svg, { Path } from 'react-native-svg';

export function WarningTriangleIcon({
  size = 12,
  color = '#F0B429',
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3.5 L22 20.5 H2 Z"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path d="M12 9 V14" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M12 17.2 V17.4" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}
