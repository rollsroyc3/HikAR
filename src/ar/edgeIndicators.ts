import { ProjectedPoi, UnitsSystem } from '../types';
import { formatDistance } from '../geo/units';

export function formatEdgeIndicatorDistance(
  distanceMeters: number,
  units: UnitsSystem,
): string {
  return formatDistance(distanceMeters, units);
}

export const MAX_EDGE_INDICATORS_PER_SIDE = 3;
export const EDGE_INDICATOR_SLOT_PX = 48;
export const EDGE_INDICATOR_WIDTH = 108;
export const EDGE_INDICATOR_HEIGHT = 32;
export const EDGE_INDICATOR_INSET = 10;
export const EDGE_INDICATOR_BEHIND_RIDGE_OPACITY = 0.65;

export interface EdgeIndicatorAppearance {
  behindRidge: boolean;
  opacity: number;
  borderStyle: 'solid' | 'dashed';
}

export function edgeIndicatorAppearance(visible: boolean): EdgeIndicatorAppearance {
  if (visible) {
    return {
      behindRidge: false,
      opacity: 1,
      borderStyle: 'solid',
    };
  }
  return {
    behindRidge: true,
    opacity: EDGE_INDICATOR_BEHIND_RIDGE_OPACITY,
    borderStyle: 'dashed',
  };
}

export interface LaidOutEdgeIndicator {
  item: ProjectedPoi;
  side: 'left' | 'right';
  x: number;
  y: number;
}

export interface EdgeIndicatorBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function priority(item: ProjectedPoi): number {
  return item.poi.notability * 18 + Math.max(0, 20 - item.distanceMeters / 400);
}

export function edgeIndicatorBox(indicator: LaidOutEdgeIndicator): EdgeIndicatorBox {
  return {
    left: indicator.x,
    top: indicator.y,
    right: indicator.x + EDGE_INDICATOR_WIDTH,
    bottom: indicator.y + EDGE_INDICATOR_HEIGHT,
  };
}

export function edgeBoxesOverlap(a: EdgeIndicatorBox, b: EdgeIndicatorBox): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function layoutSide(
  items: ProjectedPoi[],
  side: 'left' | 'right',
  screenWidth: number,
  screenHeight: number,
): LaidOutEdgeIndicator[] {
  const chosen = [...items]
    .sort((a, b) => priority(b) - priority(a) || a.distanceMeters - b.distanceMeters)
    .slice(0, MAX_EDGE_INDICATORS_PER_SIDE)
    .sort((a, b) => a.y - b.y || a.poi.name.localeCompare(b.poi.name));

  const minTop = 88;
  const maxTop = Math.max(minTop, screenHeight - 140);
  const x =
    side === 'left'
      ? EDGE_INDICATOR_INSET
      : screenWidth - EDGE_INDICATOR_WIDTH - EDGE_INDICATOR_INSET;
  const laidOut: LaidOutEdgeIndicator[] = [];

  for (const item of chosen) {
    const preferred = Math.min(maxTop, Math.max(minTop, item.y - EDGE_INDICATOR_HEIGHT / 2));
    const previous = laidOut[laidOut.length - 1];
    const top = previous
      ? Math.max(preferred, previous.y + EDGE_INDICATOR_SLOT_PX)
      : preferred;
    laidOut.push({ item, side, x, y: Math.min(top, maxTop) });
  }

  // If the last slots collided with the bottom, walk back up so every gap stays >= 44 px.
  for (let i = laidOut.length - 2; i >= 0; i--) {
    const ceiling = laidOut[i + 1].y - EDGE_INDICATOR_SLOT_PX;
    if (laidOut[i].y > ceiling) {
      laidOut[i] = { ...laidOut[i], y: Math.max(minTop, ceiling) };
    }
  }

  return laidOut;
}

export function layoutEdgeIndicators(
  items: ProjectedPoi[],
  screenWidth: number,
  screenHeight: number,
): LaidOutEdgeIndicator[] {
  const offScreen = items.filter((item) => item.edgeSide != null);
  return [
    ...layoutSide(
      offScreen.filter((item) => item.edgeSide === 'left'),
      'left',
      screenWidth,
      screenHeight,
    ),
    ...layoutSide(
      offScreen.filter((item) => item.edgeSide === 'right'),
      'right',
      screenWidth,
      screenHeight,
    ),
  ];
}
