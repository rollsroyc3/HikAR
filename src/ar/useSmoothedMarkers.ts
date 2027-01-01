import { useMemo, useRef } from 'react';
import { ProjectedPoi } from '../types';
import { createScreenFilter, OneEuroFilter } from '../geo/oneEuro';

const RESET_JUMP_PX = 48;

interface MarkerFilter {
  x: OneEuroFilter;
  y: OneEuroFilter;
  onScreen: boolean;
  rawX: number;
  rawY: number;
}

export function useSmoothedMarkers(
  items: ProjectedPoi[],
  paused = false,
): ProjectedPoi[] {
  const filters = useRef(new Map<string, MarkerFilter>());
  const frozen = useRef(items);
  const wasPaused = useRef(paused);

  return useMemo(() => {
    if (paused) {
      wasPaused.current = true;
      return frozen.current;
    }
    if (wasPaused.current) {
      filters.current.clear();
      wasPaused.current = false;
    }

    const now = Date.now();
    const seen = new Set<string>();
    const smoothed = items.map((item) => {
      seen.add(item.poi.id);
      const previous = filters.current.get(item.poi.id);
      const enteredScreen = previous != null && item.onScreen && !previous.onScreen;
      const jumped =
        previous != null &&
        (Math.abs(item.x - previous.rawX) > RESET_JUMP_PX ||
          Math.abs(item.y - previous.rawY) > RESET_JUMP_PX);
      const pair =
        !previous || enteredScreen || jumped
          ? {
              x: createScreenFilter(),
              y: createScreenFilter(),
              onScreen: item.onScreen,
              rawX: item.x,
              rawY: item.y,
            }
          : previous;

      pair.onScreen = item.onScreen;
      pair.rawX = item.x;
      pair.rawY = item.y;
      filters.current.set(item.poi.id, pair);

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
    frozen.current = smoothed;
    return smoothed;
  }, [items, paused]);
}
