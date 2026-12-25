import { useMemo, useRef } from 'react';
import { ProjectedPoi } from '../types';
import { createScreenFilter, OneEuroFilter } from '../geo/oneEuro';

export function useSmoothedMarkers(items: ProjectedPoi[]): ProjectedPoi[] {
  const filters = useRef(new Map<string, { x: OneEuroFilter; y: OneEuroFilter }>());

  return useMemo(() => {
    const now = Date.now();
    const seen = new Set<string>();
    const smoothed = items.map((item) => {
      seen.add(item.poi.id);
      let pair = filters.current.get(item.poi.id);
      if (!pair) {
        pair = { x: createScreenFilter(), y: createScreenFilter() };
        filters.current.set(item.poi.id, pair);
      }
      return {
        ...item,
        x: pair.x.filter(item.x, now),
        y: pair.y.filter(item.y, now),
      };
    });

    for (const id of Array.from(filters.current.keys())) {
      if (!seen.has(id)) {
        filters.current.delete(id);
      }
    }
    return smoothed;
  }, [items]);
}
