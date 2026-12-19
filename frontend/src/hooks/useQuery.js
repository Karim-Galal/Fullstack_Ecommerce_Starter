'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  EMPTY_QUERY_SNAPSHOT,
  ensureQueryEntry,
  fetchQuery,
  getQuerySnapshot,
  serializeQueryKey,
  setQueryData,
  subscribeQuery,
} from '@/lib/query-cache';
import { DEFAULT_STALE_TIME } from '@/lib/query-keys';

/**
 * Reads and revalidates one shared cache entry.
 *
 * - Keeps cached data visible while a background revalidation is in flight.
 * - Deduplicates concurrent requests for the same key.
 * - Only auto-fetches when there is no data yet (and no error) or when the
 *   entry is stale/invalidated. Failed refreshes require a manual `refetch`.
 * - `keepPreviousData` keeps the previous key's data visible while a new key
 *   loads, and switches to an error state if the new key fails.
 */
export function useQuery({
  queryKey,
  queryFn,
  enabled = true,
  staleTime = DEFAULT_STALE_TIME,
  keepPreviousData = false,
  persist = null,
}) {
  const keyString = serializeQueryKey(queryKey);

  // Make sure the entry exists (and is hydrated once for persisted keys)
  // before we subscribe to it.
  ensureQueryEntry(queryKey, { persist });

  const queryKeyRef = useRef(queryKey);
  const queryFnRef = useRef(queryFn);
  const persistRef = useRef(persist);

  const subscribe = useCallback(
    (listener) => subscribeQuery(keyString, listener),
    [keyString]
  );

  const getSnapshot = useCallback(
    () => getQuerySnapshot(keyString),
    [keyString]
  );

  const getServerSnapshot = useCallback(() => EMPTY_QUERY_SNAPSHOT, []);

  const snapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  // Keep callback refs current after commit so `refetch` always uses the
  // latest key/fetcher while staying referentially stable.
  useEffect(() => {
    queryKeyRef.current = queryKey;
    queryFnRef.current = queryFn;
    persistRef.current = persist;
  });

  const [previous, setPrevious] = useState({
    data: undefined,
    hasData: false,
  });

  // Derived-state pattern: remember the last loaded payload so a key change
  // can keep showing it while the new key's first request is pending.
  if (
    snapshot.hasData &&
    (!previous.hasData || previous.data !== snapshot.data)
  ) {
    setPrevious({ data: snapshot.data, hasData: true });
  }

  useEffect(() => {
    if (!enabled) return;

    const shouldFetch = (() => {
      if (snapshot.inFlight) return false;

      if (!snapshot.hasData) {
        // Initial failure waits for an explicit retry.
        return !snapshot.error;
      }

      // A failed background refresh must not refetch in a loop.
      if (snapshot.failedAt > snapshot.updatedAt) return false;

      if (snapshot.invalidated) return true;

      return Date.now() - snapshot.updatedAt >= staleTime;
    })();

    if (!shouldFetch) return;

    fetchQuery(queryKey, queryFn, {
      persist,
    }).catch(() => {
      // Errors are stored in the cache snapshot; callers surface them via UI.
    });
    // Deliberately excludes updatedAt/error/inFlight to avoid fetch loops,
    // and fetches for the render that owns the current key/fetcher.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, keyString, staleTime, snapshot.staleVersion]);

  const refetch = useCallback(async () => {
    try {
      return await fetchQuery(queryKeyRef.current, queryFnRef.current, {
        persist: persistRef.current,
      });
    } catch {
      return undefined;
    }
  }, []);

  const setData = useCallback((updater) => {
    return setQueryData(queryKeyRef.current, updater);
  }, []);

  let data = null;
  let status = 'loading';
  let error = null;
  let isRefreshing = false;
  let isPreviousData = false;

  if (!enabled) {
    if (snapshot.hasData) {
      data = snapshot.data;
      status = 'ready';
      error = snapshot.error;
    } else {
      data = null;
      status = 'loading';
    }
  } else if (snapshot.hasData) {
    data = snapshot.data;
    status = 'ready';
    error = snapshot.error;
    isRefreshing = Boolean(snapshot.inFlight || snapshot.invalidated);
  } else if (snapshot.error) {
    data = null;
    status = 'error';
    error = snapshot.error;
  } else if (keepPreviousData && previous.hasData) {
    data = previous.data;
    status = 'ready';
    isPreviousData = true;
    isRefreshing = true;
  } else {
    data = null;
    status = 'loading';
  }

  return {
    data,
    hasData: status === 'ready' && data !== null && data !== undefined,
    status,
    error,
    isRefreshing,
    isPreviousData,
    refetch,
    setData,
    snapshot,
  };
}
