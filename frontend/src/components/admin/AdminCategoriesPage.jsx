'use client';

import { useMemo, useState } from 'react';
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
import { AdminResultsToolbar } from '@/components/admin/shared/AdminResultsToolbar';
import { AdminBulkActions } from '@/components/admin/shared/AdminBulkActions';
import { FormDraftDiscardDialog } from '@/components/admin/shared/FormDraftDiscardDialog';
import { useAdminList } from '@/hooks/useAdminList';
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
import { getCategoryName, getTranslation } from '@/lib/product';
import { adminCategoryService } from '@/services/admin';
import { useAuthStore } from '@/stores/authStore';

const BULK_RESULT_MESSAGES = {
  activate: {
    success: 'categoriesBulkActivateSuccess',
    partial: 'categoriesBulkActivatePartial',
  },
  deactivate: {
    success: 'categoriesBulkDeactivateSuccess',
    partial: 'categoriesBulkDeactivatePartial',
  },
  delete: {
    success: 'categoriesBulkDeleteSuccess',
    partial: 'categoriesBulkDeletePartial',
  },
};

const emptyForm = {
  name_en: '',
  name_ar: '',
  parent_id: '',
  sort_order: '0',
  is_active: true,
};

function flattenHierarchy(categories) {
  const nodes = new Map();

  (categories || []).forEach((category) => {
    nodes.set(category.id, { ...category, children: [] });
  });

  const roots = [];

  nodes.forEach((node) => {
    const parent =
      node.parent_id != null ? nodes.get(node.parent_id) : undefined;

    if (parent) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  });

  const ordered = [];

  const walk = (list, depth) => {
    list.forEach((node) => {
      ordered.push({ ...node, depth });
      walk(node.children, depth + 1);
    });
  };

  walk(roots, 0);

  return ordered;
}

function getCategoryDisplayName(category, locale) {
  return (getCategoryName(category, locale) || '').trim();
}

/**
 * Fixed-width hierarchy slot shared by every category name. Parent rows keep
 * the slot empty so all names (and the slug below them) start at the same
 * horizontal position. The centered accent bar is direction-neutral, so it
 * works the same in LTR and RTL.
 */
function CategoryHierarchyIndicator({ depth }) {
  return (
    <span
      className="flex w-4 shrink-0 justify-center pt-1"
      aria-hidden="true"
    >
      {depth > 0 && (
        <span className="block h-3 w-1 rounded-full bg-primary" />
      )}
    </span>
  );
}

