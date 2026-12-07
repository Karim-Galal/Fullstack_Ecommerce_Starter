'use client';

import { useState } from 'react';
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
import { AdminFiltersSection } from '@/components/admin/shared/AdminFiltersSection';
import { AdminIconLink } from '@/components/admin/shared/AdminIconLink';
import { AdminLinkButton } from '@/components/admin/shared/AdminLinkButton';
import {
  AdminStatusBadge,
  AdminTable,
  AdminTableSkeleton,
} from '@/components/admin/shared/AdminTable';
import { AdminPaginationBar } from '@/components/admin/shared/AdminPagination';
import { AdminResultsToolbar } from '@/components/admin/shared/AdminResultsToolbar';
import { AdminBulkActions } from '@/components/admin/shared/AdminBulkActions';
import { useAdminList, useDebouncedValue } from '@/hooks/useAdminList';
import { useAdminViewMode } from '@/hooks/useAdminViewMode';
import { useBulkSelection } from '@/hooks/useBulkSelection';
import { getApiErrorMessage } from '@/lib/api-error';
import {
  normalizeBulkActionResult,
  partitionSelectionByStatus,
} from '@/lib/bulk-actions';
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

const BULK_RESULT_MESSAGES = {
  activate: {
    success: 'productsBulkActivateSuccess',
    partial: 'productsBulkActivatePartial',
  },
  deactivate: {
    success: 'productsBulkDeactivateSuccess',
    partial: 'productsBulkDeactivatePartial',
  },
  delete: {
    success: 'productsBulkDeleteSuccess',
    partial: 'productsBulkDeletePartial',
  },
};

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
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [actionProductId, setActionProductId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkActionKey, setBulkActionKey] = useState(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  const { view, setView } = useAdminViewMode();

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
    page,
    setPage,
    refresh,
    isRefreshing,
    setItems,
  } = useAdminList({
    fetchPage: adminProductService.list,
    query,
    enabled: canView,
    perPage: PAGE_SIZE,
  });

  const selection = useBulkSelection({
    items,
    resetKey: `${normalizedSearch}|${statusFilter}|${stockFilter}|${sortValue}|${page}`,
  });

  const selectedRecords = items.filter((item) =>
    selection.selectedIdSet.has(item.id)
  );
  const selectionStatus = partitionSelectionByStatus(
    selectedRecords,
    (product) => product.is_active
  );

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

  const handleToggleActive = async (product) => {
    if (actionProductId) return;

    const nextActive = !product.is_active;
    setActionProductId(product.id);

    try {
      const updatedProduct = await adminProductService.update(product.id, {
        is_active: nextActive,
      });

      setItems((current) =>
        current.map((item) =>
          item.id === product.id
            ? { ...item, ...updatedProduct, is_active: nextActive }
            : item
        )
      );

      if (statusFilter) {
        refresh();
      }

      toast({
        variant: 'success',
        description: nextActive
          ? t('productActivated')
          : t('productDeactivated'),
      });
    } catch (requestError) {
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(
          requestError,
          tCommon,
          t('productStatusUpdateError')
        ),
      });
    } finally {
      setActionProductId(null);
    }
  };

  const runBulkAction = async (action) => {
    if (bulkBusy) return;

    const ids =
      action === 'activate'
        ? selectionStatus.inactive.map((product) => product.id)
        : action === 'deactivate'
          ? selectionStatus.active.map((product) => product.id)
          : selection.selectedIds;

    if (ids.length === 0) return;

    setBulkBusy(true);
    setBulkActionKey(action);

    try {
      const result = await adminProductService.bulkActions(ids, action);
      const outcome = normalizeBulkActionResult(result, ids.length);
      const messages = BULK_RESULT_MESSAGES[action];

      toast({
        variant: outcome.status === 'success' ? 'success' : 'destructive',
        description:
          outcome.status === 'success'
            ? t(messages.success, { count: outcome.successful })
            : t(messages.partial, {
                successful: outcome.successful,
                failed: outcome.failed,
              }),
      });

      if (outcome.successful > 0) {
        selection.clearSelection();
      }

      refresh();
    } catch (bulkError) {
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(
          bulkError,
          tCommon,
          t('bulkActionError')
        ),
      });
    } finally {
      setBulkBusy(false);
      setBulkActionKey(null);
      setBulkDeleteOpen(false);
    }
  };

  const requestBulkDelete = () => {
    if (bulkBusy || selection.selectedCount === 0) return;

    setBulkDeleteOpen(true);
  };

  const bulkActions = [
    ...(canEdit && selectionStatus.canActivate
      ? [
          {
            key: 'activate',
            label: t('bulkActivate'),
            compactLabel: t('productActivate'),
            icon: 'success',
            onClick: () => runBulkAction('activate'),
            loading: bulkBusy && bulkActionKey === 'activate',
          },
        ]
      : []),
    ...(canEdit && selectionStatus.canDeactivate
      ? [
          {
            key: 'deactivate',
            label: t('bulkDeactivate'),
            compactLabel: t('productDeactivate'),
            icon: 'viewOff',
            onClick: () => runBulkAction('deactivate'),
            loading: bulkBusy && bulkActionKey === 'deactivate',
          },
        ]
      : []),
    ...(canDelete
      ? [
          {
            key: 'delete',
            label: t('bulkDelete'),
            compactLabel: tCommon('delete'),
            icon: 'delete',
            variant: 'destructive',
            onClick: requestBulkDelete,
            loading: bulkBusy && bulkActionKey === 'delete',
          },
        ]
      : []),
  ];

  const columns = [
    {
      key: 'product',
      label: t('productsTableProduct'),
      cellClassName: 'max-w-[24rem]',
      render: (product) => {
        const image = getProductImage(product, 'thumb');

        return (
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-surface-sunken text-text-tertiary">
              {image ? (
                <img
                  src={image}
                  alt=""
                  loading="lazy"
                  className="size-full object-cover"
                />
              ) : (
                <Icon name="image" size="sm" />
              )}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-medium text-text-primary">
                {getProductName(product, locale) || t('productsUntitled')}
              </span>
              <span className="mt-0.5 block truncate text-xs text-text-tertiary">
                {product.slug}
              </span>
            </span>
          </div>
        );
      },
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
          <Button
            variant="outline"
            size="xs"
            onClick={(event) => {
              event.stopPropagation();
              handleToggleActive(product);
            }}
            loading={actionProductId === product.id}
            disabled={Boolean(actionProductId) && actionProductId !== product.id}
          >
            {product.is_active ? t('productDeactivate') : t('productActivate')}
          </Button>
        )}
        {canEdit && (
          <AdminIconLink
            href={`/${locale}/admin/products/${product.id}/edit`}
            name="edit"
            label={`${t('productEdit')}: ${productName}`}
            title={t('productEdit')}
          />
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
    <div className="mx-auto max-w-6xl pb-24">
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

      <AdminFiltersSection
        ariaLabel={t('productsFiltersLabel')}
        showClear={hasActiveFilters}
        onClear={clearFilters}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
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
      </AdminFiltersSection>

      <div className="mt-5">
        <AdminResultsToolbar
          status={status}
          isRefreshing={isRefreshing}
          pagination={pagination}
          resourceKey="products"
          view={view}
          onViewChange={setView}
          showViewToggle
        />
      </div>

      <AdminBulkActions
        selectedCount={selection.selectedCount}
        onClear={selection.clearSelection}
        actions={bulkActions}
        busy={bulkBusy}
      />

      <div className="mt-3" aria-busy={isRefreshing}>
        {showSkeleton && <AdminTableSkeleton columns={7} view={view} />}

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
                  {t('clearFilters')}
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
              view={view}
              renderCard={renderCard}
              selectable
              selectedIds={selection.selectedIdSet}
              onToggleSelect={selection.toggle}
              onToggleSelectAll={selection.toggleAll}
              isAllSelected={selection.isAllSelected}
              isIndeterminate={selection.isIndeterminate}
              selectAllLabel={t('bulkSelectAll')}
              selectRowLabel={t('bulkSelectRow')}
              rowSelectionActive={selection.selectedCount > 0}
              getSelectionLabel={(product) =>
                getProductName(product, locale) || t('productsUntitled')
              }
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

      <ConfirmDialog
        isOpen={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={() => runBulkAction('delete')}
        title={t('bulkDeleteConfirmTitle', {
          count: selection.selectedCount,
        })}
        description={t('bulkDeleteConfirmText')}
        confirmText={tCommon('delete')}
        cancelText={tCommon('cancel')}
        variant="destructive"
        isLoading={bulkBusy}
      />
    </div>
  );
}

export default AdminProductsPage;
