import { ProjectedPoi } from '../types';
import {
  EDGE_INDICATOR_HEIGHT,
  edgeIndicatorBox,
  LaidOutEdgeIndicator,
  layoutEdgeIndicators,
} from './edgeIndicators';

export const LABEL_WIDTH = 168;
export const LABEL_HEIGHT = 50;
export const LABEL_GAP = 8;
export const DOT_HIT = 28;
export const CHIP_SIZE = 28;
export const CHIP_GAP = 6;
export const MAX_LABELS_PER_CLUSTER = 2;
export const MAX_CHIP_STACK = 3;
export const CLUSTER_RADIUS_PX = 54;
export const CHIP_CLUSTER_RADIUS_PX = 48;
export const CLUSTER_MERGE_RADIUS_PX = 120;
export const LEADER_ANCHOR_MARGIN_PX = 4;
export const LEADER_DISPLACE_PX = 6;
export const CLUSTER_PILL_HALF_WIDTH = 22;
export const CLUSTER_PILL_HALF_HEIGHT = 14;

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
  previousEdges?: LaidOutEdgeIndicator[];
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
      left: marker.x - CLUSTER_PILL_HALF_WIDTH,
      top: marker.y - CLUSTER_PILL_HALF_HEIGHT,
      right: marker.x + CLUSTER_PILL_HALF_WIDTH,
      bottom: marker.y + CLUSTER_PILL_HALF_HEIGHT,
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
    // Keep the projected x so markers glide with the camera across the full width.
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

