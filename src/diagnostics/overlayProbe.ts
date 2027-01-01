import { LaidOutMarker } from '../ar/declutter';
import { LaidOutEdgeIndicator } from '../ar/edgeIndicators';

export interface OverlayCounts {
  labels: number;
  edgePills: number;
  clusters: number;
}

export interface MarkMarker {
  id: string;
  name: string;
  anchorX: number;
  anchorY: number;
  labelX: number;
  labelY: number;
  tier: number;
  edgeSide: 'left' | 'right' | null;
}

let counts: OverlayCounts = { labels: 0, edgePills: 0, clusters: 0 };
let markers: MarkMarker[] = [];
let previousSlots = new Map<string, number>();
let previousSides = new Map<string, 'left' | 'right'>();
let previousClusters = new Set<string>();

export function publishOverlayLayout(
  laidOut: LaidOutMarker[],
  edges: LaidOutEdgeIndicator[],
  log?: (type: string, payload: Record<string, unknown>) => void,
): void {
  const nextMarkers: MarkMarker[] = [];
  const nextSlots = new Map<string, number>();
  const nextClusters = new Set<string>();
  let labels = 0;
  let clusters = 0;

  for (const marker of laidOut) {
    if (marker.kind === 'label') {
      labels += 1;
      const tier = Math.max(
        0,
        Math.round((marker.anchorY - marker.y) / 58),
      );
      nextMarkers.push({
        id: marker.id,
        name: marker.item?.poi.name ?? marker.id,
        anchorX: marker.anchorX,
        anchorY: marker.anchorY,
        labelX: marker.x,
        labelY: marker.y,
        tier,
        edgeSide: null,
      });
      const previous = previousSlots.get(marker.id);
      if (previous != null && previous !== tier) {
        log?.('label_slot', {
          poiId: marker.id,
          from: previous,
          to: tier,
        });
      }
      nextSlots.set(marker.id, tier);
    } else if (marker.kind === 'cluster') {
      clusters += 1;
      nextClusters.add(marker.id);
    }
  }

  const nextSides = new Map<string, 'left' | 'right'>();
  for (const edge of edges) {
    nextSides.set(edge.item.poi.id, edge.side);
    nextMarkers.push({
      id: edge.item.poi.id,
      name: edge.item.poi.name,
      anchorX: edge.item.x,
      anchorY: edge.item.y,
      labelX: edge.x,
      labelY: edge.y,
      tier: 0,
      edgeSide: edge.side,
    });
    const previous = previousSides.get(edge.item.poi.id);
    if (previous && previous !== edge.side) {
      log?.('edge_side_flip', {
        poiId: edge.item.poi.id,
        from: previous,
        to: edge.side,
      });
    }
  }

  if (log && previousClusters.size > 0) {
    for (const id of nextClusters) {
      if (!previousClusters.has(id)) {
        log('cluster_merge', { clusterId: id });
      }
    }
    for (const id of previousClusters) {
      if (!nextClusters.has(id)) {
        log('cluster_split', { clusterId: id });
      }
    }
  }

  counts = { labels, edgePills: edges.length, clusters };
  markers = nextMarkers;
  previousSlots = nextSlots;
  previousSides = nextSides;
  previousClusters = nextClusters;
}

export function getOverlayCounts(): OverlayCounts {
  return counts;
}

export function getMarkMarkers(): MarkMarker[] {
  return markers;
}
