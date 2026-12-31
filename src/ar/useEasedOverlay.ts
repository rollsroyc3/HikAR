import { useEffect, useRef, useState } from 'react';
import { LaidOutMarker } from './declutter';
import { LaidOutEdgeIndicator } from './edgeIndicators';

export const SLOT_EASE_MS = 180;
const SLOT_JUMP_PX = 10;

interface EaseState {
  from: number;
  to: number;
  startedAt: number;
}

function easeOut(t: number): number {
  return 1 - (1 - t) * (1 - t);
}

function currentValue(state: EaseState | undefined, fallback: number, now: number): number {
  if (!state) {
    return fallback;
  }
  const t = Math.min(1, Math.max(0, (now - state.startedAt) / SLOT_EASE_MS));
  return state.from + (state.to - state.from) * easeOut(t);
}

export function useEasedOverlay(
  markers: LaidOutMarker[],
  edges: LaidOutEdgeIndicator[],
): { markers: LaidOutMarker[]; edges: LaidOutEdgeIndicator[] } {
  const markerEase = useRef(new Map<string, EaseState>());
  const edgeEase = useRef(new Map<string, EaseState>());
  const markerOffset = useRef(new Map<string, number>());
  const edgeY = useRef(new Map<string, number>());
  const [, setFrame] = useState(0);
  const frameRef = useRef<number | null>(null);

  const now = Date.now();
  let animating = false;

  const easedMarkers = markers.map((marker) => {
    const offset = marker.y - marker.anchorY;
    const previousOffset = markerOffset.current.get(marker.id);
    if (previousOffset == null) {
      markerOffset.current.set(marker.id, offset);
      return marker;
    }
    if (Math.abs(offset - previousOffset) > SLOT_JUMP_PX) {
      const existing = markerEase.current.get(marker.id);
      const from = existing
        ? currentValue(existing, previousOffset, now)
        : previousOffset;
      markerEase.current.set(marker.id, { from, to: offset, startedAt: now });
    } else if (!markerEase.current.has(marker.id)) {
      markerOffset.current.set(marker.id, offset);
    }
    const ease = markerEase.current.get(marker.id);
    if (!ease) {
      markerOffset.current.set(marker.id, offset);
      return marker;
    }
    const easedOffset = currentValue(ease, offset, now);
    if (Math.abs(easedOffset - offset) < 0.5) {
      markerEase.current.delete(marker.id);
      markerOffset.current.set(marker.id, offset);
      return marker;
    }
    animating = true;
    markerOffset.current.set(marker.id, easedOffset);
    return {
      ...marker,
      y: marker.anchorY + easedOffset,
      showLeader: marker.showLeader || Math.abs(easedOffset) > 6,
    };
  });

  const easedEdges = edges.map((edge) => {
    const previousY = edgeY.current.get(edge.item.poi.id);
    if (previousY == null) {
      edgeY.current.set(edge.item.poi.id, edge.y);
      return edge;
    }
    if (Math.abs(edge.y - previousY) > SLOT_JUMP_PX) {
      const existing = edgeEase.current.get(edge.item.poi.id);
      const from = existing ? currentValue(existing, previousY, now) : previousY;
      edgeEase.current.set(edge.item.poi.id, {
        from,
        to: edge.y,
        startedAt: now,
      });
    }
    const ease = edgeEase.current.get(edge.item.poi.id);
    if (!ease) {
      edgeY.current.set(edge.item.poi.id, edge.y);
      return edge;
    }
    const easedY = currentValue(ease, edge.y, now);
    if (Math.abs(easedY - edge.y) < 0.5) {
      edgeEase.current.delete(edge.item.poi.id);
      edgeY.current.set(edge.item.poi.id, edge.y);
      return edge;
    }
    animating = true;
    edgeY.current.set(edge.item.poi.id, easedY);
    return { ...edge, y: easedY };
  });

  useEffect(() => {
    if (!animating) {
      return;
    }
    frameRef.current = requestAnimationFrame(() => {
      setFrame((value) => value + 1);
    });
    return () => {
      if (frameRef.current != null) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, [animating, markers, edges]);

  return { markers: easedMarkers, edges: easedEdges };
}
