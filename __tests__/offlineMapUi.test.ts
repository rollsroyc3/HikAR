import { emptyOfflineCacheRecord, reduceOfflineCache } from '../src/services/offlineMaps';
import {
  formatOfflineUpdatedAt,
  offlineMapFabState,
  offlineMapSizeLabel,
  offlineMapStatusLabel,
} from '../src/map/offlineMapUi';
import {
  EDGE_INDICATOR_INSET,
  EDGE_INDICATOR_WIDTH,
  layoutEdgeIndicators,
} from '../src/ar/edgeIndicators';
import { ProjectedPoi } from '../src/types';

function offscreen(id: string, side: 'left' | 'right', y: number): ProjectedPoi {
  return {
    poi: {
      id,
      name: id,
      category: 'overlook',
      latitude: 39.08,
      longitude: -84.85,
      notability: 4,
      note: '',
    },
    distanceMeters: 4800,
    bearingDeg: side === 'left' ? 10 : 200,
    pitchDeg: 0,
    elevationMeters: 150,
    elevationDeltaMeters: 0,
    visible: true,
    onScreen: false,
    x: side === 'left' ? -20 : 410,
    y,
    signedDeltaDeg: side === 'left' ? -40 : 40,
    edgeSide: side,
    edgeAngleDeg: 0,
  };
}

describe('offline map FAB and sheet copy', () => {
  it('maps cache phases onto download, progress, and cached FAB states', () => {
    expect(offlineMapFabState(undefined)).toEqual({
      kind: 'uncached',
      percentage: 0,
      showProgressRing: false,
      showCachedBadge: false,
    });

    const downloading = reduceOfflineCache(emptyOfflineCacheRecord('aurora-in-test'), {
      type: 'progress',
      percentage: 37,
      bytes: 1200,
    });
    expect(offlineMapFabState(downloading).showProgressRing).toBe(true);
    expect(offlineMapStatusLabel(downloading)).toBe('Downloading… 37%');

    const ready = reduceOfflineCache(downloading, {
      type: 'complete',
      bytes: 2_400_000,
      updatedAt: Date.UTC(2026, 11, 20),
    });
    expect(offlineMapFabState(ready)).toEqual({
      kind: 'cached',
      percentage: 100,
      showProgressRing: false,
      showCachedBadge: true,
    });
    expect(offlineMapStatusLabel(ready)).toBe('Cached');

    const stalled = reduceOfflineCache(downloading, {
      type: 'fail',
      error: 'Download stalled',
    });
    expect(offlineMapFabState(stalled).kind).toBe('error');
    expect(offlineMapStatusLabel(stalled)).toBe('Download stalled');
    expect(offlineMapSizeLabel(ready, 3_000_000)).toMatch(/MB/);
    expect(formatOfflineUpdatedAt(ready.updatedAt)).toBeTruthy();
  });
});

describe('edge indicator insets', () => {
  it('keeps left and right pills inset from the screen edge', () => {
    const laidOut = layoutEdgeIndicators(
      [offscreen('left-poi', 'left', 240), offscreen('right-poi', 'right', 260)],
      390,
      844,
    );
    const left = laidOut.find((item) => item.side === 'left');
    const right = laidOut.find((item) => item.side === 'right');
    expect(left?.x).toBe(EDGE_INDICATOR_INSET);
    expect(right?.x).toBe(390 - EDGE_INDICATOR_WIDTH - EDGE_INDICATOR_INSET);
    expect(EDGE_INDICATOR_INSET).toBeGreaterThanOrEqual(8);
    expect(EDGE_INDICATOR_INSET).toBeLessThanOrEqual(10);
    expect(EDGE_INDICATOR_WIDTH).toBeGreaterThanOrEqual(104);
  });
});
