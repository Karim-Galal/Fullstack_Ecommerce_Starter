'use client';

import { useCallback, useEffect, useState } from 'react';
import { useQuery } from '@/hooks/useQuery';
import { serializeQueryKey } from '@/lib/query-cache';
import { queryKeys } from '@/lib/query-keys';
import { useAuthStore } from '@/stores/authStore';

export function useDebouncedValue(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);

    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

function normalizePagination(response, fallbackPerPage) {
  const hasPaginatorMeta =
    response?.meta !== undefined || response?.current_page !== undefined;

  if (!hasPaginatorMeta) {
    const count = Array.isArray(response?.data) ? response.data.length : 0;

    return {
      currentPage: 1,
      lastPage: 1,
      perPage: count || fallbackPerPage,
      total: count,
      from: count > 0 ? 1 : null,
      to: count > 0 ? count : null,
    };
  }

  const meta = response?.meta || response || {};

  return {
    currentPage: Number(meta.current_page) || 1,
    lastPage: Number(meta.last_page) || 1,
    perPage: Number(meta.per_page) || fallbackPerPage,
    total: Number(meta.total) || 0,
    from: meta.from ?? null,
    to: meta.to ?? null,
  };
}

/**
 * Shared list state for admin modules built on the shared query cache.
 *
 * - Keeps the previous page's rows visible while a new page/query loads.
 * - Caches by authenticated user, resource and full query, so navigating back
 *   shows cached rows immediately and revalidates in the background.
 * - Supports both raw Laravel paginators and API Resource collections.
 */
export function useAdminList({
  fetchPage,
  query = {},
  enabled = true,
  perPage = 20,
  resource,
  cacheKey,
} = {}) {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const queryKey = serializeQueryKey(query || {});

  const [pageState, setPageState] = useState({ key: queryKey, value: 1 });
  const page = pageState.key === queryKey ? pageState.value : 1;

  const setPage = useCallback(
    (next) => {
      setPageState((current) => {
        const currentPage = current.key === queryKey ? current.value : 1;

        return {
          key: queryKey,
          value: typeof next === 'function' ? next(currentPage) : next,
        };
      });
    },
    [queryKey]
  );

  const resolveCacheKey = () => {
    if (typeof cacheKey === 'function') {
      return cacheKey({
        query,
        queryKey,
        page,
        perPage,
        resource,
        userId,
      });
    }

    if (cacheKey) return cacheKey;

    const resourceName = resource || fetchPage?.cacheResource || 'resource';

    return queryKeys.adminList(userId, resourceName, {
      query: query || {},
      page,
      per_page: perPage,
    });
  };

  const resolvedCacheKey = resolveCacheKey();

  const {
    data: response,
    status: queryStatus,
    error,
    isRefreshing: queryIsRefreshing,
    isPreviousData,
    refetch,
    setData,
  } = useQuery({
    queryKey: resolvedCacheKey,
    queryFn: ({ signal }) =>
      fetchPage(
        { ...(query || {}), page, per_page: perPage },
        { signal }
      ),
    enabled,
    staleTime: 0,
    keepPreviousData: true,
  });

  const items = Array.isArray(response?.data) ? response.data : [];
  const pagination = response
    ? normalizePagination(response, perPage)
    : null;

  // Deleting the last item on the last page can leave the current page out of
  // range. Clamp it once the current key's response has actually arrived (not
  // while keepPreviousData is still showing the prior page/query).
  if (
    enabled &&
    response &&
    !isPreviousData &&
    pagination &&
    page > pagination.lastPage
  ) {
    setPageState({
      key: queryKey,
      value: Math.max(1, pagination.lastPage),
    });
  }

  const refresh = useCallback(() => {
    return refetch();
  }, [refetch]);

  const resetPage = useCallback(() => setPage(1), [setPage]);

  const setItems = useCallback(
    (updater) => {
      setData((currentResponse) => {
        const currentItems = Array.isArray(currentResponse?.data)
          ? currentResponse.data
          : [];
        const nextItems =
          typeof updater === 'function' ? updater(currentItems) : updater;

        return {
          ...(currentResponse && !Array.isArray(currentResponse)
            ? currentResponse
            : {}),
          data: Array.isArray(nextItems) ? nextItems : [],
        };
      });
    },
    [setData]
  );

  return {
    items,
    pagination,
    status: queryStatus,
    error,
    page,
    setPage,
    resetPage,
    refresh,
    isRefreshing: queryIsRefreshing,
    setItems,
    response,
  };
}
