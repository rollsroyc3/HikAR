import { ProjectedPoi } from '../types';

export const LABEL_WIDTH = 168;
export const LABEL_HEIGHT = 50;
export const LABEL_GAP = 8;
export const DOT_HIT = 28;
export const CHIP_SIZE = 28;
export const CHIP_GAP = 6;
export const MAX_LABELS_PER_CLUSTER = 2;
export const MAX_CHIP_STACK = 3;
export const CLUSTER_RADIUS_PX = 54;
export const LEADER_ANCHOR_MARGIN_PX = 4;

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
  screenWidth?: number;
  screenHeight?: number;
}

export interface MarkerBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function markerBox(marker: LaidOutMarker): MarkerBox {
  if (marker.kind === 'dot') {
    return {
      left: marker.x - DOT_HIT / 2,
      top: marker.y - DOT_HIT / 2,
      right: marker.x + DOT_HIT / 2,
      bottom: marker.y + DOT_HIT / 2,
    };
  }
  if (marker.kind === 'cluster') {
    return {
      left: marker.x - 22,
      top: marker.y - 14,
      right: marker.x + 22,
      bottom: marker.y + 14,
    };
  }
  return {
    left: marker.x - LABEL_WIDTH / 2,
    top: marker.y - LABEL_HEIGHT / 2,
    right: marker.x + LABEL_WIDTH / 2,
    bottom: marker.y + LABEL_HEIGHT / 2,
  };
}

export function boxesIntersect(a: MarkerBox, b: MarkerBox): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function clampChipCenter(
  x: number,
  y: number,
  _screenWidth: number,
  screenHeight: number,
): { x: number; y: number } {
  const half = CHIP_SIZE / 2;
  return {
    // Keep the projected x so the chip glides with the camera instead of
    // pinning to an edge column and later jumping inward.
    x,
    y: Math.min(screenHeight - half - 8, Math.max(half + 56, y)),
  };
}

function clampLabelCenter(
  x: number,
  y: number,
  _screenWidth: number,
  screenHeight: number,
): { x: number; y: number } {
  const halfH = LABEL_HEIGHT / 2;
  return {
    x,
    y: Math.min(screenHeight - halfH - 8, Math.max(halfH + 56, y)),
  };
}

function priority(item: ProjectedPoi): number {
  return (
    item.poi.notability * 18 +
    (item.visible ? 24 : 0) +
    Math.max(0, 20 - item.distanceMeters / 400)
  );
}