function clampClusterCenter(
  x: number,
  y: number,
  _screenWidth: number,
  screenHeight: number,
): { x: number; y: number } {
  return {
    x,
    y: Math.min(
      screenHeight - CLUSTER_PILL_HALF_HEIGHT - 8,
      Math.max(CLUSTER_PILL_HALF_HEIGHT + 56, y),
    ),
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
    const clamped = clampLabelCenter(
      item.x,
      item.y - stagger,
      screenWidth,
      screenHeight,
    );
    laidOut.push({
      id: item.poi.id,
      kind: item.visible || item.poi.id === selectedId ? 'label' : 'dot',
      item,
      anchorX: item.x,
      anchorY: item.y,
      x: clamped.x,
      y: clamped.y,
      showLeader: stagger > 0 || Math.abs(clamped.y - item.y) > LEADER_DISPLACE_PX,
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
    const clamped = clampClusterCenter(cx, cy, screenWidth, screenHeight);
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
  const layoutOptions = { ...options, screenWidth, screenHeight };
  const laidOut = clusterByProximity(labels, screenWidth, screenHeight).flatMap(
    (cluster) => layoutCluster(cluster, layoutOptions),
  );

  const chipClusters = clusterChips(dots, screenWidth, screenHeight);
  for (const cluster of chipClusters) {
    laidOut.push(...layoutChipCluster(cluster, screenWidth, screenHeight));
  }

  const merged = mergeNearbyClusters(laidOut, screenWidth, screenHeight);
  const absorbed = absorbCrowdedChips(merged, screenWidth, screenHeight);
  const remerged = mergeNearbyClusters(absorbed, screenWidth, screenHeight);
  const separated = resolveRemainingOverlaps(remerged, screenWidth, screenHeight);
  const mergedAfterLayout = mergeNearbyClusters(
    separated,
    screenWidth,
    screenHeight,
  );
  const settled = resolveRemainingOverlaps(
    mergedAfterLayout,
    screenWidth,
    screenHeight,
  );
  const finalMerged = mergeNearbyClusters(settled, screenWidth, screenHeight);
  return gateLeaderLines(suppressBlockedLeaders(finalMerged));
}

function markerHalfWidth(marker: LaidOutMarker): number {
  if (marker.kind === 'dot') {
    return DOT_HIT / 2;
  }
  if (marker.kind === 'cluster') {
    return CLUSTER_PILL_HALF_WIDTH;
  }
  return LABEL_WIDTH / 2;
}

function markerHitsEdgeSlots(
  marker: LaidOutMarker,
  edges: LaidOutEdgeIndicator[],
): LaidOutEdgeIndicator | undefined {
  const box = markerBox(marker);
  return edges.find((edge) =>
    boxesOverlapWithGap(box, edgeIndicatorBox(edge), LABEL_GAP),
  );
}

function nudgeMarkerClearOfEdge(
  marker: LaidOutMarker,
  edge: LaidOutEdgeIndicator,
  screenWidth: number,
  screenHeight: number,
): LaidOutMarker {
  const halfH = markerHalfHeight(marker);
  const minY = halfH + 56;
  const maxY = screenHeight - halfH - 8;
  const aboveY = edge.y - LABEL_GAP - halfH;
  const belowY = edge.y + EDGE_INDICATOR_HEIGHT + LABEL_GAP + halfH;
  const canAbove = aboveY >= minY;
  const canBelow = belowY <= maxY;
  if (canAbove || canBelow) {
    const nextY =
      canAbove && canBelow
        ? Math.abs(marker.y - aboveY) <= Math.abs(marker.y - belowY)
          ? aboveY
          : belowY
        : canAbove
          ? aboveY
          : belowY;
    const showLeader =
      marker.kind === 'label'
        ? marker.showLeader || Math.abs(nextY - marker.anchorY) > LEADER_DISPLACE_PX
        : marker.showLeader;
    return { ...marker, y: nextY, showLeader };
  }

  const halfW = markerHalfWidth(marker);
  const box = edgeIndicatorBox(edge);
  const nextX =
    edge.side === 'left'
      ? box.right + LABEL_GAP + halfW
      : box.left - LABEL_GAP - halfW;
  const clampedX = Math.min(
    screenWidth - halfW - 4,
    Math.max(halfW + 4, nextX),
  );
  return {
    ...marker,
    x: clampedX,
    showLeader:
      marker.kind === 'label'
        ? marker.showLeader || Math.abs(clampedX - marker.anchorX) > LEADER_DISPLACE_PX
        : marker.showLeader,
  };
}

export function avoidOccupiedEdgeSlots(
  markers: LaidOutMarker[],
  edges: LaidOutEdgeIndicator[],
  screenWidth: number,
  screenHeight: number,
): LaidOutMarker[] {
  if (edges.length === 0 || markers.length === 0) {
    return markers;
  }
  let next = markers.map((marker) => ({ ...marker }));
  for (let pass = 0; pass < 6; pass++) {
    let moved = false;
    next = next.map((marker) => {
      const hit = markerHitsEdgeSlots(marker, edges);
      if (!hit) {
        return marker;
      }
      moved = true;
      return nudgeMarkerClearOfEdge(marker, hit, screenWidth, screenHeight);
    });
    next = resolveRemainingOverlaps(next, screenWidth, screenHeight);
    if (!moved && next.every((marker) => !markerHitsEdgeSlots(marker, edges))) {
      break;
    }
  }
  return next;
}

function handoffSide(
  marker: LaidOutMarker,
  screenWidth: number,
): 'left' | 'right' {
  return marker.x < screenWidth / 2 ? 'left' : 'right';
}

function handoffItemsForMarker(
  marker: LaidOutMarker,
  screenWidth: number,
): ProjectedPoi[] {
  const side = handoffSide(marker, screenWidth);
  if (marker.item) {
    return [{ ...marker.item, onScreen: false, edgeSide: side }];
  }
  return (marker.clusterItems ?? []).map((item) => ({
    ...item,
    onScreen: false,
    edgeSide: side,
  }));
}

export interface ArOverlayLayout {
  markers: LaidOutMarker[];
  edges: LaidOutEdgeIndicator[];
}

export function layoutArOverlay(
  items: ProjectedPoi[],
  options: DeclutterOptions = {},
): ArOverlayLayout {
  const screenWidth = options.screenWidth ?? 390;
  const screenHeight = options.screenHeight ?? 844;
  let edges = layoutEdgeIndicators(
    items,
    screenWidth,
    screenHeight,
    options.previousEdges,
  );
  let markers = avoidOccupiedEdgeSlots(
    declutterMarkers(items, options),
    edges,
    screenWidth,
    screenHeight,
  );

  const blocked = markers.filter((marker) => markerHitsEdgeSlots(marker, edges));
  if (blocked.length === 0) {
    return { markers: gateLeaderLines(suppressBlockedLeaders(markers)), edges };
  }

  const blockedIds = new Set(blocked.map((marker) => marker.id));
  markers = markers.filter((marker) => !blockedIds.has(marker.id));
  const extras = blocked.flatMap((marker) =>
    handoffItemsForMarker(marker, screenWidth),
  );
  edges = layoutEdgeIndicators(
    [...items, ...extras],
    screenWidth,
    screenHeight,
    options.previousEdges,
  );
  markers = avoidOccupiedEdgeSlots(markers, edges, screenWidth, screenHeight);
  const edgeIds = new Set(edges.map((edge) => edge.item.poi.id));
  const unrestored = blocked.filter((marker) => {
    if (marker.item) {
      return !edgeIds.has(marker.item.poi.id);
    }
    return (marker.clusterItems ?? []).some((item) => !edgeIds.has(item.poi.id));
  });
  if (unrestored.length > 0) {
    markers = avoidOccupiedEdgeSlots(
      [...markers, ...unrestored],
      edges,
      screenWidth,
      screenHeight,
    ).filter((marker) => !markerHitsEdgeSlots(marker, edges));
  }
  return {
    markers: gateLeaderLines(suppressBlockedLeaders(markers)),
    edges,
  };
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
    if (marker.kind !== 'label') {
      return { ...marker, showLeader: false };
    }
    const blocked =
      leaderAnchorOccluded(marker, markers) ||
      markers.some((other) => leaderHitsMarker(marker, other));
    return blocked ? { ...marker, showLeader: false } : marker;
  });
}

function gateLeaderLines(markers: LaidOutMarker[]): LaidOutMarker[] {
  return markers.map((marker) => {
    if (!marker.showLeader) {
      return marker;
    }
    const displaced = Math.abs(marker.y - marker.anchorY) > LEADER_DISPLACE_PX;
    if (marker.kind !== 'label' || !displaced) {
      return { ...marker, showLeader: false };
    }
    return marker;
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
          return Math.hypot(a.x - b.x, a.y - b.y) < CHIP_CLUSTER_RADIUS_PX;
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
      showLeader: false,
    };
  });

  if (collapsed.length > 0) {
    const cx = collapsed.reduce((sum, item) => sum + item.x, 0) / collapsed.length;
    const cy = collapsed.reduce((sum, item) => sum + item.y, 0) / collapsed.length;
    const clamped = clampClusterCenter(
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
    return CLUSTER_PILL_HALF_HEIGHT;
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

function boxesOverlapWithGap(a: MarkerBox, b: MarkerBox, gap: number): boolean {
  return boxesIntersect(expandBox(a, gap / 2), expandBox(b, gap / 2));
}

function mergeNearbyClusters(
  markers: LaidOutMarker[],
  screenWidth: number,
  screenHeight: number,
): LaidOutMarker[] {
  const clusters = markers.filter((marker) => marker.kind === 'cluster');
  if (clusters.length <= 1) {
    return markers;
  }
  const remaining = [...clusters];
  const merged: LaidOutMarker[] = [];
  while (remaining.length > 0) {
    const seed = remaining.shift()!;
    const group = [seed];
    let grew = true;
    while (grew) {
      grew = false;
      for (let i = remaining.length - 1; i >= 0; i--) {
        const candidate = remaining[i];
        const hits = group.some(
          (member) =>
            Math.hypot(member.x - candidate.x, member.y - candidate.y) <=
              CLUSTER_MERGE_RADIUS_PX ||
            boxesOverlapWithGap(markerBox(member), markerBox(candidate), LABEL_GAP),
        );
        if (hits) {
          group.push(candidate);
          remaining.splice(i, 1);
          grew = true;
        }
      }
    }
    const items = group.flatMap((marker) => marker.clusterItems ?? []);
    const cx = group.reduce((sum, marker) => sum + marker.x, 0) / group.length;
    const cy = Math.max(...group.map((marker) => marker.y));
    const clamped = clampClusterCenter(cx, cy, screenWidth, screenHeight);
    merged.push({
      id: clusterIdFor(items),
      kind: 'cluster',
      clusterItems: items,
      anchorX: cx,
      anchorY: cy,
      x: clamped.x,
      y: clamped.y,
      showLeader: false,
    });
  }
  return [...markers.filter((marker) => marker.kind !== 'cluster'), ...merged];
}

function absorbCrowdedChips(
  markers: LaidOutMarker[],
  screenWidth: number,
  screenHeight: number,
): LaidOutMarker[] {
  const chips = markers.filter((marker) => marker.kind === 'dot');
  const clusters = markers.filter((marker) => marker.kind === 'cluster');
  const labels = markers.filter((marker) => marker.kind === 'label');
  if (chips.length === 0) {
    return markers;
  }

  const rankedChips = [...chips].sort((a, b) => {
    const aItem = a.item;
    const bItem = b.item;
    if (!aItem || !bItem) {
      return 0;
    }
    return priority(bItem) - priority(aItem) || aItem.distanceMeters - bItem.distanceMeters;
  });
  const kept: LaidOutMarker[] = [];
  const absorbed: ProjectedPoi[] = [];
  for (const chip of rankedChips) {
    const hitsLabel = labels.some((label) =>
      boxesOverlapWithGap(markerBox(chip), markerBox(label), CHIP_GAP),
    );
    const hitsCluster = clusters.some((cluster) =>
      boxesOverlapWithGap(markerBox(chip), markerBox(cluster), CHIP_GAP),
    );
    const nearbyKept = kept.filter(
      (other) => Math.hypot(other.x - chip.x, other.y - chip.y) < CHIP_CLUSTER_RADIUS_PX,
    );
    const crowded = nearbyKept.length >= MAX_CHIP_STACK;
    if ((hitsLabel || hitsCluster || crowded) && chip.item) {
      absorbed.push(chip.item);
    } else {
      kept.push(chip);
    }
  }

  if (absorbed.length === 0) {
    return [...labels, ...kept, ...clusters];
  }

  if (clusters.length > 0) {
    const host = clusters[0];
    const items = [...(host.clusterItems ?? []), ...absorbed];
    const nextClusters = [
      {
        ...host,
        id: clusterIdFor(items),
        clusterItems: items,
      },
      ...clusters.slice(1),
    ];
    return [...labels, ...kept, ...nextClusters];
  }

  const cx = absorbed.reduce((sum, item) => sum + item.x, 0) / absorbed.length;
  const cy = absorbed.reduce((sum, item) => sum + item.y, 0) / absorbed.length;
  const clamped = clampClusterCenter(cx, cy, screenWidth, screenHeight);
  return [
    ...labels,
    ...kept,
    {
      id: clusterIdFor(absorbed),
      kind: 'cluster',
      clusterItems: absorbed,
      anchorX: cx,
      anchorY: cy,
      x: clamped.x,
      y: clamped.y,
      showLeader: false,
    },
  ];
}

function resolveRemainingOverlaps(
  markers: LaidOutMarker[],
  screenWidth: number,
  screenHeight: number,
): LaidOutMarker[] {
  const resolved = markers.map((marker) => ({ ...marker }));
  for (let pass = 0; pass < 8; pass++) {
    let moved = false;
    for (let i = 0; i < resolved.length; i++) {
      for (let j = i + 1; j < resolved.length; j++) {
        const gap =
          resolved[i].kind === 'label' || resolved[j].kind === 'label'
            ? LABEL_GAP
            : CHIP_GAP;
        if (!boxesOverlapWithGap(markerBox(resolved[i]), markerBox(resolved[j]), gap)) {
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
        const preferKeep =
          a.kind === 'label' ? a : b.kind === 'label' ? b : a.kind === 'cluster' ? a : b;
        const otherIndex = preferKeep === a ? j : i;
        resolved[otherIndex] = nudgeBelow(
          resolved[otherIndex],
          preferKeep,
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
