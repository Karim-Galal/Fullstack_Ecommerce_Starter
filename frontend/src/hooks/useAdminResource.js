'use client';

import { useCallback } from 'react';
import { useQuery } from '@/hooks/useQuery';
import { queryKeys } from '@/lib/query-keys';
import { useAuthStore } from '@/stores/authStore';

function unwrapResource(response) {
  if (
    response &&
    typeof response === 'object' &&
    !Array.isArray(response) &&
    Object.prototype.hasOwnProperty.call(response, 'data')
  ) {
    return response.data ?? null;
  }

  return response ?? null;
}

/**
 * Detail resource state for admin pages backed by the shared query cache.
 *
 * Cached detail data stays visible while refreshing in the background, and
 * mutations can update it with `setData` without dropping the cached response
 * envelope. Keys are scoped by admin user and resource/id.
 */
export function useAdminResource(
  fetchResource,
  { enabled = true, resource, id, cacheKey } = {}
) {
  const userId = useAuthStore((state) => state.user?.id ?? null);

  const resolvedCacheKey =
    typeof cacheKey === 'function'
      ? cacheKey({ userId, resource, id })
      : cacheKey ||
        queryKeys.adminDetail(
          userId,
          resource || fetchResource?.cacheResource || 'resource',
          id ?? 'singleton'
        );

  const {
    data: response,
    status,
    error,
    isRefreshing,
    refetch,
    setData: setCachedData,
  } = useQuery({
    queryKey: resolvedCacheKey,
    queryFn: ({ signal }) => fetchResource({ signal }),
    enabled,
    staleTime: 0,
  });

  const data = unwrapResource(response);

  const setData = useCallback(
    (updater) => {
      setCachedData((currentResponse) => {
        const currentData = unwrapResource(currentResponse);
        const nextData =
          typeof updater === 'function' ? updater(currentData) : updater;

        if (
          currentResponse &&
          typeof currentResponse === 'object' &&
          !Array.isArray(currentResponse) &&
          Object.prototype.hasOwnProperty.call(currentResponse, 'data')
        ) {
          return { ...currentResponse, data: nextData };
        }

        return { data: nextData };
      });
    },
    [setCachedData]
  );

  const refresh = useCallback(() => {
    return refetch();
  }, [refetch]);

  return {
    data,
    setData,
    status,
    error,
    refresh,
    isRefreshing,
  };
}
