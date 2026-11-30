'use client';

import { useCallback, useEffect, useState } from 'react';

export function useAdminResource(fetchResource, { enabled = true } = {}) {
  const [resourceState, setResourceState] = useState({
    resource: fetchResource,
    data: null,
    status: 'loading',
    error: null,
  });
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;

    const controller = new AbortController();
    let active = true;

    fetchResource({ signal: controller.signal })
      .then((response) => {
        if (!active) return;

        setResourceState({
          resource: fetchResource,
          data: response?.data ?? response,
          status: 'ready',
          error: null,
        });
      })
      .catch((requestError) => {
        if (!active || requestError?.kind === 'cancelled') return;

        setResourceState({
          resource: fetchResource,
          data: null,
          status: 'error',
          error: requestError,
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [enabled, fetchResource, reloadToken]);

  const setData = useCallback(
    (nextData) => {
      setResourceState((previous) => {
        const currentData =
          previous.resource === fetchResource ? previous.data : null;

        return {
          resource: fetchResource,
          data:
            typeof nextData === 'function'
              ? nextData(currentData)
              : nextData,
          status: 'ready',
          error: null,
        };
      });
    },
    [fetchResource]
  );

  const refresh = useCallback(() => {
    setResourceState({
      resource: fetchResource,
      data: null,
      status: 'loading',
      error: null,
    });

    setReloadToken((token) => token + 1);
  }, [fetchResource]);

  const currentState =
    resourceState.resource === fetchResource
      ? resourceState
      : {
          data: null,
          status: 'loading',
          error: null,
        };

  return {
    data: currentState.data,
    setData,
    status: currentState.status,
    error: currentState.error,
    refresh,
  };
}