'use client';

import { useCallback, useEffect, useRef } from 'react';

const STORAGE_PREFIX = 'admin-form-draft:';
const STORAGE_VERSION = 1;

function buildDraftKey(resource, recordId) {
  const scope = recordId === null || recordId === undefined ? 'create' : `edit:${recordId}`;

  return `${STORAGE_PREFIX}${resource}:${scope}`;
}

function getStorage() {
  if (typeof window === 'undefined') return null;

  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * JSON replacer that drops values browsers cannot faithfully restore after a
 * refresh (File/Blob objects and temporary `blob:` object URLs).
 */
function draftReplacer(_key, value) {
  if (typeof value === 'string' && value.startsWith('blob:')) return undefined;

  if (value && typeof value === 'object') {
    if (typeof File !== 'undefined' && value instanceof File) return undefined;
    if (typeof Blob !== 'undefined' && value instanceof Blob) return undefined;
  }

  return value;
}

function omitFields(value, omitKeys) {
  if (!value || typeof value !== 'object') return {};

  if (!omitKeys || omitKeys.length === 0) return value;

  return Object.fromEntries(
    Object.entries(value).filter(([key]) => !omitKeys.includes(key))
  );
}

function isEqual(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;

  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);

  if (aKeys.length !== bKeys.length) return false;

  return aKeys.every((key) => {
    const aValue = a[key];
    const bValue = b[key];

    if (Array.isArray(aValue) && Array.isArray(bValue)) {
      return (
        aValue.length === bValue.length &&
        aValue.every((item, index) => item === bValue[index])
      );
    }

    return aValue === bValue;
  });
}

/**
 * True when the current form values differ from the baseline the form was
 * opened with. Used by explicit Cancel actions to decide whether to ask the
 * user before discarding a draft.
 */
export function isFormDraftDirty(value, baseline, omitKeys = []) {
  return !isEqual(omitFields(value, omitKeys), omitFields(baseline, omitKeys));
}

/**
 * Read a persisted draft. Returns `null` when storage is unavailable, the key
 * is missing, or the stored payload is not valid draft JSON.
 */
export function readFormDraft(resource, recordId = null, omitKeys = []) {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(buildDraftKey(resource, recordId));
    if (!raw) return null;

    const parsed = JSON.parse(raw);

    if (
      !parsed ||
      parsed.version !== STORAGE_VERSION ||
      !parsed.data ||
      typeof parsed.data !== 'object' ||
      Array.isArray(parsed.data)
    ) {
      return null;
    }

    return omitFields(parsed.data, omitKeys);
  } catch {
    return null;
  }
}

export function clearFormDraft(resource, recordId = null) {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.removeItem(buildDraftKey(resource, recordId));
  } catch {
    // Storage failures must never break the form.
  }
}

function writeFormDraft(resource, recordId, data) {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.setItem(
      buildDraftKey(resource, recordId),
      JSON.stringify(
        {
          version: STORAGE_VERSION,
          savedAt: Date.now(),
          data,
        },
        draftReplacer
      )
    );
  } catch {
    // Quota, privacy mode, or serialization failures are non-fatal.
  }
}

/**
 * Session-scoped form draft preservation for Admin create/edit forms.
 *
 * - One key per resource and record (`create` is distinct from every edit id).
 * - Persists only when the form differs from the baseline it was opened with.
 * - Clears the draft automatically when the form returns to its baseline.
 * - `omitKeys` keeps sensitive values (for example passwords) out of storage.
 *
 * The caller is responsible for restoring a draft in its open handler with
 * `readFormDraft()` before falling back to freshly fetched server data.
 */
export function useFormDraft({
  resource,
  recordId = null,
  value,
  baseline,
  enabled = true,
  omitKeys = [],
}) {
  const omitKeysRef = useRef(omitKeys);

  useEffect(() => {
    omitKeysRef.current = omitKeys;
  });

  useEffect(() => {
    if (!enabled) return;

    const next = omitFields(value, omitKeysRef.current);
    const base = omitFields(baseline, omitKeysRef.current);

    if (isEqual(next, base)) {
      clearFormDraft(resource, recordId);
      return;
    }

    writeFormDraft(resource, recordId, next);
  }, [resource, recordId, value, baseline, enabled]);

  const discardDraft = useCallback(() => {
    clearFormDraft(resource, recordId);
  }, [resource, recordId]);

  return { discardDraft };
}
