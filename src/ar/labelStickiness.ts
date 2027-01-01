import {
  LABEL_ANCHOR_GAP,
  LABEL_GAP,
  LABEL_HEIGHT,
  LaidOutMarker,
  MarkerBox,
  baseLabelCenterY,
  markerBox,
} from './declutter';
import { LaidOutEdgeIndicator, edgeIndicatorBox } from './edgeIndicators';

export const SLOT_COLLISION_MARGIN_PX = 6;
export const SLOT_INVALID_HOLD_MS = 180;

export interface StickySlot {
  offsetX: number;
  offsetY: number;
  showLeader: boolean;
  invalidSinceMs: number | null;
}

function overlapDepth(a: MarkerBox, b: MarkerBox): number {
  const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  if (x <= 0 || y <= 0) {
    return 0;
  }
  return Math.min(x, y);
}

function slotCollisionDepth(
  marker: LaidOutMarker,
  others: LaidOutMarker[],
  edges: LaidOutEdgeIndicator[],
): number {
  const box = markerBox(marker);
  let deepest = 0;
  for (const other of others) {
    if (other.id === marker.id) {
      continue;
    }
    deepest = Math.max(deepest, overlapDepth(box, markerBox(other)));
  }
  for (const edge of edges) {
    deepest = Math.max(deepest, overlapDepth(box, edgeIndicatorBox(edge)));
  }
  return deepest;
}

function clampStickyY(
  marker: LaidOutMarker,
  y: number,
  screenHeight: number,
): number {
  const half = marker.kind === 'cluster' ? 14 : marker.kind === 'dot' ? 14 : 25;
  return Math.min(screenHeight - half - 8, Math.max(half + 56, y));
}

function stickyMarker(
  marker: LaidOutMarker,
  slot: StickySlot,
  screenHeight: number,
): LaidOutMarker {
  const maxY =
    marker.kind === 'label' ? baseLabelCenterY(marker.anchorY) : marker.anchorY;
  const y = Math.min(
    maxY,
    clampStickyY(marker, marker.anchorY + slot.offsetY, screenHeight),
  );
  const x = marker.anchorX + slot.offsetX;
  return {
    ...marker,
    x,
    y,
    showLeader: marker.kind === 'label' ? true : marker.showLeader,
  };
}

export function stabilizeLabelSlots(
  markers: LaidOutMarker[],
  edges: LaidOutEdgeIndicator[],
  previous: ReadonlyMap<string, StickySlot>,
  nowMs: number,
  screenHeight: number,
): { markers: LaidOutMarker[]; slots: Map<string, StickySlot> } {
  const nextSlots = new Map<string, StickySlot>();
  const stabilized: LaidOutMarker[] = [];

  for (const marker of markers) {
    const prev = previous.get(marker.id);
    const stickyAllowed =
      prev != null &&
      marker.kind !== 'dot' &&
      (marker.kind !== 'label' ||
        prev.offsetY <= -(LABEL_ANCHOR_GAP + LABEL_HEIGHT / 2) + 0.5);
    if (!prev || !stickyAllowed) {
      stabilized.push(marker);
      nextSlots.set(marker.id, {
        offsetX: marker.x - marker.anchorX,
        offsetY: marker.y - marker.anchorY,
        showLeader: marker.showLeader,
        invalidSinceMs: null,
      });
      continue;
    }

    const sticky = stickyMarker(marker, prev, screenHeight);
    const stickyDepth = slotCollisionDepth(
      sticky,
      [...stabilized, ...markers.filter((other) => other.id !== marker.id)],
      edges,
    );
    const invalid = stickyDepth > SLOT_COLLISION_MARGIN_PX;
    const invalidSinceMs = invalid ? prev.invalidSinceMs ?? nowMs : null;
    const heldLongEnough =
      invalidSinceMs != null && nowMs - invalidSinceMs >= SLOT_INVALID_HOLD_MS;
    const useSticky = !invalid || !heldLongEnough;
    const resolved = useSticky ? sticky : marker;

    stabilized.push(resolved);
    nextSlots.set(marker.id, {
      offsetX: resolved.x - resolved.anchorX,
      offsetY: resolved.y - resolved.anchorY,
      showLeader: resolved.showLeader,
      invalidSinceMs: useSticky ? invalidSinceMs : null,
    });
  }

  return { markers: stabilized, slots: nextSlots };
}
