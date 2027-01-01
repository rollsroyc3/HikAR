import { useCallback, useEffect, useRef, useState } from 'react';
import { ParkPack } from '../types';
import {
  cancelOfflineTopo,
  deleteOfflineTopo,
  downloadOfflineTopo,
  emptyOfflineCacheRecord,
  listOfflineTopoPacks,
  OfflineCacheRecord,
  offlinePackListKey,
  offlineRecordsEqual,
  probeTopoNetwork,
  reduceOfflineCache,
} from './offlineMaps';
import { offlineMapPackKeys } from '../map/offlineBounds';
import { combineOfflineLayerProgress } from './offlineMaps';
import {
  loadOfflineTopoUpdatedAt,
  saveOfflineTopoUpdatedAt,
} from '../storage/settings';
import { logFieldEvent } from '../diagnostics/fieldLog';

export function useOfflineMaps(packs: ParkPack[]) {
  const packIds = offlinePackListKey(packs.map((pack) => pack.manifest.id));
  const packsRef = useRef(packs);
  packsRef.current = packs;
  const [records, setRecords] = useState<Record<string, OfflineCacheRecord>>({});
  const [online, setOnline] = useState(true);

  const refresh = useCallback(async () => {
    const listed = await listOfflineTopoPacks();
    const updatedAtByPack = await loadOfflineTopoUpdatedAt();
    setRecords((current) => {
      const next = { ...current };
      for (const pack of packsRef.current) {
        const keys = offlineMapPackKeys(pack.manifest.id);
        const topo = listed.find((item) => item.key === keys.topo);
        const satellite = listed.find((item) => item.key === keys.satellite);
        const combined = combineOfflineLayerProgress([
          {
            percentage: topo?.status.percentage ?? 0,
            bytes: topo?.status.completedResourceSize ?? 0,
            complete: topo?.status.state === 'complete',
          },
          {
            percentage: satellite?.status.percentage ?? 0,
            bytes: satellite?.status.completedResourceSize ?? 0,
            complete: satellite?.status.state === 'complete',
          },
        ]);
        const base = next[pack.manifest.id] ?? emptyOfflineCacheRecord(pack.manifest.id);
        next[pack.manifest.id] = {
          ...reduceOfflineCache(base, {
            type: 'listed',
            nativeId: topo?.nativeId ?? null,
            complete: combined.complete,
            bytes: combined.bytes,
            updatedAt: updatedAtByPack[pack.manifest.id] ?? base.updatedAt,
          }),
          satelliteNativeId: satellite?.nativeId ?? null,
        };
      }
      return offlineRecordsEqual(current, next) ? current : next;
    });
  }, [packIds]);

  useEffect(() => {
    refresh().catch(() => undefined);
  }, [refresh]);

  const refreshOnline = useCallback(() => {
    probeTopoNetwork()
      .then(setOnline)
      .catch(() => setOnline(false));
  }, []);

  useEffect(() => {
    refreshOnline();
  }, [refreshOnline]);

  const download = useCallback(
    async (pack: ParkPack) => {
      setRecords((current) => ({
        ...current,
        [pack.manifest.id]: reduceOfflineCache(
          current[pack.manifest.id] ?? emptyOfflineCacheRecord(pack.manifest.id),
          { type: 'start' },
        ),
      }));
      try {
        const onlineNow = await probeTopoNetwork();
        setOnline(onlineNow);
        if (!onlineNow) {
          logFieldEvent('download_error', {
            packId: pack.manifest.id,
            error: 'No internet connection',
          });
          throw new Error('No internet connection');
        }
        const { nativeId, satelliteNativeId } = await downloadOfflineTopo(
          pack,
          (status) => {
            const completedAt = status.state === 'complete' ? Date.now() : null;
            if (completedAt != null) {
              saveOfflineTopoUpdatedAt(pack.manifest.id, completedAt).catch(() => undefined);
            }
            setRecords((current) => ({
              ...current,
              [pack.manifest.id]: reduceOfflineCache(
                {
                  ...(current[pack.manifest.id] ?? emptyOfflineCacheRecord(pack.manifest.id)),
                  nativeId,
                  satelliteNativeId,
                },
                status.state === 'complete'
                  ? {
                      type: 'complete',
                      bytes: status.completedResourceSize,
                      updatedAt: completedAt ?? Date.now(),
                    }
                  : {
                      type: 'progress',
                      percentage: status.percentage,
                      bytes: status.completedResourceSize,
                    },
              ),
            }));
          },
          (message) => {
            setRecords((current) => ({
              ...current,
              [pack.manifest.id]: reduceOfflineCache(
                current[pack.manifest.id] ?? emptyOfflineCacheRecord(pack.manifest.id),
                { type: 'fail', error: message || 'Download failed' },
              ),
            }));
          },
        );
        setRecords((current) => ({
          ...current,
          [pack.manifest.id]: {
            ...(current[pack.manifest.id] ?? emptyOfflineCacheRecord(pack.manifest.id)),
            nativeId,
            satelliteNativeId,
          },
        }));
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Download failed';
        logFieldEvent('download_error', {
          packId: pack.manifest.id,
          error: message,
        });
        setRecords((current) => ({
          ...current,
          [pack.manifest.id]: reduceOfflineCache(
            current[pack.manifest.id] ?? emptyOfflineCacheRecord(pack.manifest.id),
            { type: 'fail', error: message },
          ),
        }));
      }
    },
    [],
  );

  const cancel = useCallback(async (packId: string) => {
    const nativeId = records[packId]?.nativeId ?? null;
    const satelliteNativeId = records[packId]?.satelliteNativeId ?? null;
    if (nativeId || satelliteNativeId) {
      await cancelOfflineTopo(nativeId, satelliteNativeId);
    }
    setRecords((current) => ({
      ...current,
      [packId]: reduceOfflineCache(
        current[packId] ?? emptyOfflineCacheRecord(packId),
        { type: 'fail', error: 'Download paused' },
      ),
    }));
  }, [records]);

  const remove = useCallback(async (packId: string) => {
    await deleteOfflineTopo(
      records[packId]?.nativeId ?? null,
      records[packId]?.satelliteNativeId ?? null,
      packId,
    );
    saveOfflineTopoUpdatedAt(packId, null).catch(() => undefined);
    setRecords((current) => ({
      ...current,
      [packId]: reduceOfflineCache(
        current[packId] ?? emptyOfflineCacheRecord(packId),
        { type: 'removed' },
      ),
    }));
  }, [records]);

  return { records, online, download, cancel, remove, refresh, refreshOnline };
}
