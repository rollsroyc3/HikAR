export const OFFLINE_DOWNLOAD_STALL_MS = 20_000;
export const OFFLINE_TILE_COUNT_LIMIT = 50_000;
export const OFFLINE_STUCK_PACK_MS = 20_000;

export interface DownloadWatch {
  startedAt: number;
  lastProgressAt: number;
  percentage: number;
  bytes: number;
  completedResources: number;
}

export function createDownloadWatch(now = Date.now()): DownloadWatch {
  return {
    startedAt: now,
    lastProgressAt: now,
    percentage: 0,
    bytes: 0,
    completedResources: 0,
  };
}

export function noteDownloadProgress(
  watch: DownloadWatch,
  progress: { percentage: number; bytes: number; completedResources?: number },
  now = Date.now(),
): DownloadWatch {
  const completedResources = progress.completedResources ?? watch.completedResources;
  const advanced =
    progress.percentage > watch.percentage ||
    progress.bytes > watch.bytes ||
    completedResources > watch.completedResources;
  if (!advanced) {
    return watch;
  }
  return {
    ...watch,
    lastProgressAt: now,
    percentage: Math.max(watch.percentage, progress.percentage),
    bytes: Math.max(watch.bytes, progress.bytes),
    completedResources: Math.max(watch.completedResources, completedResources),
  };
}

export function downloadWatchStalled(
  watch: DownloadWatch,
  now = Date.now(),
  stallMs = OFFLINE_DOWNLOAD_STALL_MS,
): boolean {
  return now - watch.lastProgressAt >= stallMs;
}

export function shouldRecreateStuckPack(
  status: {
    state: string;
    completedResourceCount: number;
    percentage: number;
  },
  waitedMs: number,
  stuckMs = OFFLINE_STUCK_PACK_MS,
): boolean {
  if (status.state === 'complete') {
    return false;
  }
  if (status.completedResourceCount > 0 || status.percentage > 0) {
    return false;
  }
  return waitedMs >= stuckMs;
}

export function offlineTileLimitError(
  tileCount: number,
  limit = OFFLINE_TILE_COUNT_LIMIT,
): string | null {
  if (tileCount <= limit) {
    return null;
  }
  return `Offline map needs ${tileCount} tiles, above the ${limit} tile download limit`;
}

export function isOfflineStyleUrl(value: string): boolean {
  return /^(https?:|file:|asset:)/i.test(value.trim());
}
