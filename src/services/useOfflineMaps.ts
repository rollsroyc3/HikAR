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
import { offlineTopoPackKey } from '../map/offlineBounds';

export function useOfflineMaps(packs: ParkPack[]) {
  const packIds = offlinePackListKey(packs.map((pack) => pack.manifest.id));
  const packsRef = useRef(packs);
  packsRef.current = packs;
  const [records, setRecords] = useState<Record<string, OfflineCacheRecord>>({});
  const [online, setOnline] = useState(true);

  const refresh = useCallback(async () => {
    const listed = await listOfflineTopoPacks();
    setRecords((current) => {
      const next = { ...current };
      for (const pack of packsRef.current) {
        const key = offlineTopoPackKey(pack.manifest.id);
        const match = listed.find((item) => item.key === key);
        const base = next[pack.manifest.id] ?? emptyOfflineCacheRecord(pack.manifest.id);
        next[pack.manifest.id] = reduceOfflineCache(base, {
          type: 'listed',
          nativeId: match?.nativeId ?? null,
          complete: match?.status.state === 'complete',
          bytes: match?.status.completedResourceSize ?? 0,
        });
      }
      return offlineRecordsEqual(current, next) ? current : next;
    });
  }, [packIds]);

  useEffect(() => {
    refresh().catch(() => undefined);
  }, [refresh]);

  useEffect(() => {
    probeTopoNetwork()
      .then(setOnline)
      .catch(() => setOnline(false));
  }, []);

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
          throw new Error('No internet connection');
        }
        const { nativeId } = await downloadOfflineTopo(
          pack,
          (status) => {
            setRecords((current) => ({
              ...current,
              [pack.manifest.id]: reduceOfflineCache(
                {
                  ...(current[pack.manifest.id] ?? emptyOfflineCacheRecord(pack.manifest.id)),
                  nativeId,
                },
                status.state === 'complete'
                  ? { type: 'complete', bytes: status.completedResourceSize }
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
          },
        }));
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Download failed';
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
    const nativeId = records[packId]?.nativeId;
    if (nativeId) {
      await cancelOfflineTopo(nativeId);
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
    const nativeId = records[packId]?.nativeId;
    if (nativeId) {
      await deleteOfflineTopo(nativeId);
    }
    setRecords((current) => ({
      ...current,
      [packId]: reduceOfflineCache(
        current[packId] ?? emptyOfflineCacheRecord(packId),
        { type: 'removed' },
      ),
    }));
  }, [records]);

  return { records, online, download, cancel, remove, refresh };
}
