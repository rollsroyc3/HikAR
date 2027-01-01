import { packManager } from '../src/packs/PackManager';
import { estimateOfflineTopo } from '../src/map/offlineBounds';
import {
  createDownloadWatch,
  downloadWatchStalled,
  isOfflineStyleUrl,
  noteDownloadProgress,
  OFFLINE_DOWNLOAD_STALL_MS,
  OFFLINE_TILE_COUNT_LIMIT,
  offlineTileLimitError,
  shouldRecreateStuckPack,
} from '../src/services/offlineDownloadWatch';
import { fileStyleUrl } from '../src/services/offlineStyleUrl';
import { satelliteStyleJson, topoStyleJson } from '../src/services/offlineMaps';

describe('offline download watchdog', () => {
  it('marks a download stalled after 20 seconds with no progress', () => {
    const started = createDownloadWatch(1_000);
    expect(downloadWatchStalled(started, 1_000 + OFFLINE_DOWNLOAD_STALL_MS - 1)).toBe(false);
    expect(downloadWatchStalled(started, 1_000 + OFFLINE_DOWNLOAD_STALL_MS)).toBe(true);
  });

  it('resets the stall clock when percentage, bytes, or resources advance', () => {
    let watch = createDownloadWatch(1_000);
    watch = noteDownloadProgress(watch, { percentage: 0, bytes: 0, completedResources: 0 }, 5_000);
    expect(watch.lastProgressAt).toBe(1_000);

    watch = noteDownloadProgress(watch, { percentage: 4, bytes: 1200, completedResources: 8 }, 8_000);
    expect(watch.lastProgressAt).toBe(8_000);
    expect(downloadWatchStalled(watch, 8_000 + OFFLINE_DOWNLOAD_STALL_MS - 1)).toBe(false);
    expect(downloadWatchStalled(watch, 8_000 + OFFLINE_DOWNLOAD_STALL_MS)).toBe(true);
  });

  it('recreates a paused pack that is still at 0 completed resources after N seconds', () => {
    expect(
      shouldRecreateStuckPack(
        { state: 'inactive', completedResourceCount: 0, percentage: 0 },
        OFFLINE_DOWNLOAD_STALL_MS,
      ),
    ).toBe(true);
    expect(
      shouldRecreateStuckPack(
        { state: 'active', completedResourceCount: 12, percentage: 3 },
        OFFLINE_DOWNLOAD_STALL_MS,
      ),
    ).toBe(false);
    expect(
      shouldRecreateStuckPack(
        { state: 'complete', completedResourceCount: 0, percentage: 100 },
        OFFLINE_DOWNLOAD_STALL_MS,
      ),
    ).toBe(false);
    expect(
      shouldRecreateStuckPack(
        { state: 'inactive', completedResourceCount: 0, percentage: 0 },
        OFFLINE_DOWNLOAD_STALL_MS - 1,
      ),
    ).toBe(false);
  });
});

describe('offline style URLs and tile limits', () => {
  it('rejects inline style JSON and accepts stable file or http style URLs', () => {
    expect(isOfflineStyleUrl(topoStyleJson())).toBe(false);
    expect(isOfflineStyleUrl(satelliteStyleJson())).toBe(false);
    expect(isOfflineStyleUrl('file:///data/user/0/com.hikar/files/hikar-offline-usgs-topo.json')).toBe(
      true,
    );
    expect(isOfflineStyleUrl('http://127.0.0.1:18765/hikar-offline-usgs-topo.json')).toBe(true);
    expect(fileStyleUrl('/data/user/0/com.hikar/files/hikar-offline-usgs-topo.json')).toBe(
      'file:///data/user/0/com.hikar/files/hikar-offline-usgs-topo.json',
    );
  });

  it('keeps Red River Gorge and Aurora tile estimates under the offline tile limit', () => {
    for (const packId of ['red-river-gorge', 'aurora-in-test']) {
      const estimate = estimateOfflineTopo(packManager.get(packId));
      expect(estimate.tileCount).toBeGreaterThan(0);
      expect(estimate.tileCount).toBeLessThan(OFFLINE_TILE_COUNT_LIMIT);
      expect(offlineTileLimitError(estimate.tileCount)).toBeNull();
    }
    expect(offlineTileLimitError(OFFLINE_TILE_COUNT_LIMIT + 1)).toMatch(/tile download limit/);
  });
});
