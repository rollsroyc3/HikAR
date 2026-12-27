import {
  OfflineManager,
  type OfflinePackStatus,
} from '@maplibre/maplibre-react-native';
import { ParkPack } from '../types';
import { buildMapStyle, USGS_TOPO_TILES } from '../map/styles';
import {
  estimateOfflineTopo,
  offlineTopoPackKey,
} from '../map/offlineBounds';

export type OfflineCachePhase = 'missing' | 'downloading' | 'ready' | 'error';

export interface OfflineCacheRecord {
  packId: string;
  key: string;
  nativeId: string | null;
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
    if (!key?.startsWith('hikar-topo-')) {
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

export async function downloadOfflineTopo(
  pack: ParkPack,
  onProgress: (status: OfflinePackStatus) => void,
  onError: (message: string) => void,
): Promise<{ nativeId: string }> {
  const estimate = estimateOfflineTopo(pack);
  OfflineManager.setTileCountLimit(Math.max(6000, estimate.tileCount * 2));

  const existing = (await OfflineManager.getPacks()).find(
    (item) => metadataKey(item.metadata) === estimate.key,
  );
  if (existing) {
    const status = await existing.status();
    if (status.state === 'complete') {
      onProgress(status);
      return { nativeId: existing.id };
    }
    await OfflineManager.addListener(
      existing.id,
      (_offlinePack, next) => onProgress(next),
      (_offlinePack, error) => onError(error.message),
    );
    await existing.resume();
    return { nativeId: existing.id };
  }

  const created = await OfflineManager.createPack(
    {
      mapStyle: topoStyleJson(),
      bounds: estimate.bounds,
      minZoom: estimate.minZoom,
      maxZoom: estimate.maxZoom,
      metadata: { key: estimate.key, packId: pack.manifest.id },
    },
    (_offlinePack, status) => onProgress(status),
    (_offlinePack, error) => onError(error.message),
  );
  return { nativeId: created.id };
}

export async function cancelOfflineTopo(nativeId: string): Promise<void> {
  const pack = await OfflineManager.getPack(nativeId);
  await pack.pause();
}

export async function deleteOfflineTopo(nativeId: string): Promise<void> {
  OfflineManager.removeListener(nativeId);
  await OfflineManager.deletePack(nativeId);
}
