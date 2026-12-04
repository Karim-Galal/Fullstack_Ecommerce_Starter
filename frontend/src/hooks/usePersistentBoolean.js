'use client';

import { useCallback, useSyncExternalStore } from 'react';

const listeners = new Set();

/**
 * Boolean UI preference backed by localStorage.
 *
 * `useSyncExternalStore` provides a stable server snapshot (the fallback) and
 * reads the stored value only on the client, so there is no hydration
 * mismatch and no setState call inside an effect.
 */
export function usePersistentBoolean(key, fallback = false) {
  const subscribe = useCallback((callback) => {
    const handleStorage = (event) => {
      if (event.key === key) callback();
    };

    listeners.add(callback);
    window.addEventListener('storage', handleStorage);

    return () => {
      listeners.delete(callback);
      window.removeEventListener('storage', handleStorage);
    };
  }, [key]);

  const getSnapshot = useCallback(() => {
    try {
      const stored = window.localStorage.getItem(key);

      return stored === null ? fallback : stored === 'true';
    } catch {
      return fallback;
    }
  }, [key, fallback]);

  const getServerSnapshot = useCallback(() => fallback, [fallback]);

  const value = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  const setValue = useCallback(
    (next) => {
      const resolved =
        typeof next === 'function' ? next(getSnapshot()) : next;

      try {
        window.localStorage.setItem(key, String(resolved));
      } catch {
        // Persisting a UI preference is best-effort.
      }

      listeners.forEach((listener) => listener());
    },
    [getSnapshot, key]
  );

  return [value, setValue];
}