export function AdminCategoriesPage() {
  const locale = useLocale();
  const t = useTranslations('admin');
  const tCommon = useTranslations('common');
  const { toast } = useToast();
  const hasPermission = useAuthStore((state) => state.hasPermission);
  const currentUserId = useAuthStore((state) => state.user?.id ?? null);
  const canView = hasPermission('categories.view');
  const canCreate = hasPermission('categories.create');
  const canEdit = hasPermission('categories.update');
  const canDelete = hasPermission('categories.delete');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [parentFilter, setParentFilter] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [baseline, setBaseline] = useState(emptyForm);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [formError, setFormError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [actionCategoryId, setActionCategoryId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkActionKey, setBulkActionKey] = useState(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  const { view, setView } = useAdminViewMode();

  const { items, pagination, status, error, refresh, isRefreshing, setItems } =
    useAdminList({
      fetchPage: adminCategoryService.list,
      query: {},
      enabled: canView,
    });

  const { discardDraft } = useFormDraft({
    resource: 'categories',
    recordId: editing?.id ?? null,
    userId: currentUserId,
    value: form,
    baseline,
    enabled: dialogOpen && !saving,
  });

  const flatCategories = useMemo(() => flattenHierarchy(items), [items]);

  const hasActiveFilters = Boolean(
    search.trim() || statusFilter || typeFilter || parentFilter
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const selectedParentId = parentFilter ? Number(parentFilter) : null;

    return flatCategories.filter((category) => {
      if (statusFilter === 'active' && !category.is_active) return false;
      if (statusFilter === 'inactive' && category.is_active) return false;

      if (selectedParentId !== null) {
        if (category.parent_id !== selectedParentId) return false;
      } else if (typeFilter === 'parent') {
        if (category.parent_id != null) return false;
      } else if (typeFilter === 'child') {
        if (category.parent_id == null) return false;
      }

      if (!term) return true;

      const names = (category.translations || []).map((translation) =>
        (translation.name || '').trim().toLowerCase()
      );

      return (
        names.some((name) => name.includes(term)) ||
        (category.slug || '').toLowerCase().includes(term)
      );
    });
  }, [flatCategories, search, statusFilter, typeFilter, parentFilter]);

  const selection = useBulkSelection({
    items: filtered,
    resetKey: `${search.trim()}|${statusFilter}|${typeFilter}|${parentFilter}`,
  });

  const selectedRecords = filtered.filter((category) =>
    selection.selectedIdSet.has(category.id)
  );
  const selectionStatus = partitionSelectionByStatus(
    selectedRecords,
    (category) => category.is_active
  );

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setTypeFilter('');
    setParentFilter('');
  };

  const statusFilterOptions = [
    { value: '', label: t('categoryAllStatuses') },
    { value: 'active', label: tCommon('active') },
    { value: 'inactive', label: tCommon('inactive') },
  ];

  const typeFilterOptions = [
    { value: '', label: t('categoryAllTypes') },
    { value: 'parent', label: t('categoryTypeParent') },
    { value: 'child', label: t('categoryTypeChild') },
  ];

  const parentFilterOptions = useMemo(
    () => [
      { value: '', label: t('categoryAllParents') },
      ...flatCategories
        .filter((category) => category.parent_id == null)
        .map((category) => ({
          value: String(category.id),
          label: getCategoryDisplayName(category, locale),
        })),
    ],
    [flatCategories, locale, t]
  );

  const handleTypeFilterChange = (event) => {
    const value = event.target.value;

    setTypeFilter(value);

    if (value === 'parent') {
      setParentFilter('');
    }
  };

  const handleParentFilterChange = (event) => {
    const value = event.target.value;

    setParentFilter(value);

    if (value) {
      setTypeFilter('child');
    } else {
      setTypeFilter('');
    }
  };

  const parentOptions = useMemo(
    () => [
      { value: '', label: t('categoryParentNone') },
      ...flatCategories
        .filter((category) => category.id !== editing?.id)
        .map((category) => ({
          value: String(category.id),
          label: `${'— '.repeat(category.depth)}${getCategoryDisplayName(
            category,
            locale
          )}`,
        })),
    ],
    [flatCategories, editing, locale, t]
  );

  const openCreate = () => {
    const restored = readFormDraft('categories', null, [], currentUserId);

    setEditing(null);
    setBaseline(emptyForm);
    setForm(restored ? { ...emptyForm, ...restored } : emptyForm);
    setFieldErrors({});
    setFormError(null);
    setDiscardOpen(false);
    setDialogOpen(true);
  };

  const openEdit = (category) => {
    const en = getTranslation(category.translations, 'en');
    const ar = getTranslation(category.translations, 'ar');
    const serverForm = {
      name_en: en?.name || '',
      name_ar: ar?.name || '',
      parent_id: category.parent_id ? String(category.parent_id) : '',
      sort_order: String(category.sort_order ?? 0),
      is_active: Boolean(category.is_active),
    };
    const restored = readFormDraft(
      'categories',
      category.id,
      [],
      currentUserId
    );

    setEditing(category);
    setBaseline(serverForm);
    setForm(restored ? { ...serverForm, ...restored } : serverForm);
    setFieldErrors({});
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
    setFieldErrors((current) => ({ ...current, [key]: undefined }));
  };

  const handleSave = async () => {
    if (!form.name_en.trim()) {
      setFieldErrors({ name_en: t('productRequiredField') });
      return;
    }

    const translations = [
      { locale: 'en', name: form.name_en.trim() },
    ];

    if (form.name_ar.trim()) {
      translations.push({ locale: 'ar', name: form.name_ar.trim() });
    }

    const payload = {
      parent_id: form.parent_id ? Number(form.parent_id) : null,
      sort_order: Number(form.sort_order) || 0,
      is_active: form.is_active,
      translations,
    };

    setSaving(true);
    setFormError(null);

    try {
      if (editing) {
        await adminCategoryService.update(editing.id, payload);
        toast({ variant: 'success', description: t('categoryUpdated') });
      } else {
        await adminCategoryService.create(payload);
        toast({ variant: 'success', description: t('categoryCreated') });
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
      await adminCategoryService.delete(deleteTarget.id);
      toast({ variant: 'success', description: t('categoryDeleted') });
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

  const handleToggleActive = async (category) => {
    if (actionCategoryId) return;

    const nextActive = !category.is_active;
    setActionCategoryId(category.id);

    try {
      const updated = await adminCategoryService.update(category.id, {
        is_active: nextActive,
      });

      setItems((current) =>
        current.map((item) =>
          item.id === category.id
            ? { ...item, ...(updated || {}), is_active: nextActive }
            : item
        )
      );

      toast({
        variant: 'success',
        description: nextActive
          ? t('categoryActivated')
          : t('categoryDeactivated'),
      });
    } catch (requestError) {
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(
          requestError,
          tCommon,
          t('categoryStatusUpdateError')
        ),
      });
    } finally {
      setActionCategoryId(null);
    }
  };

  const runBulkAction = async (action) => {
    if (bulkBusy) return;

    const ids =
      action === 'activate'
        ? selectionStatus.inactive.map((category) => category.id)
        : action === 'deactivate'
          ? selectionStatus.active.map((category) => category.id)
          : selection.selectedIds;

    if (ids.length === 0) return;

    setBulkBusy(true);
    setBulkActionKey(action);

    try {
      const result = await adminCategoryService.bulkActions(ids, action);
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
            compactLabel: t('categoryActivate'),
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
            compactLabel: t('categoryDeactivate'),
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
      label: t('categoryNameEn'),
      render: (category) => (
        <div className="flex items-start gap-2">
          <CategoryHierarchyIndicator depth={category.depth} />
          <div className="min-w-0">
            <span className="block font-medium text-text-primary">
              {getCategoryDisplayName(category, locale) || '—'}
            </span>
            <span className="mt-0.5 block text-xs text-text-tertiary">
              {category.slug}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'parent',
      label: t('categoryParent'),
      render: (category) =>
        category.parent
          ? getCategoryDisplayName(category.parent, locale)
          : t('categoryParentNone'),
    },
    {
      key: 'children',
      label: t('categoryChildrenCount'),
      render: (category) => category.children?.length || 0,
    },
    {
      key: 'sort',
      label: t('categorySortOrder'),
      render: (category) => category.sort_order,
    },
    {
      key: 'status',
      label: t('sessionStatus'),
      render: (category) => (
        <AdminStatusBadge
          status={category.is_active ? 'active' : 'inactive'}
          label={category.is_active ? tCommon('active') : tCommon('inactive')}
        />
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl pb-24">
      <AdminPageHeader
        title={t('categories')}
        description={t('categoriesIntro')}
        actions={
          canCreate ? (
            <Button onClick={openCreate}>{t('categoryCreate')}</Button>
          ) : null
        }
      />

      <AdminFiltersSection
        ariaLabel={t('categoriesFiltersLabel')}
        showClear={hasActiveFilters}
        onClear={clearFilters}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <SearchInput
            id="admin-category-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onClear={() => setSearch('')}
            placeholder={t('categoriesSearchPlaceholder')}
            label={t('searchLabel')}
            showLabel
            clearLabel={tCommon('clear')}
            className="w-full"
          />
          <Select
            label={t('categoryStatusFilter')}
            value={statusFilter}
            options={statusFilterOptions}
            onChange={(event) => setStatusFilter(event.target.value)}
          />
          <Select
            label={t('categoryTypeFilter')}
            value={typeFilter}
            options={typeFilterOptions}
            onChange={handleTypeFilterChange}
            disabled={Boolean(parentFilter)}
          />
          <Select
            label={t('categoryFilterParent')}
            value={parentFilter}
            options={parentFilterOptions}
            onChange={handleParentFilterChange}
            disabled={typeFilter === 'parent'}
          />
        </div>
      </AdminFiltersSection>

      <div className="mt-5">
        <AdminResultsToolbar
          status={status}
          isRefreshing={isRefreshing}
          pagination={{
            ...pagination,
            total: filtered.length,
            from: filtered.length ? 1 : null,
            to: filtered.length || null,
          }}
          resourceKey="categories"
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
        {status === 'loading' && <AdminTableSkeleton columns={5} view={view} />}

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

        {status === 'ready' && filtered.length === 0 && (
          <EmptyState
            icon="list"
            title={hasActiveFilters ? t('noResults') : t('emptyTitle')}
            description={
              hasActiveFilters
                ? t('emptyFilteredText')
                : t('categoriesEmptyText')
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

        {status === 'ready' && filtered.length > 0 && (
          <AdminTable
            columns={columns}
            items={filtered}
            actions={(category) => {
              const name = getCategoryDisplayName(category, locale);

              return (
                <div className="flex items-center justify-end gap-1">
                  {canEdit && (
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleToggleActive(category);
                      }}
                      loading={actionCategoryId === category.id}
                      disabled={
                        Boolean(actionCategoryId) &&
                        actionCategoryId !== category.id
                      }
                    >
                      {category.is_active
                        ? t('categoryDeactivate')
                        : t('categoryActivate')}
                    </Button>
                  )}
                  {canEdit && (
                    <IconButton
                      name="edit"
                      label={`${tCommon('edit')}: ${name}`}
                      title={tCommon('edit')}
                      size="sm"
                      onClick={() => openEdit(category)}
                    />
                  )}
                  {canDelete && (
                    <IconButton
                      name="delete"
                      label={`${tCommon('delete')}: ${name}`}
                      title={tCommon('delete')}
                      variant="danger"
                      size="sm"
                      onClick={() => setDeleteTarget(category)}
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
            getSelectionLabel={(category) =>
              getCategoryDisplayName(category, locale)
            }
            renderCard={(category) => (
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2">
                  <CategoryHierarchyIndicator depth={category.depth} />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-text-primary">
                      {getCategoryDisplayName(category, locale)}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-text-tertiary">
                      {category.slug}
                    </p>
                  </div>
                </div>
                <AdminStatusBadge
                  status={category.is_active ? 'active' : 'inactive'}
                  label={
                    category.is_active ? tCommon('active') : tCommon('inactive')
                  }
                />
              </div>
            )}
          />
        )}
      </div>

      <Dialog
        isOpen={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? t('categoryEdit') : t('categoryCreate')}
        size="lg"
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
        <div className="space-y-4">
          {formError && (
            <Alert
              variant="destructive"
              title={t('loadErrorTitle')}
              description={getApiErrorMessage(formError, tCommon)}
            />
          )}

          <Input
            label={t('categoryNameEn')}
            value={form.name_en}
            onChange={(event) => updateField('name_en', event.target.value)}
            error={fieldErrors.name_en}
            hint={t('categoryFormHint')}
            required
          />
          <Input
            label={t('categoryNameAr')}
            value={form.name_ar}
            onChange={(event) => updateField('name_ar', event.target.value)}
            dir="rtl"
          />
          <Select
            label={t('categoryParent')}
            value={form.parent_id}
            options={parentOptions}
            hint={t('categoryParentHint')}
            onChange={(event) => updateField('parent_id', event.target.value)}
          />
          <Input
            label={t('categorySortOrder')}
            type="number"
            min="0"
            value={form.sort_order}
            onChange={(event) =>
              updateField('sort_order', event.target.value)
            }
          />
          <Switch
            checked={form.is_active}
            onChange={(event) =>
              updateField('is_active', event.target.checked)
            }
            label={t('categoryActive')}
          />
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

export default AdminCategoriesPage;
