import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
}

export function NorthCompassIcon({
  size = 22,
  color = '#F0B429',
  bearingDeg = 0,
}: IconProps & { bearingDeg?: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      style={{ transform: [{ rotate: `${-bearingDeg}deg` }] }}
    >
      <Path d="M12 3 L15.2 12 H8.8 Z" fill={color} />
      <Path d="M12 21 L8.8 12 H15.2 Z" fill="rgba(255,255,255,0.55)" />
    </Svg>
  );
}

export function RecenterIcon({ size = 18, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="3.2" stroke={color} strokeWidth={1.8} />
      <Path
        d="M12 3 V7 M12 17 V21 M3 12 H7 M17 12 H21"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function CarPinIcon({ size = 18, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 14 L6.2 9.2 A2 2 0 0 1 8 8 H16 A2 2 0 0 1 17.8 9.2 L20 14"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path
        d="M3.5 14 H20.5 V17.2 A1.3 1.3 0 0 1 19.2 18.5 H4.8 A1.3 1.3 0 0 1 3.5 17.2 Z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Circle cx="7.2" cy="18.6" r="1.3" fill={color} />
      <Circle cx="16.8" cy="18.6" r="1.3" fill={color} />
    </Svg>
  );
}

export function DownloadTopoIcon({ size = 18, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 4 V14"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
      <Path
        d="M8 11 L12 15 L16 11"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M5 18 H19"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}
