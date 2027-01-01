import { OfflineCachePhase, OfflineCacheRecord } from '../services/offlineMaps';
import { formatCacheSize } from './offlineBounds';

export type OfflineMapFabKind = 'uncached' | 'downloading' | 'cached' | 'error';

export interface OfflineMapFabState {
  kind: OfflineMapFabKind;
  percentage: number;
  showProgressRing: boolean;
  showCachedBadge: boolean;
}

export function offlineMapFabState(
  record: OfflineCacheRecord | undefined,
): OfflineMapFabState {
  const phase: OfflineCachePhase = record?.phase ?? 'missing';
  if (phase === 'downloading') {
    return {
      kind: 'downloading',
      percentage: record?.percentage ?? 0,
      showProgressRing: true,
      showCachedBadge: false,
    };
  }
  if (phase === 'ready') {
    return {
      kind: 'cached',
      percentage: 100,
      showProgressRing: false,
      showCachedBadge: true,
    };
  }
  if (phase === 'error') {
    return {
      kind: 'error',
      percentage: record?.percentage ?? 0,
      showProgressRing: false,
      showCachedBadge: false,
    };
  }
  return {
    kind: 'uncached',
    percentage: 0,
    showProgressRing: false,
    showCachedBadge: false,
  };
}

export function offlineMapStatusLabel(record: OfflineCacheRecord | undefined): string {
  const phase = record?.phase ?? 'missing';
  if (phase === 'ready') {
    return 'Cached';
  }
  if (phase === 'downloading') {
    return `Downloading… ${record?.percentage ?? 0}%`;
  }
  if (phase === 'error') {
    return record?.error ?? 'Download failed';
  }
  return 'Not cached';
}

export function offlineMapSizeLabel(
  record: OfflineCacheRecord | undefined,
  estimatedBytes: number,
): string {
  if (record?.phase === 'ready' && record.bytes > 0) {
    return formatCacheSize(record.bytes);
  }
  return `~${formatCacheSize(estimatedBytes)}`;
}

export function formatOfflineUpdatedAt(updatedAt: number | null | undefined): string | null {
  if (updatedAt == null || !Number.isFinite(updatedAt) || updatedAt <= 0) {
    return null;
  }
  return new Date(updatedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