function rankClusterItems(cluster: ProjectedPoi[]): ProjectedPoi[] {
  return [...cluster].sort(
    (a, b) =>
      priority(b) - priority(a) ||
      a.distanceMeters - b.distanceMeters ||
      a.poi.name.localeCompare(b.poi.name),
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

function clusterByProximity(
  items: ProjectedPoi[],
  screenWidth: number,
  screenHeight: number,
): ProjectedPoi[][] {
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
        const hits = cluster.some((member) => {
          const a = clampLabelCenter(member.x, member.y, screenWidth, screenHeight);
          const b = clampLabelCenter(
            candidate.x,
            candidate.y,
            screenWidth,
            screenHeight,
          );
          return (
            Math.hypot(a.x - b.x, a.y - b.y) <= CLUSTER_RADIUS_PX ||
            boxesOverlap(a.x, a.y, b.x, b.y, LABEL_WIDTH, LABEL_HEIGHT)
          );
        });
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
  const sorted = rankClusterItems(cluster);
  const clusterId = `cluster-${sorted
    .map((item) => item.poi.id)
    .sort()
    .join('-')}`;
  const expanded = options.expandedClusterId === clusterId;
  const labelBudget = expanded ? sorted.length : MAX_LABELS_PER_CLUSTER;
  let labels = sorted.slice(0, labelBudget);
  let collapsed = sorted.slice(labelBudget);
  const selectedCollapsed = selectedId
    ? collapsed.find((item) => item.poi.id === selectedId)
    : undefined;
  if (selectedCollapsed && labels.length > 0) {
    const displaced = labels[labels.length - 1];
    labels = rankClusterItems([...labels.slice(0, -1), selectedCollapsed]);
    collapsed = rankClusterItems([
      displaced,
      ...collapsed.filter((item) => item.poi.id !== selectedId),
    ]);
  }
  const laidOut: LaidOutMarker[] = [];

  const screenWidth = options.screenWidth ?? 390;
  const screenHeight = options.screenHeight ?? 844;

  labels.forEach((item, index) => {
    const stagger = index * (LABEL_HEIGHT + LABEL_GAP);
    const clamped = clampLabelCenter(item.x, item.y - stagger, screenWidth, screenHeight);
    laidOut.push({
      id: item.poi.id,
      kind: item.visible || item.poi.id === selectedId ? 'label' : 'dot',
      item,
      anchorX: item.x,
      anchorY: item.y,
      x: clamped.x,
      y: clamped.y,
      showLeader: stagger > 0 || Math.abs(clamped.y - item.y) > 1,
    });
  });

  if (collapsed.length >= 1) {
    const stackedLabels = laidOut.filter((marker) => marker.kind === 'label');
    const lowestLabel = stackedLabels.reduce<LaidOutMarker | null>(
      (lowest, marker) => (!lowest || marker.y > lowest.y ? marker : lowest),
      null,
    );
    const cx =
      lowestLabel?.x ??
      collapsed.reduce((sum, item) => sum + item.x, 0) / collapsed.length;
    const cy = lowestLabel
      ? lowestLabel.y + LABEL_HEIGHT / 2 + 14 + LABEL_GAP
      : collapsed.reduce((sum, item) => sum + item.y, 0) / collapsed.length;
    const clamped = clampLabelCenter(cx, cy, screenWidth, screenHeight);
    laidOut.push({
      id: clusterId,
      kind: 'cluster',
      clusterItems: collapsed,
      anchorX: cx,
      anchorY: cy,
      x: clamped.x,
      y: clamped.y,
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

  const screenWidth = options.screenWidth ?? 390;
  const screenHeight = options.screenHeight ?? 844;
  const laidOut = clusterByProximity(labels, screenWidth, screenHeight).flatMap(
    (cluster) => layoutCluster(cluster, { ...options, screenWidth, screenHeight }),
  );

  const chipClusters = clusterChips(dots, screenWidth, screenHeight);
  for (const cluster of chipClusters) {
    laidOut.push(...layoutChipCluster(cluster, screenWidth, screenHeight));
  }

  return suppressBlockedLeaders(
    resolveRemainingOverlaps(laidOut, screenWidth, screenHeight),
  );
}

function expandBox(box: MarkerBox, margin: number): MarkerBox {
  return {
    left: box.left - margin,
    top: box.top - margin,
    right: box.right + margin,
    bottom: box.bottom + margin,
  };
}

export function leaderAnchorOccluded(
  marker: LaidOutMarker,
  others: LaidOutMarker[],
  margin = LEADER_ANCHOR_MARGIN_PX,
): boolean {
  return others.some((other) => {
    if (other.id === marker.id) {
      return false;
    }
    if (other.kind !== 'label' && other.kind !== 'cluster') {
      return false;
    }
    const box = expandBox(markerBox(other), margin);
    return (
      marker.anchorX >= box.left &&
      marker.anchorX <= box.right &&
      marker.anchorY >= box.top &&
      marker.anchorY <= box.bottom
    );
  });
}

function leaderHitsMarker(marker: LaidOutMarker, other: LaidOutMarker): boolean {
  if (marker.id === other.id) {
    return false;
  }
  const top = Math.min(marker.anchorY, marker.y);
  const bottom = Math.max(marker.anchorY, marker.y);
  const box = markerBox(other);
  const lineLeft = marker.anchorX - 1;
  const lineRight = marker.anchorX + 1;
  return lineLeft < box.right && lineRight > box.left && top < box.bottom && bottom > box.top;
}

export function suppressBlockedLeaders(markers: LaidOutMarker[]): LaidOutMarker[] {
  return markers.map((marker) => {
    if (!marker.showLeader) {
      return marker;
    }
    const blocked =
      leaderAnchorOccluded(marker, markers) ||
      markers.some((other) => leaderHitsMarker(marker, other));
    return blocked ? { ...marker, showLeader: false } : marker;
  });
}

function clusterChips(
  items: ProjectedPoi[],
  screenWidth: number,
  screenHeight: number,
): ProjectedPoi[][] {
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
        const hits = cluster.some((member) => {
          const a = clampChipCenter(member.x, member.y, screenWidth, screenHeight);
          const b = clampChipCenter(
            candidate.x,
            candidate.y,
            screenWidth,
            screenHeight,
          );
          return Math.hypot(a.x - b.x, a.y - b.y) < CHIP_SIZE + CHIP_GAP;
        });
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

function layoutChipCluster(
  cluster: ProjectedPoi[],
  screenWidth: number,
  screenHeight: number,
): LaidOutMarker[] {
  const sorted = [...cluster].sort(
    (a, b) => priority(b) - priority(a) || a.distanceMeters - b.distanceMeters,
  );
  const visible = sorted.slice(0, MAX_CHIP_STACK);
  const collapsed = sorted.slice(MAX_CHIP_STACK);
  const laidOut: LaidOutMarker[] = visible.map((item, index) => {
    const stagger = index * (CHIP_SIZE + CHIP_GAP);
    // Nudge later chips sideways so a tight bearing group does not become a tower.
    const spread = index === 0 ? 0 : (index % 2 === 0 ? 1 : -1) * (CHIP_SIZE + CHIP_GAP);
    const clamped = clampChipCenter(
      item.x + spread,
      item.y + stagger,
      screenWidth,
      screenHeight,
    );
    return {
      id: item.poi.id,
      kind: 'dot' as const,
      item,
      anchorX: item.x,
      anchorY: item.y,
      x: clamped.x,
      y: clamped.y,
      showLeader:
        (stagger > 0 || Math.abs(spread) > 1) &&
        Math.abs(clamped.y - item.y) > CHIP_SIZE,
    };
  });

  if (collapsed.length > 0) {
    const cx = collapsed.reduce((sum, item) => sum + item.x, 0) / collapsed.length;
    const cy = collapsed.reduce((sum, item) => sum + item.y, 0) / collapsed.length;
    const clamped = clampChipCenter(
      cx + CHIP_SIZE + CHIP_GAP,
      cy + MAX_CHIP_STACK * (CHIP_SIZE + CHIP_GAP),
      screenWidth,
      screenHeight,
    );
    laidOut.push({
      id: clusterIdFor(collapsed),
      kind: 'cluster',
      clusterItems: collapsed,
      anchorX: cx,
      anchorY: cy,
      x: clamped.x,
      y: clamped.y,
      showLeader: false,
    });
  }

  return laidOut;
}

function markerHalfHeight(marker: LaidOutMarker): number {
  if (marker.kind === 'dot') {
    return DOT_HIT / 2;
  }
  if (marker.kind === 'cluster') {
    return 14;
  }
  return LABEL_HEIGHT / 2;
}

function nudgeBelow(
  marker: LaidOutMarker,
  above: LaidOutMarker,
  screenWidth: number,
  screenHeight: number,
): LaidOutMarker {
  const nextY =
    above.y + markerHalfHeight(above) + markerHalfHeight(marker) + LABEL_GAP;
  if (marker.kind === 'label') {
    const next = clampLabelCenter(marker.x, nextY, screenWidth, screenHeight);
    return { ...marker, y: next.y, showLeader: true };
  }
  const next = clampChipCenter(marker.x, nextY, screenWidth, screenHeight);
  return { ...marker, y: next.y };
}

function resolveRemainingOverlaps(
  markers: LaidOutMarker[],
  screenWidth: number,
  screenHeight: number,
): LaidOutMarker[] {
  const resolved = markers.map((marker) => ({ ...marker }));
  for (let pass = 0; pass < 6; pass++) {
    let moved = false;
    for (let i = 0; i < resolved.length; i++) {
      for (let j = i + 1; j < resolved.length; j++) {
        if (!boxesIntersect(markerBox(resolved[i]), markerBox(resolved[j]))) {
          continue;
        }
        const a = resolved[i];
        const b = resolved[j];
        if (a.kind === 'label' && b.kind === 'label') {
          const lowerIndex = a.y <= b.y ? j : i;
          const upper = lowerIndex === j ? a : b;
          resolved[lowerIndex] = nudgeBelow(
            resolved[lowerIndex],
            upper,
            screenWidth,
            screenHeight,
          );
          moved = true;
          continue;
        }
        const label = a.kind === 'label' ? a : b.kind === 'label' ? b : null;
        if (!label) {
          continue;
        }
        const otherIndex = label === a ? j : i;
        resolved[otherIndex] = nudgeBelow(
          resolved[otherIndex],
          label,
          screenWidth,
          screenHeight,
        );
        moved = true;
      }
    }
    if (!moved) {
      break;
    }
  }
  return resolved;
}

export function clusterIdFor(items: ProjectedPoi[]): string {
  return `cluster-${items
    .map((item) => item.poi.id)
    .sort()
    .join('-')}`;
}
