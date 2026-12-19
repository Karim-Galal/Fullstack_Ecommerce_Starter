'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/overlays/Dialog';
import { ConfirmDialog } from '@/components/ui/overlays/ConfirmDialog';
import { Input, Select } from '@/components/ui/Input';
import { IconButton } from '@/components/ui/actions/IconButton';
import { Switch } from '@/components/ui/forms/Switch';
import { SearchInput } from '@/components/ui/forms/SearchInput';
import { EmptyState } from '@/components/ui/data-display/EmptyState';
import { useToast } from '@/components/ui/feedback/ToastProvider';
import {
  AdminPageHeader,
  AdminPermissionDenied,
} from '@/components/admin/shared/AdminPageHeader';
import { AdminFiltersSection } from '@/components/admin/shared/AdminFiltersSection';
import {
  AdminStatusBadge,
  AdminTable,
  AdminTableSkeleton,
} from '@/components/admin/shared/AdminTable';
import { AdminPaginationBar } from '@/components/admin/shared/AdminPagination';
import { AdminResultsToolbar } from '@/components/admin/shared/AdminResultsToolbar';
import { AdminBulkActions } from '@/components/admin/shared/AdminBulkActions';
import { FormDraftDiscardDialog } from '@/components/admin/shared/FormDraftDiscardDialog';
import { useAdminList, useDebouncedValue } from '@/hooks/useAdminList';
import { useAdminViewMode } from '@/hooks/useAdminViewMode';
import { useBulkSelection } from '@/hooks/useBulkSelection';
import {
  isFormDraftDirty,
  readFormDraft,
  useFormDraft,
} from '@/hooks/useFormDraft';
import { getApiErrorMessage } from '@/lib/api-error';
import {
  normalizeBulkActionResult,
  partitionSelectionByStatus,
} from '@/lib/bulk-actions';
import { getCollectionName, getProductName, getTranslation } from '@/lib/product';
import {
  adminCollectionService,
  adminProductService,
} from '@/services/admin';
import { useAuthStore } from '@/stores/authStore';

const PAGE_SIZE = 15;

const BULK_RESULT_MESSAGES = {
  activate: {
    success: 'collectionsBulkActivateSuccess',
    partial: 'collectionsBulkActivatePartial',
  },
  deactivate: {
    success: 'collectionsBulkDeactivateSuccess',
    partial: 'collectionsBulkDeactivatePartial',
  },
  delete: {
    success: 'collectionsBulkDeleteSuccess',
    partial: 'collectionsBulkDeletePartial',
  },
};

const emptyForm = {
  name_en: '',
  name_ar: '',
  description_en: '',
  description_ar: '',
  slug: '',
  sort_order: '0',
  is_active: true,
  product_ids: [],
};

