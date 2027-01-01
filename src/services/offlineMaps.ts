import {
  OfflineManager,
  type OfflinePackStatus,
} from '@maplibre/maplibre-react-native';
import { ParkPack } from '../types';
import { buildMapStyle, USGS_TOPO_TILES } from '../map/styles';
import {
  estimateOfflineTopo,
  isOfflineMapPackKey,
  offlineMapPackKeys,
  offlineSatellitePackKey,
  offlineTopoPackKey,
} from '../map/offlineBounds';
import { logFieldEvent } from '../diagnostics/fieldLog';
import {
  createDownloadWatch,
  downloadWatchStalled,
  isOfflineStyleUrl,
  noteDownloadProgress,
  OFFLINE_DOWNLOAD_STALL_MS,
  OFFLINE_TILE_COUNT_LIMIT,
  offlineTileLimitError,
  shouldRecreateStuckPack,
} from './offlineDownloadWatch';
import { resolveOfflineStyleUrls } from './offlineStyleUrl';

export type OfflineCachePhase = 'missing' | 'downloading' | 'ready' | 'error';

export interface OfflineCacheRecord {
  packId: string;
  key: string;
  nativeId: string | null;
  satelliteNativeId: string | null;
  phase: OfflineCachePhase;
  percentage: number;
  bytes: number;
  error: string | null;
  updatedAt: number | null;
}

export type OfflineCacheEvent =
  | {
      type: 'listed';
      nativeId: string | null;
      complete: boolean;
      bytes: number;
      updatedAt?: number | null;
    }
  | { type: 'start' }
  | { type: 'progress'; percentage: number; bytes: number }
  | { type: 'complete'; bytes: number; updatedAt?: number }
  | { type: 'fail'; error: string }
  | { type: 'removed' };

export function offlinePackListKey(packIds: string[]): string {
  return packIds.join('|');
}

export function offlineRecordsEqual(
  left: Record<string, OfflineCacheRecord>,
  right: Record<string, OfflineCacheRecord>,
): boolean {
  const leftIds = Object.keys(left);
  const rightIds = Object.keys(right);
  if (leftIds.length !== rightIds.length) {
    return false;
  }
  return leftIds.every((id) => {
    const a = left[id];
    const b = right[id];
    return (
      b != null &&
      a.packId === b.packId &&
      a.key === b.key &&
      a.nativeId === b.nativeId &&
      a.satelliteNativeId === b.satelliteNativeId &&
      a.phase === b.phase &&
      a.percentage === b.percentage &&
      a.bytes === b.bytes &&
      a.error === b.error &&
      a.updatedAt === b.updatedAt
    );
  });
}

export function emptyOfflineCacheRecord(packId: string): OfflineCacheRecord {
  return {
    packId,
    key: offlineTopoPackKey(packId),
    nativeId: null,
    satelliteNativeId: null,
    phase: 'missing',
    percentage: 0,
    bytes: 0,
    error: null,
    updatedAt: null,
  };
}

export function reduceOfflineCache(
  record: OfflineCacheRecord,
  event: OfflineCacheEvent,
): OfflineCacheRecord {
  switch (event.type) {
    case 'listed':
      if (event.complete) {
        return {
          ...record,
          nativeId: event.nativeId,
          phase: 'ready',
          percentage: 100,
          bytes: event.bytes,
          error: null,
          updatedAt: event.updatedAt ?? record.updatedAt,
        };
      }
      if (event.nativeId) {
        return {
          ...record,
          nativeId: event.nativeId,
          phase: 'missing',
          percentage: 0,
          bytes: event.bytes,
          error: null,
        };
      }
      return emptyOfflineCacheRecord(record.packId);
    case 'start':
      return { ...record, phase: 'downloading', percentage: 0, error: null };
    case 'progress':
      return {
        ...record,
        phase: 'downloading',
        percentage: Math.max(0, Math.min(100, Math.round(event.percentage))),
        bytes: event.bytes,
        error: null,
      };
    case 'complete':
      return {
        ...record,
        phase: 'ready',
        percentage: 100,
        bytes: event.bytes,
        error: null,
        updatedAt: event.updatedAt ?? record.updatedAt ?? Date.now(),
      };
    case 'fail':
      return { ...record, phase: 'error', error: event.error };
    case 'removed':
      return emptyOfflineCacheRecord(record.packId);
    default:
      return record;
  }
}

