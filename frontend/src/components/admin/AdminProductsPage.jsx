'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Icon } from '@/components/icons';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Input';
import { IconButton } from '@/components/ui/actions/IconButton';
import { SearchInput } from '@/components/ui/forms/SearchInput';
import { ConfirmDialog } from '@/components/ui/overlays/ConfirmDialog';
import { useToast } from '@/components/ui/feedback/ToastProvider';
import { EmptyState } from '@/components/ui/data-display/EmptyState';
import {
  AdminPageHeader,
  AdminPermissionDenied,
} from '@/components/admin/shared/AdminPageHeader';
import { AdminLinkButton } from '@/components/admin/shared/AdminLinkButton';
import {
  AdminStatusBadge,
  AdminTable,
  AdminTableSkeleton,
} from '@/components/admin/shared/AdminTable';
import {
  AdminPaginationBar,
  AdminResultSummary,
} from '@/components/admin/shared/AdminPagination';
import { useAdminList, useDebouncedValue } from '@/hooks/useAdminList';
import { getApiErrorMessage } from '@/lib/api-error';
import { formatDate } from '@/lib/date';
import {
  formatProductPrice,
  getCategoryName,
  getProductImage,
  getProductName,
} from '@/lib/product';
import { adminProductService } from '@/services/admin';
import { useAuthStore } from '@/stores/authStore';

const PAGE_SIZE = 15;
const DEFAULT_SORT = 'created_at:desc';
const MOBILE_MEDIA_QUERY = '(max-width: 47.999rem)';

function subscribeToMobileQuery(callback) {
  const mediaQuery = window.matchMedia(MOBILE_MEDIA_QUERY);
  mediaQuery.addEventListener('change', callback);

  return () => mediaQuery.removeEventListener('change', callback);
}

function getMobileSnapshot() {
  return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
}

function getMobileServerSnapshot() {
  return false;
}

function useIsMobile() {
  return useSyncExternalStore(
    subscribeToMobileQuery,
    getMobileSnapshot,
    getMobileServerSnapshot
  );
}

