export function filterNearbyByQuery<T extends { name: string }>(
  items: T[],
  query: string,
): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return items;
  }
  return items.filter((item) => item.name.toLowerCase().includes(needle));
}

export interface NearbyListRow {
  name: string;
  behindRidge: boolean;
}

export interface NearbyListModel<T extends NearbyListRow> {
  grouped: boolean;
  inSight: T[];
  behindRidge: T[];
  unified: T[];
  matchCount: number;
  inSightCount: number;
  behindRidgeCount: number;
}

/**
 * Nearby tab rows: search matches both in-sight and behind-ridge landmarks.
 * When In sight only is on, keep in-sight matches first and behind-ridge
 * matches in a second group so a name search still finds occluded landmarks.
 */
export function buildNearbyListModel<T extends NearbyListRow>(
  items: T[],
  query: string,
  hideBehindRidge: boolean,
): NearbyListModel<T> {
  const matched = filterNearbyByQuery(items, query);
  const inSight = matched.filter((item) => !item.behindRidge);
  const behindRidge = matched.filter((item) => item.behindRidge);

  if (hideBehindRidge) {
    return {
      grouped: true,
      inSight,
      behindRidge,
      unified: [],
      matchCount: matched.length,
      inSightCount: inSight.length,
      behindRidgeCount: behindRidge.length,
    };
  }

  return {
    grouped: false,
    inSight,
    behindRidge,
    unified: matched,
    matchCount: matched.length,
    inSightCount: inSight.length,
    behindRidgeCount: behindRidge.length,
  };
}

export function nearbyTabCount(nearbyLength: number): number {
  return Number.isFinite(nearbyLength) ? Math.max(0, Math.round(nearbyLength)) : 0;
}