export function topoStyleJson(): string {
  return JSON.stringify(buildMapStyle('usgs-topo'));
}

export function satelliteStyleJson(): string {
  return JSON.stringify(buildMapStyle('satellite'));
}

export function combineOfflineLayerProgress(
  layers: Array<{ percentage: number; bytes: number; complete: boolean }>,
): { percentage: number; bytes: number; complete: boolean } {
  if (layers.length === 0) {
    return { percentage: 0, bytes: 0, complete: false };
  }
  const bytes = layers.reduce((sum, layer) => sum + layer.bytes, 0);
  const percentage = Math.round(
    layers.reduce((sum, layer) => sum + layer.percentage, 0) / layers.length,
  );
  return {
    percentage,
    bytes,
    complete: layers.every((layer) => layer.complete),
  };
}

function metadataKey(metadata: Record<string, unknown> | undefined): string | null {
  const key = metadata?.key;
  return typeof key === 'string' ? key : null;
}

export async function listOfflineTopoPacks(): Promise<
  Array<{ nativeId: string; key: string; status: OfflinePackStatus }>
> {
  const packs = await OfflineManager.getPacks();
  const listed = [];
  for (const pack of packs) {
    const key = metadataKey(pack.metadata);
    if (!key || !isOfflineMapPackKey(key)) {
      continue;
    }
    listed.push({
      nativeId: pack.id,
      key,
      status: await pack.status(),
    });
  }
  return listed;
}

export async function probeTopoNetwork(): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const response = await fetch(USGS_TOPO_TILES.replace('{z}/{y}/{x}', '0/0/0'), {
      method: 'GET',
      signal: controller.signal,
    });
    return response.ok || response.status === 404;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

interface ActiveDownloadWatch {
  packId: string;
  stop: () => void;
}

let activeWatch: ActiveDownloadWatch | null = null;

export function stopOfflineDownloadWatch(): void {
  activeWatch?.stop();
  activeWatch = null;
}

async function deletePackById(nativeId: string): Promise<void> {
  OfflineManager.removeListener(nativeId);
  await OfflineManager.deletePack(nativeId);
}

async function downloadOfflineLayer(
  pack: ParkPack,
  key: string,
  mapStyle: string,
  onProgress: (status: OfflinePackStatus) => void,
  onError: (message: string) => void,
): Promise<{ nativeId: string }> {
  if (!isOfflineStyleUrl(mapStyle)) {
    throw new Error('Offline map packs need a style URL');
  }
  const estimate = estimateOfflineTopo(pack);
  const existing = (await OfflineManager.getPacks()).find(
    (item) => metadataKey(item.metadata) === key,
  );
  if (existing) {
    const status = await existing.status();
    if (status.state === 'complete') {
      onProgress(status);
      return { nativeId: existing.id };
    }
    if (
      shouldRecreateStuckPack(
        {
          state: status.state,
          completedResourceCount: status.completedResourceCount,
          percentage: status.percentage,
        },
        OFFLINE_DOWNLOAD_STALL_MS,
      )
    ) {
      // A previous attempt already sat at 0 resources, so rebuild the pack.
      logFieldEvent('download_recreate', {
        packId: pack.manifest.id,
        key,
        nativeId: existing.id,
        completedResourceCount: status.completedResourceCount,
      });
      await deletePackById(existing.id);
    } else {
      await OfflineManager.addListener(
        existing.id,
        (_offlinePack, next) => onProgress(next),
        (_offlinePack, error) => onError(error.message),
      );
      await existing.resume();
      return { nativeId: existing.id };
    }
  }

  const created = await OfflineManager.createPack(
    {
      mapStyle,
      bounds: estimate.bounds,
      minZoom: estimate.minZoom,
      maxZoom: estimate.maxZoom,
      metadata: { key, packId: pack.manifest.id },
    },
    (_offlinePack, status) => onProgress(status),
    (_offlinePack, error) => onError(error.message),
  );
  return { nativeId: created.id };
}

