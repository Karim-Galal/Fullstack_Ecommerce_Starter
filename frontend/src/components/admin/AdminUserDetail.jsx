'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/data-display/EmptyState';
import { RefreshingIndicator } from '@/components/ui/feedback/RefreshingIndicator';
import {
  AdminPageHeader,
  AdminPermissionDenied,
} from '@/components/admin/shared/AdminPageHeader';
import {
  AdminDetailPanel,
  AdminDetailTabs,
} from '@/components/admin/shared/AdminDetailTabs';
import {
  AdminStatusBadge,
  AdminTable,
} from '@/components/admin/shared/AdminTable';
import { useAdminResource } from '@/hooks/useAdminResource';
import { getApiErrorMessage } from '@/lib/api-error';
import { formatDate, formatDateTime } from '@/lib/date';
import { formatProductPrice, getProductName } from '@/lib/product';
import { adminUserService } from '@/services/admin';
import { useAuthStore } from '@/stores/authStore';

const ROLE_LABELS = {
  master_admin: 'roleMasterAdmin',
  staff: 'roleStaff',
  customer: 'roleCustomer',
};

function DetailRow({ label, children }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border py-2.5 last:border-b-0">
      <dt className="text-sm text-text-tertiary">{label}</dt>
      <dd className="min-w-0 break-words text-end text-sm text-text-primary">
        {children}
      </dd>
    </div>
  );
}