export function AdminProductsPage() {
  const locale = useLocale();
  const t = useTranslations('admin');
  const tCommon = useTranslations('common');
  const { toast } = useToast();
  const hasPermission = useAuthStore((state) => state.hasPermission);
  const canView = hasPermission('products.view');
  const canCreate = hasPermission('products.create');
  const canEdit = hasPermission('products.update');
  const canDelete = hasPermission('products.delete');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const normalizedSearch = debouncedSearch.trim();
  const [statusFilter, setStatusFilter] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [sortValue, setSortValue] = useState(DEFAULT_SORT);
  const [viewMode, setViewMode] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const isMobile = useIsMobile();
  const effectiveView = viewMode || (isMobile ? 'cards' : 'table');

  const [sort, direction] = sortValue.split(':');

  const query = {
    search: normalizedSearch || undefined,
    is_active: statusFilter || undefined,
    in_stock: stockFilter || undefined,
    sort,
    direction,
  };

  const {
    items,
    pagination,
    status,
    error,
    setPage,
    refresh,
    isRefreshing,
  } = useAdminList({
    fetchPage: adminProductService.list,
    query,
    enabled: canView,
    perPage: PAGE_SIZE,
  });

  if (!canView) {
    return (
      <AdminPermissionDenied
        title={t('productsNoAccessTitle')}
        description={t('productsNoAccessText')}
      />
    );
  }

  const hasActiveFilters =
    Boolean(normalizedSearch) ||
    Boolean(statusFilter) ||
    Boolean(stockFilter) ||
    sortValue !== DEFAULT_SORT;

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setStockFilter('');
    setSortValue(DEFAULT_SORT);
    setPage(1);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;

    setDeleting(true);

    try {
      await adminProductService.delete(deleteTarget.id);
      toast({ variant: 'success', description: t('productDeleted') });
      setDeleteTarget(null);
      refresh();
    } catch (deleteError) {
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(
          deleteError,
          tCommon,
          t('loadErrorText')
        ),
      });
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'product',
      label: t('productsTableProduct'),
      cellClassName: 'max-w-[22rem]',
      render: (product) => (
        <div>
          <span className="block truncate font-medium text-text-primary">
            {getProductName(product, locale) || t('productsUntitled')}
          </span>
          <span className="mt-0.5 block truncate text-xs text-text-tertiary">
            {product.slug}
          </span>
        </div>
      ),
    },
    {
      key: 'sku',
      label: t('productsTableSku'),
      render: (product) => product.sku || '—',
    },
    {
      key: 'category',
      label: t('productsTableCategory'),
      render: (product) =>
        getCategoryName(product.category, locale) || t('productNoCategory'),
    },
    {
      key: 'price',
      label: t('productsTablePrice'),
      cellClassName: 'whitespace-nowrap font-medium text-text-primary',
      render: (product) => formatProductPrice(product.price, locale),
    },
    {
      key: 'stock',
      label: t('productsTableStock'),
      cellClassName: 'whitespace-nowrap',
      render: (product) => (
        <span className={Number(product.stock) > 0 ? '' : 'font-medium text-error'}>
          {product.stock}
        </span>
      ),
    },
    {
      key: 'status',
      label: t('productsTableStatus'),
      render: (product) => (
        <AdminStatusBadge
          status={product.is_active ? 'active' : 'inactive'}
          label={product.is_active ? tCommon('active') : tCommon('inactive')}
        />
      ),
    },
    {
      key: 'updated',
      label: t('productsTableUpdated'),
      render: (product) =>
        formatDate(product.updated_at || product.created_at, locale) || '—',
    },
  ];

  const productActions = (product) => {
    const productName = getProductName(product, locale) || t('productsUntitled');

    return (
      <div className="flex items-center justify-end gap-1">
        {canEdit && (
          <Link
            href={`/${locale}/admin/products/${product.id}/edit`}
            title={t('productEdit')}
            aria-label={`${t('productEdit')}: ${productName}`}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <Icon name="edit" size="sm" />
          </Link>
        )}
        {canDelete && (
          <IconButton
            name="delete"
            label={`${tCommon('delete')}: ${productName}`}
            title={tCommon('delete')}
            variant="danger"
            size="sm"
            onClick={() => setDeleteTarget(product)}
          />
        )}
      </div>
    );
  };

  const renderCard = (product) => {
    const productName = getProductName(product, locale) || t('productsUntitled');
    const image = getProductImage(product, 'card');

    return (
      <div className="flex gap-3">
        <div className="size-16 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-sunken sm:size-20">
          {image ? (
            <img
              src={image}
              alt=""
              loading="lazy"
              className="size-full object-cover"
            />
          ) : (
            <span className="flex size-full items-center justify-center text-text-tertiary">
              <Icon name="image" size="md" />
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              {canEdit ? (
                <Link
                  href={`/${locale}/admin/products/${product.id}/edit`}
                  className="block truncate font-medium text-text-primary hover:text-primary"
                >
                  {productName}
                </Link>
              ) : (
                <p className="truncate font-medium text-text-primary">
                  {productName}
                </p>
              )}

              <p className="mt-0.5 truncate text-xs text-text-tertiary">
                {t('productsTableSku')}: {product.sku || '—'}
              </p>
            </div>

            <AdminStatusBadge
              status={product.is_active ? 'active' : 'inactive'}
              label={product.is_active ? tCommon('active') : tCommon('inactive')}
            />
          </div>

          <p className="mt-1 truncate text-xs text-text-tertiary">
            {getCategoryName(product.category, locale) || t('productNoCategory')}
          </p>

          <div className="mt-2 flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
            <p className="text-base font-semibold text-text-primary">
              {formatProductPrice(product.price, locale)}
            </p>
            <p className="text-xs text-text-secondary">
              {t('productsTableStock')}:{' '}
              <span
                className={
                  Number(product.stock) > 0 ? '' : 'font-medium text-error'
                }
              >
                {product.stock}
              </span>
            </p>
          </div>
        </div>
      </div>
    );
  };

  const showSkeleton =
    status === 'loading' || (status !== 'ready' && isRefreshing);

  return (
    <div className="mx-auto max-w-6xl">
      <AdminPageHeader
        title={t('products')}
        description={t('productsIntro')}
        actions={
          canCreate ? (
            <AdminLinkButton href={`/${locale}/admin/products/new`}>
              {t('productCreate')}
            </AdminLinkButton>
          ) : null
        }
      />

      <section
        aria-label={t('productsFiltersLabel')}
        className="rounded-xl border border-border bg-surface p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <span
              className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
              aria-hidden="true"
            >
              <Icon name="filter" size="sm" />
            </span>
            <h2 className="text-sm font-semibold text-text-primary">
              {t('filters')}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                {t('productsClearFilters')}
              </Button>
            )}

            <div
              role="group"
              aria-label={t('productsViewMode')}
              className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-surface-sunken p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                aria-label={t('productsViewCards')}
                aria-pressed={effectiveView === 'cards'}
                title={t('productsViewCards')}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  effectiveView === 'cards'
                    ? 'bg-surface-elevated text-text-primary shadow-sm'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Icon name="grid" size="sm" />
                <span className="hidden sm:inline">{t('productsViewCards')}</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label={t('productsViewTable')}
                aria-pressed={effectiveView === 'table'}
                title={t('productsViewTable')}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  effectiveView === 'table'
                    ? 'bg-surface-elevated text-text-primary shadow-sm'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Icon name="list" size="sm" />
                <span className="hidden sm:inline">{t('productsViewTable')}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
          <SearchInput
            id="admin-product-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onClear={() => setSearch('')}
            placeholder={t('productsSearchPlaceholder')}
            label={t('productsSearchLabel')}
            showLabel
            clearLabel={tCommon('clear')}
            className="w-full sm:col-span-2 lg:col-span-1"
          />

          <Select
            id="admin-product-status"
            label={t('productsStatusFilter')}
            value={statusFilter}
            options={[
              { value: '', label: t('productsAllStatuses') },
              { value: '1', label: tCommon('active') },
              { value: '0', label: tCommon('inactive') },
            ]}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
          />

          <Select
            id="admin-product-stock"
            label={t('productsStockFilter')}
            value={stockFilter}
            options={[
              { value: '', label: t('productsAllStock') },
              { value: '1', label: t('productsInStock') },
              { value: '0', label: t('productsOutOfStock') },
            ]}
            onChange={(event) => {
              setStockFilter(event.target.value);
              setPage(1);
            }}
          />

          <Select
            id="admin-product-sort"
            label={t('productsSortBy')}
            value={sortValue}
            options={[
              { value: 'created_at:desc', label: t('productsSortNewest') },
              { value: 'created_at:asc', label: t('productsSortOldest') },
              { value: 'price:asc', label: t('productsSortPriceAsc') },
              { value: 'price:desc', label: t('productsSortPriceDesc') },
            ]}
            onChange={(event) => {
              setSortValue(event.target.value);
              setPage(1);
            }}
          />
        </div>
      </section>

      <div className="mt-5">
        <AdminResultSummary
          status={status}
          isRefreshing={isRefreshing}
          pagination={pagination}
          labels={{
            loading: t('productsLoading'),
            error: t('productsLoadErrorTitle'),
            showing: t.raw('showingResults'),
            noResults: t('noResults'),
            refreshing: tCommon('loading'),
          }}
        />
      </div>

      <div className="mt-3" aria-busy={isRefreshing}>
        {showSkeleton && (
          <AdminTableSkeleton columns={7} view={effectiveView} />
        )}

        {status === 'error' && !isRefreshing && (
          <Alert
            variant="destructive"
            title={t('productsLoadErrorTitle')}
            description={getApiErrorMessage(
              error,
              tCommon,
              t('productsLoadErrorText')
            )}
          >
            <Button variant="outline" size="sm" onClick={refresh}>
              {tCommon('retry')}
            </Button>
          </Alert>
        )}

        {status === 'ready' && items.length === 0 && (
          <EmptyState
            icon="search"
            title={t('productsEmptyTitle')}
            description={
              hasActiveFilters
                ? t('productsEmptyFilteredText')
                : t('productsEmptyText')
            }
            action={
              hasActiveFilters ? (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  {t('productsClearFilters')}
                </Button>
              ) : undefined
            }
          />
        )}

        {status === 'ready' && items.length > 0 && (
          <div
            className={`transition-opacity ${
              isRefreshing ? 'opacity-60' : 'opacity-100'
            }`}
          >
            <AdminTable
              columns={columns}
              items={items}
              actions={
                canEdit || canDelete ? productActions : undefined
              }
              actionsLabel={t('actions')}
              view={effectiveView}
              renderCard={renderCard}
              getRowHref={
                canEdit
                  ? (product) =>
                      `/${locale}/admin/products/${product.id}/edit`
                  : undefined
              }
            />

            <AdminPaginationBar
              pagination={pagination}
              onPageChange={setPage}
              labels={{
                previous: tCommon('previous'),
                next: tCommon('next'),
                page: t('productsPage'),
                first: t('productsFirstPage'),
                last: t('productsLastPage'),
              }}
            />
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={t('confirmTitle')}
        description={t('confirmDeleteText')}
        confirmText={tCommon('delete')}
        cancelText={tCommon('cancel')}
        variant="destructive"
        isLoading={deleting}
      />
    </div>
  );
}

export default AdminProductsPage;
