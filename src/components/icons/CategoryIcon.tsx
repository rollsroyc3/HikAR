import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { ALL_CATEGORIES, CATEGORY_COLORS, PoiCategory } from '../../types';

/** Stable icon ids used by tests so a category never falls back to a dash. */
export const CATEGORY_ICON_MARKS: Record<PoiCategory, string> = {
  arch: 'arch',
  overlook: 'overlook',
  trailhead: 'trailhead',
  campsite: 'campsite',
  water: 'water',
  waterfall: 'waterfall',
  parking: 'parking',
  junction: 'junction',
  business: 'business',
};

export function categoryIconMark(category: PoiCategory): string {
  const mark = CATEGORY_ICON_MARKS[category];
  return mark && mark !== '-' && mark !== '−' ? mark : CATEGORY_ICON_MARKS.trailhead;
}

export function categoriesMissingIcons(): PoiCategory[] {
  return ALL_CATEGORIES.filter((category) => {
    const mark = categoryIconMark(category);
    return !mark || mark === '-' || mark === '−';
  });
}

interface CategoryIconProps {
  category: PoiCategory;
  size?: number;
  color?: string;
  muted?: boolean;
}

export function CategoryIcon({
  category,
  size = 14,
  color,
  muted = false,
}: CategoryIconProps) {
  const stroke = color ?? (muted ? 'rgba(255,255,255,0.45)' : CATEGORY_COLORS[category]);
  const sw = 1.6;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {category === 'arch' && (
        <Path
          d="M4 19 V12 C4 7 8 4 12 4 C16 4 20 7 20 12 V19"
          stroke={stroke}
          strokeWidth={sw}
          strokeLinecap="round"
        />
      )}
      {category === 'overlook' && (
        <Path
          d="M3 18 L8 9 L11 13 L15 6 L21 18 Z"
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      )}
      {category === 'trailhead' && (
        <>
          <Path d="M12 3 V21" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
          <Path d="M12 6 H19 L17 9 L19 12 H12" stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
        </>
      )}
      {category === 'campsite' && (
        <Path
          d="M4 19 L12 5 L20 19 Z M12 5 V19"
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      )}
      {category === 'water' && (
        <Path
          d="M12 3 C12 3 6 11 6 15 A6 6 0 0 0 18 15 C18 11 12 3 12 3 Z"
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      )}
      {category === 'waterfall' && (
        <>
          <Path d="M5 5 H19" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
          <Path d="M8 5 V14" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
          <Path d="M12 5 V17" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
          <Path d="M16 5 V13" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
          <Path
            d="M7 19 C9 17 11 20 13 18 C15 16 17 19 18 18"
            stroke={stroke}
            strokeWidth={sw}
            strokeLinecap="round"
          />
        </>
      )}
      {category === 'parking' && (
        <>
          <Rect x="5" y="4" width="14" height="16" rx="2" stroke={stroke} strokeWidth={sw} />
          <Path d="M10 16 V8 H13.2 A2.4 2.4 0 0 1 13.2 12.8 H10" stroke={stroke} strokeWidth={sw} />
        </>
      )}
      {category === 'junction' && (
        <Path
          d="M12 21 V12 M12 12 L6 4 M12 12 L18 4"
          stroke={stroke}
          strokeWidth={sw}
          strokeLinecap="round"
        />
      )}
      {category === 'business' && (
        <>
          <Path d="M4 10 H20 V20 H4 Z" stroke={stroke} strokeWidth={sw} />
          <Path d="M4 10 L6 5 H18 L20 10" stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
          <Path d="M10 20 V14 H14 V20" stroke={stroke} strokeWidth={sw} />
        </>
      )}
      {muted && category !== 'parking' && (
        <Circle cx="12" cy="12" r="0.1" fill={stroke} />
      )}
    </Svg>
  );
}
