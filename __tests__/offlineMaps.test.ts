import { packManager } from '../src/packs/PackManager';
import {
  estimateOfflineTopo,
  OFFLINE_BOUNDS_BUFFER_DEG,
  offlineTopoPackKey,
  paddedOfflineBounds,
} from '../src/map/offlineBounds';
import {
  emptyOfflineCacheRecord,
  offlinePackListKey,
  offlineRecordsEqual,
  reduceOfflineCache,
} from '../src/services/offlineMaps';

describe('offline topo bounds and estimates', () => {
  it('pads the Red River Gorge pack by about 2 miles and names the cache key', () => {
    const pack = packManager.get('red-river-gorge');
    const bounds = paddedOfflineBounds(pack);
    expect(offlineTopoPackKey(pack.manifest.id)).toBe('hikar-topo-red-river-gorge');
    expect(bounds[0]).toBeLessThanOrEqual(pack.manifest.boundingBox.west - OFFLINE_BOUNDS_BUFFER_DEG);
    expect(bounds[1]).toBeLessThanOrEqual(pack.manifest.boundingBox.south - OFFLINE_BOUNDS_BUFFER_DEG);
    expect(bounds[2]).toBeGreaterThanOrEqual(pack.manifest.boundingBox.east + OFFLINE_BOUNDS_BUFFER_DEG);
    expect(bounds[3]).toBeGreaterThanOrEqual(pack.manifest.boundingBox.north + OFFLINE_BOUNDS_BUFFER_DEG);
  });

  it('estimates a positive tile count and megabyte size for Aurora', () => {
    const estimate = estimateOfflineTopo(packManager.get('aurora-in-test'));
    expect(estimate.key).toBe('hikar-topo-aurora-in-test');
    expect(estimate.minZoom).toBe(10);
    expect(estimate.maxZoom).toBe(15);
    expect(estimate.tileCount).toBeGreaterThan(10);
    expect(estimate.estimatedMb).toBeGreaterThan(0);
  });
});

describe('offline map refresh stability', () => {
  it('keeps the same pack-list key when the pack array is rebuilt', () => {
    const first = packManager.list(true).map((pack) => pack.manifest.id);
    const second = packManager.list(true).map((pack) => pack.manifest.id);
    expect(first).not.toBe(second);
    expect(offlinePackListKey(first)).toBe(offlinePackListKey(second));
  });

  it('treats an unchanged offline listing as the same record set', () => {
    const record = emptyOfflineCacheRecord('red-river-gorge');
    expect(offlineRecordsEqual({ 'red-river-gorge': record }, { 'red-river-gorge': { ...record } })).toBe(
      true,
    );
    expect(
      offlineRecordsEqual(
        { 'red-river-gorge': record },
        { 'red-river-gorge': { ...record, phase: 'ready', percentage: 100 } },
      ),
    ).toBe(false);
  });
});

describe('offline cache state transitions', () => {
  it('moves from missing to downloading to ready, then clears on remove', () => {
    let record = emptyOfflineCacheRecord('red-river-gorge');
    expect(record.phase).toBe('missing');

    record = reduceOfflineCache(record, { type: 'start' });
    expect(record.phase).toBe('downloading');

    record = reduceOfflineCache(record, { type: 'progress', percentage: 42.4, bytes: 1200 });
    expect(record.percentage).toBe(42);
    expect(record.phase).toBe('downloading');

    record = reduceOfflineCache(record, {
      type: 'complete',
      bytes: 4096,
      updatedAt: 1_767_000_000_000,
    });
    expect(record.phase).toBe('ready');
    expect(record.percentage).toBe(100);
    expect(record.bytes).toBe(4096);
    expect(record.updatedAt).toBe(1_767_000_000_000);

    record = reduceOfflineCache(record, { type: 'removed' });
    expect(record.phase).toBe('missing');
    expect(record.nativeId).toBeNull();
  });

  it('records a download error and can list a completed native pack', () => {
    let record = emptyOfflineCacheRecord('aurora-in-test');
    record = reduceOfflineCache(record, { type: 'fail', error: 'No internet connection' });
    expect(record.phase).toBe('error');
    expect(record.error).toBe('No internet connection');

    record = reduceOfflineCache(record, {
      type: 'listed',
      nativeId: 'native-1',
      complete: true,
      bytes: 2048,
    });
    expect(record.phase).toBe('ready');
    expect(record.nativeId).toBe('native-1');
  });
});
