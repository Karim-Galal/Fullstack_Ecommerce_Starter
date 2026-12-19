/**
 * Shared in-memory query cache with optional, strictly validated
 * sessionStorage persistence for public catalog entries only.
 *
 * Sensitive data (cart, addresses, orders, account settings, admin records)
 * stays in memory and is keyed by the authenticated user id. Nothing here is
 * authoritative for payments, stock mutations, permissions or destructive
 * actions.
 */

const entries = new Map();
const PERSIST_PREFIX = 'query-cache:v1:';
const PERSIST_VERSION = 1;
const GC_DELAY_MS = 10 * 60 * 1000;

function stableStringify(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }

  const keys = Object.keys(value)
    .filter((key) => value[key] !== undefined)
    .sort();

  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
    .join(',')}}`;
}

export function serializeQueryKey(key) {
  if (typeof key === 'string') return key;
  return stableStringify(key);
}

export function queryKeyStartsWith(key, prefix) {
  if (!Array.isArray(key) || !Array.isArray(prefix)) return false;
  if (prefix.length > key.length) return false;

  return prefix.every(
    (part, index) => stableStringify(key[index]) === stableStringify(part)
  );
}

function getStorage() {
  if (typeof window === 'undefined') return null;

  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function persistedKey(keyString) {
  return `${PERSIST_PREFIX}${keyString}`;
}

function removePersisted(keyString) {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.removeItem(persistedKey(keyString));
  } catch {
    // Storage failures are non-fatal; the in-memory cache still works.
  }
}

function normalizePersist(persist) {
  if (!persist || typeof persist !== 'object') return null;

  return {
    version: Number.isFinite(persist.version)
      ? persist.version
      : PERSIST_VERSION,
    ttl: Number.isFinite(persist.ttl) && persist.ttl > 0 ? persist.ttl : null,
    locale: persist.locale ?? null,
  };
}

function buildSnapshot(entry) {
  return {
    data: entry.data,
    hasData: entry.hasData,
    error: entry.error,
    updatedAt: entry.updatedAt,
    failedAt: entry.failedAt,
    invalidated: entry.invalidated,
    staleVersion: entry.staleVersion,
    requestId: entry.requestId,
    inFlight: Boolean(entry.inFlight),
  };
}

function emit(entry) {
  entry.cachedSnapshot = buildSnapshot(entry);
  entry.listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // A listener failure must never corrupt cache updates.
    }
  });
}

function abortEntry(entry) {
  try {
    entry.abortController?.abort();
  } catch {
    // Ignore abort failures from already-settled requests.
  }
}

function createEntry(key, keyString) {
  const entry = {
    key: Array.isArray(key) ? [...key] : [key],
    keyString,
    data: undefined,
    hasData: false,
    error: null,
    updatedAt: 0,
    failedAt: 0,
    invalidated: false,
    requestId: 0,
    staleVersion: 0,
    inFlight: null,
    abortController: null,
    persist: null,
    hydrated: false,
    listeners: new Set(),
    gcTimer: null,
    cachedSnapshot: null,
  };

  entry.cachedSnapshot = buildSnapshot(entry);
  return entry;
}

function hydrateEntry(entry) {
  entry.hydrated = true;

  const persist = entry.persist;
  const storage = getStorage();
  if (!persist || !storage) return;

  try {
    const raw = storage.getItem(persistedKey(entry.keyString));
    if (!raw) return;

    const parsed = JSON.parse(raw);
    const expectedVersion = persist.version ?? PERSIST_VERSION;
    const updatedAt = Number(parsed?.updatedAt);
    const ttl = persist.ttl ?? Number(parsed?.ttl);

    const invalid =
      !parsed ||
      parsed.version !== expectedVersion ||
      !Object.prototype.hasOwnProperty.call(parsed, 'data') ||
      parsed.data === null ||
      parsed.data === undefined ||
      !Number.isFinite(updatedAt) ||
      updatedAt <= 0 ||
      (persist.locale !== null &&
        persist.locale !== undefined &&
        parsed.locale !== persist.locale) ||
      (Number.isFinite(ttl) && ttl > 0 && Date.now() - updatedAt > ttl);

    if (invalid) {
      removePersisted(entry.keyString);
      return;
    }

    entry.data = parsed.data;
    entry.hasData = true;
    entry.updatedAt = updatedAt;
    entry.error = null;
    entry.failedAt = 0;
    entry.invalidated = false;
    entry.cachedSnapshot = buildSnapshot(entry);
  } catch {
    removePersisted(entry.keyString);
  }
}

export function ensureQueryEntry(key, { persist } = {}) {
  const keyString = serializeQueryKey(key);
  let entry = entries.get(keyString);

  if (!entry) {
    entry = createEntry(key, keyString);
    entries.set(keyString, entry);
  }

  const normalizedPersist = normalizePersist(persist);
  if (normalizedPersist) {
    entry.persist = normalizedPersist;
    if (!entry.hydrated) hydrateEntry(entry);
  }

  return entry;
}

function persistEntry(entry) {
  const persist = entry.persist;
  if (!persist || !entry.hasData) return;

  const storage = getStorage();
  if (!storage) return;

  try {
    storage.setItem(
      persistedKey(entry.keyString),
      JSON.stringify({
        version: persist.version ?? PERSIST_VERSION,
        data: entry.data,
        updatedAt: entry.updatedAt,
        ttl: persist.ttl,
        locale: persist.locale,
      })
    );
  } catch {
    // Quota or privacy-mode failures are non-fatal.
  }
}

export function getQuerySnapshot(key) {
  const entry = ensureQueryEntry(key);
  return entry.cachedSnapshot;
}

export function subscribeQuery(key, listener) {
  const entry = ensureQueryEntry(key);

  if (entry.gcTimer) {
    clearTimeout(entry.gcTimer);
    entry.gcTimer = null;
  }

  entry.listeners.add(listener);

  return () => {
    entry.listeners.delete(listener);

    if (
      entry.listeners.size === 0 &&
      !entry.inFlight &&
      typeof setTimeout === 'function'
    ) {
      entry.gcTimer = setTimeout(() => {
        if (
          entries.get(entry.keyString) === entry &&
          entry.listeners.size === 0 &&
          !entry.inFlight
        ) {
          entries.delete(entry.keyString);
        }
      }, GC_DELAY_MS);

      entry.gcTimer?.unref?.();
    }
  };
}

export function fetchQuery(key, queryFn, { persist } = {}) {
  const entry = ensureQueryEntry(key, { persist });

  if (entry.inFlight) return entry.inFlight;

  if (typeof queryFn !== 'function') {
    return Promise.reject(new Error('Query function is required'));
  }

  if (entry.gcTimer) {
    clearTimeout(entry.gcTimer);
    entry.gcTimer = null;
  }

  const requestId = entry.requestId + 1;
  entry.requestId = requestId;
  entry.error = null;
  entry.failedAt = 0;
  entry.invalidated = false;

  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  entry.abortController = controller;

  const run = (async () => {
    try {
      const data = await Promise.resolve().then(() =>
        queryFn({ signal: controller?.signal })
      );

      if (
        entries.get(entry.keyString) !== entry ||
        entry.requestId !== requestId
      ) {
        return data;
      }

      entry.data = data;
      entry.hasData = true;
      entry.updatedAt = Date.now();
      entry.error = null;
      entry.failedAt = 0;
      entry.invalidated = false;
      entry.inFlight = null;
      entry.abortController = null;
      persistEntry(entry);
      emit(entry);

      return data;
    } catch (error) {
      if (
        entries.get(entry.keyString) !== entry ||
        entry.requestId !== requestId
      ) {
        return undefined;
      }

      const cancelled =
        error?.kind === 'cancelled' ||
        error?.name === 'AbortError' ||
        error?.code === 'ERR_CANCELED';

      entry.inFlight = null;
      entry.abortController = null;

      if (!cancelled) {
        entry.error = error;
        entry.failedAt = Date.now();
      }

      emit(entry);
      throw error;
    }
  })();

  entry.inFlight = run;
  emit(entry);

  return run;
}

export function setQueryData(key, updater) {
  const entry = ensureQueryEntry(key);

  abortEntry(entry);
  entry.requestId += 1;
  entry.inFlight = null;
  entry.abortController = null;
  entry.error = null;
  entry.failedAt = 0;
  entry.invalidated = false;

  const nextData =
    typeof updater === 'function' ? updater(entry.data) : updater;

  entry.data = nextData;
  entry.hasData = nextData !== undefined;
  entry.updatedAt = Date.now();
  persistEntry(entry);
  emit(entry);

  return nextData;
}

/**
 * Marks matching entries stale while keeping their useful data available.
 * Active queries re-fetch automatically; inactive queries revalidate on their
 * next mount. In-flight requests for matching keys are aborted and ignored.
 */
export function invalidateQueries(matcher) {
  const matches =
    typeof matcher === 'function'
      ? matcher
      : (key) => queryKeyStartsWith(key, matcher);

  entries.forEach((entry) => {
    if (!matches(entry.key, entry)) return;

    entry.invalidated = true;
    entry.requestId += 1;
    entry.staleVersion += 1;
    entry.error = null;
    entry.failedAt = 0;
    abortEntry(entry);
    entry.inFlight = null;
    entry.abortController = null;
    removePersisted(entry.keyString);
    emit(entry);
  });
}

/**
 * Clears every non-public cache entry (cart, account, orders, admin).
 * Subscribed entries are reset in place so components re-render onto the
 * empty snapshot without stale user data; inactive entries are removed.
 */
export function clearPrivateCache() {
  const privateEntries = [];

  entries.forEach((entry) => {
    if (entry.key?.[0] !== 'public') privateEntries.push(entry);
  });

  privateEntries.forEach((entry) => {
    abortEntry(entry);
    entry.requestId += 1;
    entry.staleVersion += 1;
    entry.inFlight = null;
    entry.abortController = null;
    entry.error = null;
    entry.failedAt = 0;
    entry.invalidated = false;
    removePersisted(entry.keyString);

    if (entry.listeners.size > 0) {
      entry.data = undefined;
      entry.hasData = false;
      entry.updatedAt = 0;
      emit(entry);
    } else {
      entries.delete(entry.keyString);
    }
  });
}

export const EMPTY_QUERY_SNAPSHOT = Object.freeze({
  data: undefined,
  hasData: false,
  error: null,
  updatedAt: 0,
  failedAt: 0,
  invalidated: false,
  staleVersion: 0,
  requestId: 0,
  inFlight: false,
});