export function AdminUserDetail({ userId }) {
  const locale = useLocale();
  const t = useTranslations('admin');
  const tCommon = useTranslations('common');
  const hasPermission = useAuthStore((state) => state.hasPermission);
  const canView = hasPermission('users.view');

  const [activeTab, setActiveTab] = useState('overview');

  const fetchUser = useCallback(
    ({ signal }) => adminUserService.get(userId, { signal }),
    [userId]
  );

  const { data: user, status, error, refresh, isRefreshing } =
    useAdminResource(fetchUser, {
      enabled: canView,
      resource: 'users',
      id: userId,
    });

  if (!canView) {
    return (
      <AdminPermissionDenied
        title={t('noAccessTitle')}
        description={t('noAccessText')}
      />
    );
  }

  if (status === 'loading') {
    return (
      <div className="mx-auto max-w-5xl space-y-4" aria-hidden="true">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-10 w-full" rounded="rounded-xl" />
        <Skeleton className="h-64 w-full" rounded="rounded-xl" />
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="mx-auto max-w-3xl">
        <Alert
          variant="destructive"
          title={t('loadErrorTitle')}
          description={getApiErrorMessage(error, tCommon, t('loadErrorText'))}
        >
          <Button variant="outline" size="sm" onClick={refresh}>
            {tCommon('retry')}
          </Button>
        </Alert>
      </div>
    );
  }

  const tabs = [
    { id: 'overview', label: t('userOverviewTab') },
    ...(Array.isArray(user.orders)
      ? [{ id: 'orders', label: t('userOrdersTab'), count: user.orders.length }]
      : []),
    ...(Array.isArray(user.addresses)
      ? [
          {
            id: 'addresses',
            label: t('userAddressesTab'),
            count: user.addresses.length,
          },
        ]
      : []),
    ...(Array.isArray(user.reviews)
      ? [
          {
            id: 'reviews',
            label: t('userReviewsTab'),
            count: user.reviews.length,
          },
        ]
      : []),
    ...(Array.isArray(user.wishlist)
      ? [
          {
            id: 'wishlist',
            label: t('userWishlistTab'),
            count: user.wishlist.length,
          },
        ]
      : []),
  ];

  const currentTab = tabs.some((tab) => tab.id === activeTab)
    ? activeTab
    : 'overview';

  const renderOverview = () => (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold text-text-primary">
          {t('userAccountInfo')}
        </h2>
        <dl className="mt-3">
          <DetailRow label={t('userName')}>{user.name}</DetailRow>
          <DetailRow label={t('userEmail')}>{user.email}</DetailRow>
          <DetailRow label={t('userRole')}>
            {t(ROLE_LABELS[user.role] || 'roleCustomer')}
          </DetailRow>
          <DetailRow label={t('userStatus')}>
            <AdminStatusBadge
              status={user.status}
              label={t(`status.${user.status}`)}
            />
          </DetailRow>
          <DetailRow label={t('userEmailVerified')}>
            {user.email_verified_at
              ? t('userVerifiedYes')
              : t('userVerifiedNo')}
          </DetailRow>
          {user.pending_email && (
            <DetailRow label={t('userPendingEmail')}>
              {user.pending_email}
            </DetailRow>
          )}
          <DetailRow label={t('userGoogleAccount')}>
            {user.is_oauth_account ? tCommon('yes') : tCommon('no')}
          </DetailRow>
        </dl>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold text-text-primary">
          {t('accountTimeline')}
        </h2>
        <dl className="mt-3">
          <DetailRow label={t('userMemberSince')}>
            {formatDateTime(user.created_at, locale) || '—'}
          </DetailRow>
          <DetailRow label={t('userLastUpdated')}>
            {formatDateTime(user.updated_at, locale) || '—'}
          </DetailRow>
          <DetailRow label={t('userApprovedAt')}>
            {user.approved_at
              ? formatDateTime(user.approved_at, locale)
              : t('notAvailable')}
          </DetailRow>
        </dl>

        {user.role === 'staff' && (
          <div className="mt-4 border-t border-border pt-4">
            <h3 className="text-sm font-medium text-text-primary">
              {t('userPermissions')}
            </h3>
            {Array.isArray(user.permissions) && user.permissions.length > 0 ? (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {user.permissions.map((permission) => (
                  <li key={permission}>
                    <Badge variant="default" size="xs">
                      {permission}
                    </Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-text-tertiary">
                {t('userNoPermissions')}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );

  const renderOrders = () => {
    if (user.orders.length === 0) {
      return (
        <EmptyState
          size="sm"
          icon="orders"
          title={t('userOrdersEmpty')}
        />
      );
    }

    return (
      <AdminTable
        minWidthClassName="min-w-[40rem]"
        columns={[
          {
            key: 'number',
            label: t('orderNumber'),
            render: (order) => (
              <span className="font-medium text-text-primary">
                {order.number}
              </span>
            ),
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
            key: 'total',
            label: t('orderTotal'),
            cellClassName: 'whitespace-nowrap font-medium text-text-primary',
            render: (order) =>
              formatProductPrice(order.total, locale, order.currency),
          },
          {
            key: 'date',
            label: t('orderDate'),
            render: (order) => formatDate(order.created_at, locale) || '—',
          },
        ]}
        items={user.orders}
        getRowHref={(order) => `/${locale}/admin/orders/${order.id}`}
        actionsLabel={tCommon('view')}
      />
    );
  };

  const renderAddresses = () => {
    if (user.addresses.length === 0) {
      return (
        <EmptyState
          size="sm"
          icon="home"
          title={t('userAddressesEmpty')}
        />
      );
    }

    return (
      <ul className="grid gap-4 sm:grid-cols-2">
        {user.addresses.map((address) => (
          <li
            key={address.id}
            className="rounded-xl border border-border bg-surface p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 break-words font-medium text-text-primary">
                {address.name}
              </p>
              {address.is_default && (
                <Badge variant="primary" size="xs">
                  {t('userDefaultAddress')}
                </Badge>
              )}
            </div>
            <address className="mt-2 space-y-1 text-sm not-italic text-text-secondary">
              <p>{address.phone}</p>
              <p>{address.line1}</p>
              {address.line2 && <p>{address.line2}</p>}
              <p>
                {[address.city, address.postal_code].filter(Boolean).join(', ')}
              </p>
              <p>{address.country}</p>
            </address>
          </li>
        ))}
      </ul>
    );
  };

  const renderReviews = () => {
    if (user.reviews.length === 0) {
      return (
        <EmptyState
          size="sm"
          icon="star"
          title={t('userReviewsEmpty')}
        />
      );
    }

    return (
      <AdminTable
        minWidthClassName="min-w-[42rem]"
        columns={[
          {
            key: 'product',
            label: t('reviewProduct'),
            render: (review) =>
              review.product ? (
                <Link
                  href={`/${locale}/admin/products/${review.product.id}`}
                  className="font-medium text-text-primary hover:text-primary hover:underline"
                >
                  {getProductName(review.product, locale)}
                </Link>
              ) : (
                t('notAvailable')
              ),
          },
          {
            key: 'rating',
            label: t('reviewRating'),
            render: (review) => `${review.rating} / 5`,
          },
          {
            key: 'comment',
            label: t('reviewComment'),
            render: (review) => (
              <span className="line-clamp-2 max-w-[24rem] text-text-secondary">
                {review.comment || t('reviewNoComment')}
              </span>
            ),
          },
          {
            key: 'status',
            label: t('userStatus'),
            render: (review) => (
              <AdminStatusBadge
                status={review.status}
                label={t(`status.${review.status}`)}
              />
            ),
          },
          {
            key: 'created_at',
            label: t('reviewSubmittedAt'),
            render: (review) => formatDate(review.created_at, locale) || '—',
          },
        ]}
        items={user.reviews}
      />
    );
  };

  const renderWishlist = () => {
    if (user.wishlist.length === 0) {
      return (
        <EmptyState
          size="sm"
          icon="wishlist"
          title={t('userWishlistEmpty')}
        />
      );
    }

    return (
      <AdminTable
        minWidthClassName="min-w-[38rem]"
        columns={[
          {
            key: 'name',
            label: t('productsTableProduct'),
            render: (product) => (
              <span className="font-medium text-text-primary">
                {getProductName(product, locale)}
              </span>
            ),
          },
          {
            key: 'price',
            label: t('productsTablePrice'),
            render: (product) => formatProductPrice(product.price, locale),
          },
          {
            key: 'stock',
            label: t('productsTableStock'),
            render: (product) => product.stock,
          },
          {
            key: 'status',
            label: t('productsTableStatus'),
            render: (product) => (
              <AdminStatusBadge
                status={product.is_active ? 'active' : 'inactive'}
                label={
                  product.is_active
                    ? t('status.active')
                    : t('status.inactive')
                }
              />
            ),
          },
        ]}
        items={user.wishlist}
        getRowHref={(product) => `/${locale}/admin/products/${product.id}`}
        actionsLabel={tCommon('view')}
      />
    );
  };

  return (
    <div className="mx-auto max-w-5xl">
      <AdminPageHeader
        eyebrow={t('userDetailEyebrow')}
        title={user.name}
        description={user.email}
        descriptionClassName="mt-0"
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {isRefreshing && (
              <RefreshingIndicator label={tCommon('refreshing')} />
            )}
            <Link
              href={`/${locale}/admin/users`}
              className="text-sm font-medium text-primary hover:underline"
            >
              {t('userBackToUsers')}
            </Link>
          </div>
        }
      />

      {user.deleted_at && (
        <Alert
          variant="warning"
          title={t('userDeletedNotice')}
          description={formatDateTime(user.deleted_at, locale)}
          className="mb-5"
        />
      )}

      <AdminDetailTabs
        tabs={tabs}
        activeTab={currentTab}
        onChange={setActiveTab}
        label={t('userTabsLabel')}
      />

      <AdminDetailPanel activeTab={currentTab}>
        {currentTab === 'overview' && renderOverview()}
        {currentTab === 'orders' && renderOrders()}
        {currentTab === 'addresses' && renderAddresses()}
        {currentTab === 'reviews' && renderReviews()}
        {currentTab === 'wishlist' && renderWishlist()}
      </AdminDetailPanel>
    </div>
  );
}

export default AdminUserDetail;
