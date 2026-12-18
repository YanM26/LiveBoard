import { useCallback, useEffect, useRef, useState } from 'react';

export const CANVAS_SAVE_DEBOUNCE_MS = 1500;
const META_TOUCH_INTERVAL_MS = 15_000;

export type CanvasSaveState = 'saved' | 'pending' | 'saving' | 'error';

export interface TimestampedCanvasEntity {
  id: string;
  updatedAtMs?: number;
}

interface UseDebouncedCanvasSaveOptions<T extends TimestampedCanvasEntity> {
  boardId: string;
  canEdit: boolean;
  debounceMs?: number;
  getTotalCount: () => number;
  persistBatch: (
    targetBoardId: string,
    upserts: T[],
    deletes: string[],
    totalCount: number,
    touchMeta: boolean
  ) => Promise<void>;
  onSaved?: (savedAtMs: number) => void;
}

export function useDebouncedCanvasSave<T extends TimestampedCanvasEntity>({
  boardId,
  canEdit,
  debounceMs = CANVAS_SAVE_DEBOUNCE_MS,
  getTotalCount,
  persistBatch,
  onSaved,
}: UseDebouncedCanvasSaveOptions<T>) {
  const [saveState, setSaveState] = useState<CanvasSaveState>('saved');

  const pendingUpsertsRef = useRef<Map<string, T>>(new Map());
  const pendingDeletesRef = useRef<Set<string>>(new Set());
  const inFlightUpsertsRef = useRef<Map<string, T>>(new Map());
  const inFlightDeletesRef = useRef<Set<string>>(new Set());
  const localMutationTimesRef = useRef<Map<string, number>>(new Map());

  const timerRef = useRef<number | null>(null);
  const flushingRef = useRef(false);
  const lastSyncedCountRef = useRef<number | null>(null);
  const lastMetaTouchAtRef = useRef(0);

  const optionsRef = useRef({
    boardId,
    canEdit,
    debounceMs,
    getTotalCount,
    persistBatch,
    onSaved,
  });
  optionsRef.current = {
    boardId,
    canEdit,
    debounceMs,
    getTotalCount,
    persistBatch,
    onSaved,
  };

  const clearDebounceTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const hasPendingChanges = useCallback(
    () => pendingUpsertsRef.current.size > 0 || pendingDeletesRef.current.size > 0,
    []
  );

  const flush = useCallback(
    async (options?: { targetBoardId?: string; forceTouchMeta?: boolean; drainAll?: boolean }) => {
      const {
        boardId: currentBoardId,
        canEdit: editable,
        debounceMs: waitMs,
        getTotalCount: readCount,
        persistBatch: commit,
        onSaved: notifySaved,
      } = optionsRef.current;
      const targetBoardId = options?.targetBoardId ?? currentBoardId;
      const forceTouchMeta = Boolean(options?.forceTouchMeta);
      const drainAll = Boolean(options?.drainAll);

      if (!editable || flushingRef.current || !hasPendingChanges()) return;

      clearDebounceTimer();
      flushingRef.current = true;
      setSaveState('saving');

      try {
        do {
          const upserts = Array.from(pendingUpsertsRef.current.values());
          const deletes = Array.from(pendingDeletesRef.current.values());
          if (upserts.length === 0 && deletes.length === 0) break;

          inFlightUpsertsRef.current = new Map(upserts.map((item) => [item.id, item]));
          inFlightDeletesRef.current = new Set(deletes);

          for (const item of upserts) {
            if (pendingUpsertsRef.current.get(item.id) === item) {
              pendingUpsertsRef.current.delete(item.id);
            }
          }
          for (const id of deletes) {
            pendingDeletesRef.current.delete(id);
          }

          const totalCount = readCount();
          const shouldTouchMeta =
            forceTouchMeta ||
            lastSyncedCountRef.current !== totalCount ||
            Date.now() - lastMetaTouchAtRef.current > META_TOUCH_INTERVAL_MS;

          try {
            await commit(targetBoardId, upserts, deletes, totalCount, shouldTouchMeta);
            inFlightUpsertsRef.current.clear();
            inFlightDeletesRef.current.clear();
            if (shouldTouchMeta) {
              lastSyncedCountRef.current = totalCount;
              lastMetaTouchAtRef.current = Date.now();
            }
          } catch (err) {
            for (const [id, item] of inFlightUpsertsRef.current) {
              if (!pendingUpsertsRef.current.has(id) && !pendingDeletesRef.current.has(id)) {
                pendingUpsertsRef.current.set(id, item);
              }
            }
            for (const id of inFlightDeletesRef.current) {
              if (!pendingUpsertsRef.current.has(id)) {
                pendingDeletesRef.current.add(id);
              }
            }
            inFlightUpsertsRef.current.clear();
            inFlightDeletesRef.current.clear();
            throw err;
          }
        } while (drainAll && hasPendingChanges());

        const now = Date.now();
        notifySaved?.(now);

        // If the user kept editing while the batch was committing, wait for 1.5s of inactivity
        if (hasPendingChanges()) {
          setSaveState('pending');
          if (timerRef.current === null) {
            timerRef.current = window.setTimeout(() => {
              timerRef.current = null;
              void flush();
            }, waitMs);
          }
        } else {
          setSaveState('saved');
        }
      } catch {
        setSaveState('error');
      } finally {
        flushingRef.current = false;
      }
    },
    [clearDebounceTimer, hasPendingChanges]
  );

  const schedule = useCallback(
    (upserts: T[], deletes: string[] = []) => {
      const { canEdit: editable, debounceMs: waitMs } = optionsRef.current;
      if (!editable || (upserts.length === 0 && deletes.length === 0)) return;

      const now = Date.now();
      for (const id of deletes) {
        pendingUpsertsRef.current.delete(id);
        pendingDeletesRef.current.add(id);
        localMutationTimesRef.current.set(id, now);
      }
      for (const item of upserts) {
        pendingDeletesRef.current.delete(item.id);
        pendingUpsertsRef.current.set(item.id, item);
        localMutationTimesRef.current.set(item.id, Math.max(now, item.updatedAtMs || 0));
      }

      if (!flushingRef.current) {
        setSaveState('pending');
      }

      // Reset inactivity timer so Firestore only commits after 1.5s of inactivity
      clearDebounceTimer();
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        void flush();
      }, waitMs);
    },
    [clearDebounceTimer, flush]
  );

  const markInitialSyncedCount = useCallback((count: number) => {
    lastSyncedCountRef.current = count;
  }, []);

  const isLocalWriteProtected = useCallback(
    (id: string, incomingUpdatedAtMs?: number): boolean => {
      if (
        pendingUpsertsRef.current.has(id) ||
        inFlightUpsertsRef.current.has(id) ||
        pendingDeletesRef.current.has(id) ||
        inFlightDeletesRef.current.has(id)
      ) {
        return true;
      }
      const localMutAt = localMutationTimesRef.current.get(id) ?? 0;
      return localMutAt > (incomingUpdatedAtMs ?? 0);
    },
    []
  );

  const isLocalDeleteProtected = useCallback((id: string): boolean => {
    return pendingUpsertsRef.current.has(id) || inFlightUpsertsRef.current.has(id);
  }, []);

  const reconcileIncomingMap = useCallback(
    (
      incoming: Record<string, T>,
      current: Record<string, T>,
      lockedIds?: ReadonlySet<string>,
      isEqual?: (a: T, b: T) => boolean
    ): Record<string, T> => {
      const reconciled: Record<string, T> = {};

      for (const [id, remoteItem] of Object.entries(incoming)) {
        if (pendingDeletesRef.current.has(id) || inFlightDeletesRef.current.has(id)) {
          continue;
        }
        const localPrev = current[id];
        const pendingLocal = pendingUpsertsRef.current.get(id);
        const inFlightLocal = inFlightUpsertsRef.current.get(id);
        const localMutAt = localMutationTimesRef.current.get(id) ?? 0;

        let chosen: T = remoteItem;
        if (pendingLocal) {
          chosen = pendingLocal;
        } else if (inFlightLocal) {
          chosen = inFlightLocal;
        } else if (lockedIds?.has(id) && localPrev) {
          chosen = localPrev;
        } else if (localPrev && localMutAt > (remoteItem.updatedAtMs ?? 0)) {
          chosen = localPrev;
        }

        reconciled[id] =
          localPrev && isEqual && isEqual(localPrev, chosen) ? localPrev : chosen;
      }

      for (const [id, item] of inFlightUpsertsRef.current) {
        if (!reconciled[id] && !pendingDeletesRef.current.has(id)) {
          reconciled[id] = item;
        }
      }
      for (const [id, item] of pendingUpsertsRef.current) {
        if (!pendingDeletesRef.current.has(id)) {
          reconciled[id] = item;
        }
      }

      return reconciled;
    },
    []
  );

  // Flush queued changes before tab hide, page unload, board switch, or unmount
  useEffect(() => {
    const activeBoardId = boardId;
    lastSyncedCountRef.current = null;
    localMutationTimesRef.current.clear();
    setSaveState('saved');

    const flushAllOnExit = () => {
      void flush({ targetBoardId: activeBoardId, forceTouchMeta: true, drainAll: true });
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushAllOnExit();
      }
    };

    window.addEventListener('pagehide', flushAllOnExit);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushAllOnExit);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearDebounceTimer();
      flushAllOnExit();
    };
  }, [boardId, clearDebounceTimer, flush]);

  return {
    saveState,
    schedule,
    flush,
    markInitialSyncedCount,
    isLocalWriteProtected,
    isLocalDeleteProtected,
    reconcileIncomingMap,
  };
}
