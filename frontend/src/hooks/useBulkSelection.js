'use client';

import { useCallback, useMemo, useState } from 'react';

const defaultGetRowKey = (item) => item.id;
const EMPTY_SET = new Set();

/**
 * Keeps a page-local selection in sync with the currently visible rows.
 *
 * Selection is intentionally limited to the visible page. The selection key
 * combines the caller's query/page key with the visible IDs, so changing the
 * result set (search, filters, pagination, refresh) discards hidden IDs
 * without needing an effect that writes state after rendering.
 */
export function useBulkSelection({
  items = [],
  getRowKey = defaultGetRowKey,
  resetKey,
} = {}) {
  const visibleIds = useMemo(() => {
    const ids = [];
    const seen = new Set();

    items.forEach((item) => {
      const id = getRowKey(item);

      if (id === undefined || id === null || seen.has(id)) return;

      seen.add(id);
      ids.push(id);
    });

    return ids;
  }, [items, getRowKey]);

  const selectionKey = `${resetKey ?? ''}|${visibleIds.join(',')}`;
  const [selectionState, setSelectionState] = useState(() => ({
    key: selectionKey,
    ids: new Set(),
  }));

  const selectedIdSet =
    selectionState.key === selectionKey ? selectionState.ids : EMPTY_SET;

  const updateSelection = useCallback(
    (updater) => {
      setSelectionState((current) => {
        const currentIds =
          current.key === selectionKey ? current.ids : EMPTY_SET;

        return {
          key: selectionKey,
          ids: updater(currentIds),
        };
      });
    },
    [selectionKey]
  );

  const toggle = useCallback(
    (id) => {
      updateSelection((current) => {
        const next = new Set(current);

        if (next.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
        }

        return next;
      });
    },
    [updateSelection]
  );

  const toggleAll = useCallback(() => {
    updateSelection((current) => {
      const allSelected =
        visibleIds.length > 0 &&
        visibleIds.every((id) => current.has(id));
      const next = new Set(current);

      if (allSelected) {
        visibleIds.forEach((id) => next.delete(id));
      } else {
        visibleIds.forEach((id) => next.add(id));
      }

      return next;
    });
  }, [updateSelection, visibleIds]);

  const clearSelection = useCallback(() => {
    updateSelection(() => new Set());
  }, [updateSelection]);

  const isSelected = useCallback(
    (id) => selectedIdSet.has(id),
    [selectedIdSet]
  );

  const selectedIds = useMemo(
    () => visibleIds.filter((id) => selectedIdSet.has(id)),
    [visibleIds, selectedIdSet]
  );

  const isAllSelected =
    visibleIds.length > 0 &&
    visibleIds.every((id) => selectedIdSet.has(id));
  const isIndeterminate =
    !isAllSelected && visibleIds.some((id) => selectedIdSet.has(id));

  return {
    selectedIds,
    selectedIdSet,
    selectedCount: selectedIds.length,
    isSelected,
    isAllSelected,
    isIndeterminate,
    toggle,
    toggleAll,
    clearSelection,
  };
}
