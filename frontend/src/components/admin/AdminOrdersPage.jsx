'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { SearchInput } from '@/components/ui/forms/SearchInput';
import { EmptyState } from '@/components/ui/data-display/EmptyState';
import { ConfirmDialog } from '@/components/ui/overlays/ConfirmDialog';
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
import { AdminLinkButton } from '@/components/admin/shared/AdminLinkButton';
import { AdminPaginationBar } from '@/components/admin/shared/AdminPagination';
import { AdminResultsToolbar } from '@/components/admin/shared/AdminResultsToolbar';
import { useAdminList, useDebouncedValue } from '@/hooks/useAdminList';
import { useAdminViewMode } from '@/hooks/useAdminViewMode';
import { getApiErrorMessage } from '@/lib/api-error';
import { formatDate } from '@/lib/date';
import { formatProductPrice } from '@/lib/product';
import { adminOrderService } from '@/services/admin';
import { useAuthStore } from '@/stores/authStore';

const PAGE_SIZE = 20;
const STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];

const STATUS_ACTIONS = {
  confirmed: 'orderActionConfirm',
  shipped: 'orderActionShip',
  delivered: 'orderActionDeliver',
  cancelled: 'orderActionCancel',
};

export function AdminOrdersPage() {
  const locale = useLocale();
  const t = useTranslations('admin');
  const tCommon = useTranslations('common');
  const { toast } = useToast();
  const hasPermission = useAuthStore((state) => state.hasPermission);
  const canView = hasPermission('orders.view');
  const canUpdate = hasPermission('orders.update');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [statusFilter, setStatusFilter] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [pendingAction, setPendingAction] = useState(null);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  const { view, setView } = useAdminViewMode();

  const {
    items,
    pagination,
    status,
    error,
    page,
    setPage,
    setItems,
    refresh,
    isRefreshing,
  } =
    useAdminList({
      fetchPage: adminOrderService.list,
      query: {
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        created_from: createdFrom || undefined,
        created_to: createdTo || undefined,
      },
      enabled: canView,
      perPage: PAGE_SIZE,
    });

  if (!canView) {
    return (
      <AdminPermissionDenied
        title={t('noAccessTitle')}
        description={t('noAccessText')}
      />
    );
  }

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    Boolean(statusFilter) ||
    Boolean(createdFrom) ||
    Boolean(createdTo);

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setCreatedFrom('');
    setCreatedTo('');
    setPage(1);
  };

  const applyStatus = async () => {
    if (!pendingAction || updatingOrderId !== null) return;

    const { order, nextStatus } = pendingAction;

    setUpdatingOrderId(order.id);

    try {
      const response = await adminOrderService.updateStatus(
        order.id,
        nextStatus
      );
      const updatedOrder = response?.data || response;

      setItems((current) =>
        current.map((item) => (item.id === order.id ? updatedOrder : item))
      );
      setPendingAction(null);
      toast({ variant: 'success', description: t('orderStatusUpdated') });
    } catch (requestError) {
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(requestError, tCommon),
      });
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const renderStatusActions = (order) => {
    if (!canUpdate) return null;

    const transitions = [...(order.available_transitions || [])].sort(
      (first, second) =>
        Number(first === 'cancelled') - Number(second === 'cancelled')
    );

    return transitions.map((nextStatus) => (
      <Button
        key={nextStatus}
        variant={nextStatus === 'cancelled' ? 'destructive' : 'outline'}
        size="sm"
        onClick={() => setPendingAction({ order, nextStatus })}
        disabled={updatingOrderId !== null}
      >
        {t(STATUS_ACTIONS[nextStatus])}
      </Button>
    ));
  };

  const columns = [
    {
      key: 'number',
      label: t('orderNumber'),
      render: (order) => (
        <span className="font-medium text-text-primary">{order.number}</span>
      ),
    },
    {
      key: 'customer',
      label: t('orderCustomer'),
      render: (order) => (
        <div>
          {order.user ? (
            <Link
              href={`/${locale}/admin/users/${order.user.id}`}
              className="block font-medium text-text-primary hover:text-primary hover:underline"
            >
              {order.user.name}
            </Link>
          ) : (
            <span className="block text-text-primary">{t('orderGuest')}</span>
          )}
          {order.user?.email && (
            <span className="block text-xs text-text-tertiary">
              {order.user.email}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'total',
      label: t('orderTotal'),
      cellClassName: 'whitespace-nowrap font-medium text-text-primary',
      render: (order) =>
        formatProductPrice(order.total, locale, order.currency),
    },
    {
      key: 'payment',
      label: t('orderPaymentStatus'),
      render: (order) => {
        const paymentStatus = order.payments?.[0]?.status || 'unpaid';

        return (
          <AdminStatusBadge
            status={paymentStatus}
            label={t(`status.${paymentStatus}`)}
          />
        );
      },
    },
    {
      key: 'status',
      label: t('orderStatusFilter'),
      render: (order) => (
        <AdminStatusBadge
          status={order.status}
          label={t(`status.${order.status}`)}
        />
      ),
    },
    {
      key: 'date',
      label: t('orderDate'),
      render: (order) => formatDate(order.created_at, locale) || '—',
    },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <AdminPageHeader title={t('orders')} description={t('ordersIntro')} />

      <AdminFiltersSection
        showClear={hasActiveFilters}
        onClear={clearFilters}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,10rem)_minmax(0,10rem)]">
          <SearchInput
            id="admin-order-search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            onClear={() => setSearch('')}
            placeholder={t('ordersSearchPlaceholder')}
            label={t('searchLabel')}
            showLabel
            clearLabel={tCommon('clear')}
            className="w-full sm:col-span-2 lg:col-span-1"
          />
          <Select
            id="admin-order-status"
            label={t('orderStatusFilter')}
            value={statusFilter}
            options={[
              { value: '', label: t('ordersAllStatuses') },
              ...STATUSES.map((value) => ({
                value,
                label: t(`status.${value}`),
              })),
            ]}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
          />
          <Input
            id="admin-order-from"
            type="date"
            label={t('dateFrom')}
            value={createdFrom}
            onChange={(event) => {
              setCreatedFrom(event.target.value);
              setPage(1);
            }}
          />
          <Input
            id="admin-order-to"
            type="date"
            label={t('dateTo')}
            value={createdTo}
            onChange={(event) => {
              setCreatedTo(event.target.value);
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
          resourceKey="orders"
          view={view}
          onViewChange={setView}
          showViewToggle
        />
      </div>

      <div className="mt-3">
        {status === 'loading' && <AdminTableSkeleton columns={6} view={view} />}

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
            icon="orders"
            title={hasActiveFilters ? t('noResults') : t('emptyTitle')}
            description={
              hasActiveFilters ? t('emptyFilteredText') : t('ordersEmptyText')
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
          <>
            <AdminTable
              columns={columns}
              items={items}
              getRowHref={(order) => `/${locale}/admin/orders/${order.id}`}
              actions={(order) => (
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {renderStatusActions(order)}
                  <AdminLinkButton
                    href={`/${locale}/admin/orders/${order.id}`}
                    variant="ghost"
                    size="sm"
                  >
                    {tCommon('view')}
                  </AdminLinkButton>
                </div>
              )}
              actionsLabel={t('actions')}
              view={view}
              renderCard={(order) => (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-text-primary">
                        {order.number}
                      </p>
                      {order.user ? (
                        <Link
                          href={`/${locale}/admin/users/${order.user.id}`}
                          className="mt-0.5 block truncate text-xs text-text-tertiary hover:text-primary hover:underline"
                        >
                          {order.user.name}
                        </Link>
                      ) : (
                        <p className="mt-0.5 truncate text-xs text-text-tertiary">
                          {t('orderGuest')}
                        </p>
                      )}
                    </div>
                    <AdminStatusBadge
                      status={order.status}
                      label={t(`status.${order.status}`)}
                    />
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-3">
                    <p className="font-semibold text-text-primary">
                      {formatProductPrice(order.total, locale, order.currency)}
                    </p>
                    <p className="text-xs text-text-tertiary">
                      {formatDate(order.created_at, locale)}
                    </p>
                  </div>
                </>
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

      <ConfirmDialog
        isOpen={Boolean(pendingAction)}
        onClose={() => {
          if (updatingOrderId === null) setPendingAction(null);
        }}
        onConfirm={applyStatus}
        title={
          pendingAction?.nextStatus === 'cancelled'
            ? t('orderConfirmCancelTitle')
            : t('confirmTitle')
        }
        description={
          pendingAction?.nextStatus === 'cancelled'
            ? t('orderConfirmCancelText')
            : pendingAction?.nextStatus === 'confirmed'
              ? t('orderConfirmText')
              : undefined
        }
        confirmText={
          pendingAction ? t(STATUS_ACTIONS[pendingAction.nextStatus]) : tCommon('confirm')
        }
        cancelText={tCommon('cancel')}
        variant={pendingAction?.nextStatus === 'cancelled' ? 'destructive' : 'primary'}
        isLoading={updatingOrderId !== null}
      />
    </div>
  );
}

export default AdminOrdersPage;