function startDownloadWatch(options: {
  packId: string;
  nativeIds: string[];
  onProgress: (status: {
    percentage: number;
    completedResourceSize: number;
    completedResourceCount: number;
    state: string;
  }) => void;
  onError: (message: string) => void;
  readCombined: () => {
    percentage: number;
    bytes: number;
    complete: boolean;
    completedResources: number;
  };
}): void {
  stopOfflineDownloadWatch();
  let watch = createDownloadWatch();
  let stopped = false;
  let lastLoggedPercentage = -1;

  const stop = () => {
    stopped = true;
    clearInterval(timer);
  };

  const fail = (message: string, stalled: boolean) => {
    if (stopped) {
      return;
    }
    stop();
    if (activeWatch?.packId === options.packId) {
      activeWatch = null;
    }
    logFieldEvent(stalled ? 'download_stalled' : 'download_error', {
      packId: options.packId,
      error: message,
      percentage: watch.percentage,
      bytes: watch.bytes,
    });
    options.onError(message);
    for (const id of options.nativeIds) {
      OfflineManager.getPack(id)
        .then((pack) => pack.pause())
        .catch(() => undefined);
    }
  };

  const sample = async () => {
    if (stopped) {
      return;
    }
    try {
      const statuses = await Promise.all(
        options.nativeIds.map(async (id) => {
          const pack = await OfflineManager.getPack(id);
          return pack.status();
        }),
      );
      const combined = combineOfflineLayerProgress(
        statuses.map((status) => ({
          percentage: status.percentage,
          bytes: status.completedResourceSize,
          complete: status.state === 'complete',
        })),
      );
      const completedResources = statuses.reduce(
        (sum, status) => sum + status.completedResourceCount,
        0,
      );
      watch = noteDownloadProgress(
        watch,
        {
          percentage: combined.percentage,
          bytes: combined.bytes,
          completedResources,
        },
      );
      options.onProgress({
        percentage: combined.percentage,
        completedResourceSize: combined.bytes,
        completedResourceCount: completedResources,
        state: combined.complete ? 'complete' : 'active',
      });
      if (
        combined.percentage >= lastLoggedPercentage + 5 ||
        combined.complete
      ) {
        lastLoggedPercentage = combined.percentage;
        logFieldEvent(combined.complete ? 'download_complete' : 'download_progress', {
          packId: options.packId,
          percentage: combined.percentage,
          bytes: combined.bytes,
          completedResources,
        });
      }
      if (combined.complete) {
        stop();
        if (activeWatch?.packId === options.packId) {
          activeWatch = null;
        }
        return;
      }
    } catch {
      const current = options.readCombined();
      watch = noteDownloadProgress(watch, {
        percentage: current.percentage,
        bytes: current.bytes,
        completedResources: current.completedResources,
      });
    }
    if (downloadWatchStalled(watch)) {
      fail('Download stalled', true);
    }
  };

  const timer = setInterval(() => {
    sample().catch(() => undefined);
  }, 1000);
  activeWatch = { packId: options.packId, stop };
  sample().catch(() => undefined);
}

