import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

export function EyeIcon({
  size = 14,
  color = '#fff',
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M2.5 12 C5.5 7 8.5 5 12 5 C15.5 5 18.5 7 21.5 12 C18.5 17 15.5 19 12 19 C8.5 19 5.5 17 2.5 12 Z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Circle cx="12" cy="12" r="2.4" stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}
