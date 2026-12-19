'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { SearchInput } from '@/components/ui/forms/SearchInput';
import { Button } from '@/components/ui/Button';
import { RefreshingIndicator } from '@/components/ui/feedback/RefreshingIndicator';
import { useQuery } from '@/hooks/useQuery';
import { queryKeys } from '@/lib/query-keys';
import { getProductName } from '@/lib/product';
import { adminProductService } from '@/services/admin';
import { useAuthStore } from '@/stores/authStore';

const activeProductQuery = {
  query: { is_active: 1 },
  page: 1,
  per_page: 100,
};

/**
 * Shared product assignment control used by coupons and offers.
 *
 * Only active products are fetched. `knownProducts` keeps already-assigned
 * products visible when editing a record whose products fall outside the first
 * page of the fetch.
 */
export function AdminProductPicker({
  selectedIds,
  onToggle,
  knownProducts = [],
  labels,
}) {
  const locale = useLocale();
  const tCommon = useTranslations('common');
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const [search, setSearch] = useState('');

  const {
    data: response,
    status,
    isRefreshing,
    refetch,
  } = useQuery({
    queryKey: queryKeys.adminList(userId, 'products', activeProductQuery),
    queryFn: ({ signal }) =>
      adminProductService.list({ per_page: 100, is_active: 1 }, { signal }),
    staleTime: 0,
  });

  const products = useMemo(
    () => (Array.isArray(response?.data) ? response.data : []),
    [response],
  );

  const mergedProducts = useMemo(() => {
    const map = new Map();

    knownProducts.forEach((product) => map.set(product.id, product));
    products.forEach((product) => map.set(product.id, product));

    return Array.from(map.values());
  }, [knownProducts, products]);

  const visibleProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return mergedProducts;

    return mergedProducts.filter((product) =>
      `${getProductName(product, locale)} ${product.sku || ''}`
        .toLowerCase()
        .includes(term)
    );
  }, [mergedProducts, search, locale]);

  return (
    <div className="rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-medium text-text-primary">{labels.title}</h3>
        <div className="flex flex-wrap items-center gap-2">
          {status === 'ready' && isRefreshing && (
            <RefreshingIndicator
              label={labels.refreshing || tCommon('refreshing')}
            />
          )}
          <span className="text-sm text-text-tertiary">
            {labels.selected(selectedIds.length)}
          </span>
        </div>
      </div>
      <p className="mt-1 text-sm text-text-secondary">{labels.hint}</p>

      <div className="mt-3">
        <SearchInput
          id={`admin-product-picker-${labels.title}`}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onClear={() => setSearch('')}
          placeholder={labels.searchPlaceholder}
          label={labels.searchPlaceholder}
          clearLabel={labels.clear}
          className="w-full"
        />
      </div>

      {status === 'loading' && (
        <p className="mt-3 text-sm text-text-tertiary">{labels.loading}</p>
      )}

      {status === 'error' && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-error">{labels.error}</p>
          <Button type="button" variant="outline" size="xs" onClick={refetch}>
            {tCommon('retry')}
          </Button>
        </div>
      )}

      {status === 'ready' && (
        <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto">
          {visibleProducts.length === 0 && (
            <li className="p-3 text-sm text-text-tertiary">{labels.empty}</li>
          )}
          {visibleProducts.map((product) => (
            <li key={product.id}>
              <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface-hover">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border text-primary focus:ring-2 focus:ring-primary"
                  checked={selectedIds.includes(product.id)}
                  onChange={() => onToggle(product.id)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-text-primary">
                    {getProductName(product, locale)}
                  </span>
                  <span className="block truncate text-xs text-text-tertiary">
                    {product.sku || '—'}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