export async function downloadOfflineTopo(
  pack: ParkPack,
  onProgress: (status: {
    percentage: number;
    completedResourceSize: number;
    state: string;
  }) => void,
  onError: (message: string) => void,
): Promise<{ nativeId: string; satelliteNativeId: string }> {
  stopOfflineDownloadWatch();
  const estimate = estimateOfflineTopo(pack);
  const limitError = offlineTileLimitError(estimate.tileCount);
  if (limitError) {
    logFieldEvent('download_error', {
      packId: pack.manifest.id,
      error: limitError,
      tileCount: estimate.tileCount,
    });
    throw new Error(limitError);
  }

  OfflineManager.setTileCountLimit(OFFLINE_TILE_COUNT_LIMIT);
  OfflineManager.setProgressEventThrottle(300);

  const layerStatus = {
    topo: { percentage: 0, bytes: 0, complete: false, completedResources: 0 },
    satellite: { percentage: 0, bytes: 0, complete: false, completedResources: 0 },
  };

  let failed = false;
  const fail = (message: string) => {
    if (failed) {
      return;
    }
    failed = true;
    stopOfflineDownloadWatch();
    logFieldEvent('download_error', {
      packId: pack.manifest.id,
      error: message || 'Download failed',
    });
    onError(message || 'Download failed');
  };

  const emit = () => {
    const combined = combineOfflineLayerProgress([
      layerStatus.topo,
      layerStatus.satellite,
    ]);
    onProgress({
      percentage: combined.percentage,
      completedResourceSize: combined.bytes,
      state: combined.complete ? 'complete' : 'active',
    });
  };

  const track =
    (layer: 'topo' | 'satellite') =>
    (status: OfflinePackStatus) => {
      layerStatus[layer] = {
        percentage: status.percentage,
        bytes: status.completedResourceSize,
        complete: status.state === 'complete',
        completedResources: status.completedResourceCount,
      };
      emit();
    };

  logFieldEvent('download_start', {
    packId: pack.manifest.id,
    tileCount: estimate.tileCount,
    tilesPerLayer: estimate.tilesPerLayer,
    tileLimit: OFFLINE_TILE_COUNT_LIMIT,
  });

  const styles = await resolveOfflineStyleUrls();
  logFieldEvent('download_style', {
    packId: pack.manifest.id,
    topo: styles.topo,
    satellite: styles.satellite,
  });

  const keys = offlineMapPackKeys(pack.manifest.id);
  const [topo, satellite] = await Promise.all([
    downloadOfflineLayer(pack, keys.topo, styles.topo, track('topo'), fail),
    downloadOfflineLayer(
      pack,
      keys.satellite,
      styles.satellite,
      track('satellite'),
      fail,
    ),
  ]);

  if (!failed) {
    startDownloadWatch({
      packId: pack.manifest.id,
      nativeIds: [topo.nativeId, satellite.nativeId],
      onProgress: (status) => {
        onProgress({
          percentage: status.percentage,
          completedResourceSize: status.completedResourceSize,
          state: status.state,
        });
      },
      onError: (message) => {
        if (failed) {
          return;
        }
        failed = true;
        onError(message);
      },
      readCombined: () => {
        const combined = combineOfflineLayerProgress([
          layerStatus.topo,
          layerStatus.satellite,
        ]);
        return {
          ...combined,
          completedResources:
            layerStatus.topo.completedResources + layerStatus.satellite.completedResources,
        };
      },
    });
  }

  return { nativeId: topo.nativeId, satelliteNativeId: satellite.nativeId };
}

export async function cancelOfflineTopo(
  nativeId: string | null,
  satelliteNativeId?: string | null,
): Promise<void> {
  stopOfflineDownloadWatch();
  for (const id of [nativeId, satelliteNativeId]) {
    if (!id) {
      continue;
    }
    const pack = await OfflineManager.getPack(id);
    await pack.pause();
  }
}

export async function deleteOfflineTopo(
  nativeId: string | null,
  satelliteNativeId?: string | null,
  packId?: string,
): Promise<void> {
  stopOfflineDownloadWatch();
  const ids = new Set<string>();
  if (nativeId) {
    ids.add(nativeId);
  }
  if (satelliteNativeId) {
    ids.add(satelliteNativeId);
  }
  if (packId) {
    const keys = offlineMapPackKeys(packId);
    const listed = await listOfflineTopoPacks();
    for (const item of listed) {
      if (item.key === keys.topo || item.key === keys.satellite) {
        ids.add(item.nativeId);
      }
    }
  }
  for (const id of ids) {
    OfflineManager.removeListener(id);
    await OfflineManager.deletePack(id);
  }
}

export { offlineSatellitePackKey, offlineTopoPackKey };