export function AdminCollectionsPage() {
  const locale = useLocale();
  const t = useTranslations('admin');
  const tCommon = useTranslations('common');
  const { toast } = useToast();
  const hasPermission = useAuthStore((state) => state.hasPermission);
  const currentUserId = useAuthStore((state) => state.user?.id ?? null);
  const canView = hasPermission('collections.view');
  const canCreate = hasPermission('collections.create');
  const canEdit = hasPermission('collections.update');
  const canDelete = hasPermission('collections.delete');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [statusFilter, setStatusFilter] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [baseline, setBaseline] = useState(emptyForm);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [actionCollectionId, setActionCollectionId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkActionKey, setBulkActionKey] = useState(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [products, setProducts] = useState([]);
  const [productSearch, setProductSearch] = useState('');

  const { view, setView } = useAdminViewMode();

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
    fetchPage: adminCollectionService.list,
    query: {
      search: debouncedSearch || undefined,
      is_active: statusFilter || undefined,
    },
    enabled: canView,
    perPage: PAGE_SIZE,
  });

  const selection = useBulkSelection({
    items,
    resetKey: `${debouncedSearch}|${statusFilter}|${page}`,
  });

  const selectedRecords = items.filter((item) =>
    selection.selectedIdSet.has(item.id)
  );
  const selectionStatus = partitionSelectionByStatus(
    selectedRecords,
    (collection) => collection.is_active
  );

  const { discardDraft } = useFormDraft({
    resource: 'collections',
    recordId: editing?.id ?? null,
    userId: currentUserId,
    value: form,
    baseline,
    enabled: dialogOpen && !saving,
  });

  useEffect(() => {
    if (!dialogOpen || products.length > 0) return;

    adminProductService
      .list({ per_page: 100, is_active: 1 })
      .then((response) => setProducts(response?.data || []))
      .catch(() => setProducts([]));
  }, [dialogOpen, products.length]);

  const visibleProducts = useMemo(() => {
    const term = productSearch.trim().toLowerCase();

    if (!term) return products;

    return products.filter((product) =>
      `${getProductName(product, locale)} ${product.sku || ''}`
        .toLowerCase()
        .includes(term)
    );
  }, [products, productSearch, locale]);

  const hasActiveFilters = Boolean(debouncedSearch) || Boolean(statusFilter);

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setPage(1);
  };

  const openCreate = () => {
    const restored = readFormDraft('collections', null, [], currentUserId);

    setEditing(null);
    setBaseline(emptyForm);
    setForm(restored ? { ...emptyForm, ...restored } : emptyForm);
    setProductSearch('');
    setFormError(null);
    setDiscardOpen(false);
    setDialogOpen(true);
  };

  const openEdit = (collection) => {
    const en = getTranslation(collection.translations, 'en');
    const ar = getTranslation(collection.translations, 'ar');
    const serverForm = {
      name_en: en?.name || '',
      name_ar: ar?.name || '',
      description_en: en?.description || '',
      description_ar: ar?.description || '',
      slug: collection.slug || '',
      sort_order: String(collection.sort_order ?? 0),
      is_active: Boolean(collection.is_active),
      product_ids: (collection.products || []).map((product) => product.id),
    };
    const restored = readFormDraft(
      'collections',
      collection.id,
      [],
      currentUserId
    );

    setEditing(collection);
    setBaseline(serverForm);
    setForm(restored ? { ...serverForm, ...restored } : serverForm);
    setProductSearch('');
    setFormError(null);
    setDiscardOpen(false);
    setDialogOpen(true);
  };

  const requestCancel = () => {
    if (isFormDraftDirty(form, baseline)) {
      setDiscardOpen(true);
      return;
    }

    setDialogOpen(false);
  };

  const confirmDiscard = () => {
    discardDraft();
    setForm(baseline);
    setDiscardOpen(false);
    setDialogOpen(false);
  };

  const updateField = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const toggleProduct = (productId) => {
    setForm((current) => ({
      ...current,
      product_ids: current.product_ids.includes(productId)
        ? current.product_ids.filter((id) => id !== productId)
        : [...current.product_ids, productId],
    }));
  };

  const handleSave = async () => {
    if (!form.name_en.trim()) {
      toast({
        variant: 'destructive',
        description: t('productRequiredField'),
      });
      return;
    }

    const translations = [
      {
        locale: 'en',
        name: form.name_en.trim(),
        description: form.description_en.trim() || null,
      },
    ];

    if (form.name_ar.trim()) {
      translations.push({
        locale: 'ar',
        name: form.name_ar.trim(),
        description: form.description_ar.trim() || null,
      });
    }

    const payload = {
      sort_order: Number(form.sort_order) || 0,
      is_active: form.is_active,
      translations,
      product_ids: form.product_ids,
      ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
    };

    setSaving(true);
    setFormError(null);

    try {
      if (editing) {
        await adminCollectionService.update(editing.id, payload);
        toast({ variant: 'success', description: t('collectionUpdated') });
      } else {
        await adminCollectionService.create(payload);
        toast({ variant: 'success', description: t('collectionCreated') });
      }

      discardDraft();
      setDialogOpen(false);
      refresh();
    } catch (requestError) {
      setFormError(requestError);
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(requestError, tCommon),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;

    setDeleting(true);

    try {
      await adminCollectionService.delete(deleteTarget.id);
      toast({ variant: 'success', description: t('collectionDeleted') });
      setDeleteTarget(null);
      refresh();
    } catch (requestError) {
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(requestError, tCommon),
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleActive = async (collection) => {
    if (actionCollectionId) return;

    const nextActive = !collection.is_active;
    setActionCollectionId(collection.id);

    try {
      const updated = await adminCollectionService.update(collection.id, {
        is_active: nextActive,
      });

      setItems((current) =>
        current.map((item) =>
          item.id === collection.id
            ? { ...item, ...(updated || {}), is_active: nextActive }
            : item
        )
      );

      if (statusFilter) {
        refresh();
      }

      toast({
        variant: 'success',
        description: nextActive
          ? t('collectionActivated')
          : t('collectionDeactivated'),
      });
    } catch (requestError) {
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(
          requestError,
          tCommon,
          t('collectionStatusUpdateError')
        ),
      });
    } finally {
      setActionCollectionId(null);
    }
  };

  const runBulkAction = async (action) => {
    if (bulkBusy) return;

    const ids =
      action === 'activate'
        ? selectionStatus.inactive.map((collection) => collection.id)
        : action === 'deactivate'
          ? selectionStatus.active.map((collection) => collection.id)
          : selection.selectedIds;

    if (ids.length === 0) return;

    setBulkBusy(true);
    setBulkActionKey(action);

    try {
      const result = await adminCollectionService.bulkActions(ids, action);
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
            compactLabel: t('collectionActivate'),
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
            compactLabel: t('collectionDeactivate'),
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

  if (!canView) {
    return (
      <AdminPermissionDenied
        title={t('noAccessTitle')}
        description={t('noAccessText')}
      />
    );
  }

  const columns = [
    {
      key: 'name',
      label: t('collectionNameEn'),
      render: (collection) => (
        <div>
          <span className="block font-medium text-text-primary">
            {getCollectionName(collection, locale) || '—'}
          </span>
          <span className="mt-0.5 block text-xs text-text-tertiary">
            {collection.slug}
          </span>
        </div>
      ),
    },
    {
      key: 'products',
      label: t('collectionProducts'),
      render: (collection) => collection.products?.length || 0,
    },
    {
      key: 'sort',
      label: t('collectionSortOrder'),
      render: (collection) => collection.sort_order,
    },
    {
      key: 'status',
      label: t('sessionStatus'),
      render: (collection) => (
        <AdminStatusBadge
          status={collection.is_active ? 'active' : 'inactive'}
          label={collection.is_active ? tCommon('active') : tCommon('inactive')}
        />
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl pb-24">
      <AdminPageHeader
        title={t('collections')}
        description={t('collectionsIntro')}
        actions={
          canCreate ? (
            <Button onClick={openCreate}>{t('collectionCreate')}</Button>
          ) : null
        }
      />

      <AdminFiltersSection
        showClear={hasActiveFilters}
        onClear={clearFilters}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <SearchInput
            id="admin-collection-search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            onClear={() => {
              setSearch('');
              setPage(1);
            }}
            placeholder={t('collectionsSearchPlaceholder')}
            label={t('searchLabel')}
            showLabel
            clearLabel={tCommon('clear')}
            className="w-full"
          />
          <Select
            id="admin-collection-status"
            label={t('collectionStatusFilter')}
            value={statusFilter}
            options={[
              { value: '', label: t('collectionsAllStatuses') },
              { value: '1', label: tCommon('active') },
              { value: '0', label: tCommon('inactive') },
            ]}
            onChange={(event) => {
              setStatusFilter(event.target.value);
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
          resourceKey="collections"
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

      <div className="mt-3">
        {status === 'loading' && <AdminTableSkeleton columns={4} view={view} />}

        {status === 'error' && (
          <Alert
            variant="destructive"
            title={t('loadErrorTitle')}
            description={getApiErrorMessage(error, tCommon, t('loadErrorText'))}
          >
            <Button variant="outline" size="sm" onClick={refresh}>
              {tCommon('retry')}
            </Button>
          </Alert>
        )}

        {status === 'ready' && items.length === 0 && (
          <EmptyState
            icon="layers"
            title={hasActiveFilters ? t('noResults') : t('emptyTitle')}
            description={
              hasActiveFilters
                ? t('emptyFilteredText')
                : t('collectionsEmptyText')
            }
            action={
              hasActiveFilters ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={clearFilters}
                >
                  {t('clearFilters')}
                </Button>
              ) : undefined
            }
          />
        )}

        {status === 'ready' && items.length > 0 && (
          <>
            <AdminTable
              columns={columns}
              items={items}
              actions={(collection) => {
                const name = getCollectionName(collection, locale);

                return (
                  <div className="flex items-center justify-end gap-1">
                    {canEdit && (
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleToggleActive(collection);
                        }}
                        loading={actionCollectionId === collection.id}
                        disabled={
                          Boolean(actionCollectionId) &&
                          actionCollectionId !== collection.id
                        }
                      >
                        {collection.is_active
                          ? t('collectionDeactivate')
                          : t('collectionActivate')}
                      </Button>
                    )}
                    {canEdit && (
                      <IconButton
                        name="edit"
                        label={`${tCommon('edit')}: ${name}`}
                        title={tCommon('edit')}
                        size="sm"
                        onClick={() => openEdit(collection)}
                      />
                    )}
                    {canDelete && (
                      <IconButton
                        name="delete"
                        label={`${tCommon('delete')}: ${name}`}
                        title={tCommon('delete')}
                        variant="danger"
                        size="sm"
                        onClick={() => setDeleteTarget(collection)}
                      />
                    )}
                  </div>
                );
              }}
              actionsLabel={t('actions')}
              view={view}
              selectable
              selectedIds={selection.selectedIdSet}
              onToggleSelect={selection.toggle}
              onToggleSelectAll={selection.toggleAll}
              isAllSelected={selection.isAllSelected}
              isIndeterminate={selection.isIndeterminate}
              selectAllLabel={t('bulkSelectAll')}
              selectRowLabel={t('bulkSelectRow')}
              rowSelectionActive={selection.selectedCount > 0}
              getSelectionLabel={(collection) =>
                getCollectionName(collection, locale)
              }
              renderCard={(collection) => (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-text-primary">
                      {getCollectionName(collection, locale)}
                    </p>
                    <p className="mt-0.5 text-xs text-text-tertiary">
                      {t('collectionProducts')}: {collection.products?.length || 0}
                    </p>
                  </div>
                  <AdminStatusBadge
                    status={collection.is_active ? 'active' : 'inactive'}
                    label={
                      collection.is_active
                        ? tCommon('active')
                        : tCommon('inactive')
                    }
                  />
                </div>
              )}
            />

            <AdminPaginationBar
              pagination={pagination}
              onPageChange={setPage}
              labels={{
                previous: tCommon('previous'),
                next: tCommon('next'),
                page: t('page'),
                first: t('firstPage'),
                last: t('lastPage'),
              }}
            />
          </>
        )}
      </div>

      <Dialog
        isOpen={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? t('collectionEdit') : t('collectionCreate')}
        size="full"
        closeLabel={tCommon('close')}
        footer={
          <div className="flex justify-end gap-3">
            <Button
              variant="ghost"
              onClick={requestCancel}
              disabled={saving}
            >
              {tCommon('cancel')}
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {tCommon('save')}
            </Button>
          </div>
        }
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-4">
            {formError && (
              <Alert
                variant="destructive"
                title={t('loadErrorTitle')}
                description={getApiErrorMessage(formError, tCommon)}
              />
            )}

            <Input
              label={t('collectionNameEn')}
              value={form.name_en}
              onChange={(event) => updateField('name_en', event.target.value)}
              required
            />
            <Input
              label={t('collectionNameAr')}
              value={form.name_ar}
              onChange={(event) => updateField('name_ar', event.target.value)}
              dir="rtl"
            />
            <Input
              label={t('collectionDescriptionEn')}
              value={form.description_en}
              onChange={(event) =>
                updateField('description_en', event.target.value)
              }
            />
            <Input
              label={t('collectionDescriptionAr')}
              value={form.description_ar}
              onChange={(event) =>
                updateField('description_ar', event.target.value)
              }
              dir="rtl"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t('collectionSlug')}
                value={form.slug}
                onChange={(event) => updateField('slug', event.target.value)}
                dir="ltr"
              />
              <Input
                label={t('collectionSortOrder')}
                type="number"
                min="0"
                value={form.sort_order}
                onChange={(event) =>
                  updateField('sort_order', event.target.value)
                }
              />
            </div>
            <Switch
              checked={form.is_active}
              onChange={(event) =>
                updateField('is_active', event.target.checked)
              }
              label={t('collectionActive')}
            />
          </div>

          <div className="rounded-xl border border-border p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-medium text-text-primary">
                {t('collectionProductAssignment')}
              </h3>
              <span className="text-sm text-text-tertiary">
                {t('collectionSelectedProducts', {
                  count: form.product_ids.length,
                })}
              </span>
            </div>
            <p className="mt-1 text-sm text-text-secondary">
              {t('collectionProductHint')}
            </p>

            <div className="mt-3">
              <SearchInput
                id="admin-collection-product-search"
                value={productSearch}
                onChange={(event) => setProductSearch(event.target.value)}
                onClear={() => setProductSearch('')}
                placeholder={t('collectionSearchProducts')}
                label={t('collectionSearchProducts')}
                clearLabel={tCommon('clear')}
                className="w-full"
              />
            </div>

            <ul className="mt-3 max-h-80 space-y-1 overflow-y-auto">
              {visibleProducts.length === 0 && (
                <li className="p-3 text-sm text-text-tertiary">
                  {t('collectionNoProducts')}
                </li>
              )}
              {visibleProducts.map((product) => (
                <li key={product.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface-hover">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-border text-primary focus:ring-2 focus:ring-primary"
                      checked={form.product_ids.includes(product.id)}
                      onChange={() => toggleProduct(product.id)}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-text-primary">
                        {getProductName(product, locale)}
                      </span>
                      <span className="block truncate text-xs text-text-tertiary">
                        {product.sku}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Dialog>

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

      <FormDraftDiscardDialog
        isOpen={discardOpen}
        onClose={() => setDiscardOpen(false)}
        onConfirm={confirmDiscard}
      />
    </div>
  );
}

export default AdminCollectionsPage;
