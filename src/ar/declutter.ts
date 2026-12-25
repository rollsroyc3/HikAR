import { ProjectedPoi } from '../types';

export const LABEL_WIDTH = 168;
export const LABEL_HEIGHT = 40;
export const LABEL_GAP = 8;
export const DOT_HIT = 28;
export const MAX_LABELS_PER_CLUSTER = 2;
export const CLUSTER_RADIUS_PX = 54;

export type MarkerKind = 'label' | 'dot' | 'cluster';

export interface LaidOutMarker {
  id: string;
  kind: MarkerKind;
  item?: ProjectedPoi;
  clusterItems?: ProjectedPoi[];
  anchorX: number;
  anchorY: number;
  x: number;
  y: number;
  showLeader: boolean;
}

export interface DeclutterOptions {
  selectedId?: string | null;
  expandedClusterId?: string | null;
  hideBehindRidge?: boolean;
}

function priority(item: ProjectedPoi, selectedId?: string | null): number {
  const selectedBoost = item.poi.id === selectedId ? 1000 : 0;
  return (
    selectedBoost +
    item.poi.notability * 18 +
    (item.visible ? 24 : 0) +
    Math.max(0, 20 - item.distanceMeters / 400)
  );
}

function boxesOverlap(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  width: number,
  height: number,
): boolean {
  return Math.abs(ax - bx) < width * 0.78 && Math.abs(ay - by) < height * 0.9;
}

function clusterByProximity(items: ProjectedPoi[]): ProjectedPoi[][] {
  const remaining = [...items];
  const clusters: ProjectedPoi[][] = [];

  while (remaining.length > 0) {
    const seed = remaining.shift()!;
    const cluster = [seed];
    let grew = true;
    while (grew) {
      grew = false;
      for (let i = remaining.length - 1; i >= 0; i--) {
        const candidate = remaining[i];
        const hits = cluster.some(
          (member) =>
            Math.hypot(member.x - candidate.x, member.y - candidate.y) <=
              CLUSTER_RADIUS_PX ||
            boxesOverlap(
              member.x,
              member.y,
              candidate.x,
              candidate.y,
              LABEL_WIDTH,
              LABEL_HEIGHT,
            ),
        );
        if (hits) {
          cluster.push(candidate);
          remaining.splice(i, 1);
          grew = true;
        }
      }
    }
    clusters.push(cluster);
  }

  return clusters;
}

function layoutCluster(
  cluster: ProjectedPoi[],
  options: DeclutterOptions,
): LaidOutMarker[] {
  const selectedId = options.selectedId ?? null;
  const sorted = [...cluster].sort(
    (a, b) => priority(b, selectedId) - priority(a, selectedId),
  );
  const clusterId = `cluster-${sorted
    .map((item) => item.poi.id)
    .sort()
    .join('-')}`;
  const expanded = options.expandedClusterId === clusterId;
  const labelBudget = expanded ? sorted.length : MAX_LABELS_PER_CLUSTER;
  const labels = sorted.slice(0, labelBudget);
  const collapsed = sorted.slice(labelBudget);
  const laidOut: LaidOutMarker[] = [];

  labels.forEach((item, index) => {
    const stagger = index * (LABEL_HEIGHT + LABEL_GAP);
    laidOut.push({
      id: item.poi.id,
      kind: item.visible || item.poi.id === selectedId ? 'label' : 'dot',
      item,
      anchorX: item.x,
      anchorY: item.y,
      x: item.x,
      y: item.y - stagger,
      showLeader: stagger > 0,
    });
  });

  if (collapsed.length === 1) {
    const item = collapsed[0];
    laidOut.push({
      id: item.poi.id,
      kind: 'dot',
      item,
      anchorX: item.x,
      anchorY: item.y,
      x: item.x,
      y: item.y,
      showLeader: false,
    });
  } else if (collapsed.length > 1) {
    const cx =
      collapsed.reduce((sum, item) => sum + item.x, 0) / collapsed.length;
    const cy =
      collapsed.reduce((sum, item) => sum + item.y, 0) / collapsed.length;
    laidOut.push({
      id: clusterId,
      kind: 'cluster',
      clusterItems: collapsed,
      anchorX: cx,
      anchorY: cy,
      x: cx,
      y: cy + LABEL_HEIGHT,
      showLeader: false,
    });
  }

  if (expanded && collapsed.length === 0) {
    const cx = sorted.reduce((sum, item) => sum + item.x, 0) / sorted.length;
    const cy = sorted.reduce((sum, item) => sum + item.y, 0) / sorted.length;
    laidOut.push({
      id: clusterId,
      kind: 'cluster',
      clusterItems: sorted,
      anchorX: cx,
      anchorY: cy,
      x: cx,
      y: cy + LABEL_HEIGHT * (sorted.length + 0.4),
      showLeader: false,
    });
  }

  return laidOut;
}

export function declutterMarkers(
  items: ProjectedPoi[],
  options: DeclutterOptions = {},
): LaidOutMarker[] {
  const visibleItems = items.filter((item) => {
    if (!item.onScreen) {
      return false;
    }
    if (options.hideBehindRidge && !item.visible && item.poi.id !== options.selectedId) {
      return false;
    }
    return true;
  });

  const labels = visibleItems.filter(
    (item) => item.visible || item.poi.id === options.selectedId,
  );
  const dots = visibleItems.filter(
    (item) => !item.visible && item.poi.id !== options.selectedId,
  );

  const laidOut = clusterByProximity(labels).flatMap((cluster) =>
    layoutCluster(cluster, options),
  );

  for (const item of dots) {
    laidOut.push({
      id: item.poi.id,
      kind: 'dot',
      item,
      anchorX: item.x,
      anchorY: item.y,
      x: item.x,
      y: item.y,
      showLeader: false,
    });
  }

  return laidOut;
}

export function clusterIdFor(items: ProjectedPoi[]): string {
  return `cluster-${items
    .map((item) => item.poi.id)
    .sort()
    .join('-')}`;
}
