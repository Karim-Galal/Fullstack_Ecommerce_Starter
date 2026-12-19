'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { RefreshingIndicator } from '@/components/ui/feedback/RefreshingIndicator';
import { ProgressiveImage } from '@/components/ui/media/ProgressiveImage';
import { EmptyState } from '@/components/ui/data-display/EmptyState';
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
import {
  formatProductPrice,
  getCategoryName,
  getCollectionName,
  getProductName,
  resolveMediaUrl,
} from '@/lib/product';
import { adminProductService } from '@/services/admin';
import { useAuthStore } from '@/stores/authStore';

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

function ProductImagePreview({ image, altFallback }) {
  const url = resolveMediaUrl(
    image.variants?.card || image.variants?.detail || image.url || image.path
  );

  if (!url) return null;

  return (
    <ProgressiveImage
      src={url}
      alt={image.alt || altFallback}
      wrapperClassName="h-full w-full"
      className="h-full w-full object-cover"
      fallback={
        <span
          aria-hidden="true"
          className="block h-full w-full bg-surface-sunken"
        />
      }
    />
  );
}

export function AdminProductDetail({ productId }) {
  const locale = useLocale();
  const t = useTranslations('admin');
  const tCommon = useTranslations('common');
  const hasPermission = useAuthStore((state) => state.hasPermission);
  const canView = hasPermission('products.view');
  const canUpdate = hasPermission('products.update');

  const [activeTab, setActiveTab] = useState('overview');

  const fetchProduct = useCallback(
    ({ signal }) => adminProductService.get(productId, { signal }),
    [productId]
  );

  const { data: product, status, error, refresh, isRefreshing } =
    useAdminResource(fetchProduct, {
      enabled: canView,
      resource: 'products',
      id: productId,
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

  const images = Array.isArray(product.images) ? product.images : [];
  const reviews = Array.isArray(product.reviews) ? product.reviews : [];
  const orderItems = Array.isArray(product.order_items)
    ? product.order_items
    : [];
  const collections = Array.isArray(product.collections)
    ? product.collections
    : [];
  const translations = Array.isArray(product.translations)
    ? product.translations
    : [];
  const productName = getProductName(product, locale) || t('productsUntitled');

  const tabs = [
    { id: 'overview', label: t('productOverviewTab') },
    { id: 'inventory', label: t('productInventoryTab') },
    {
      id: 'images',
      label: t('productImagesTab'),
      count: images.length,
    },
    {
      id: 'orders',
      label: t('productOrdersTab'),
      count: orderItems.length,
    },
    {
      id: 'reviews',
      label: t('productReviewsTab'),
      count: reviews.length,
    },
  ];

  const currentTab = tabs.some((tab) => tab.id === activeTab)
    ? activeTab
    : 'overview';

  const renderOverview = () => (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold text-text-primary">
          {t('productDetailInfo')}
        </h2>
        <dl className="mt-3">
          <DetailRow label={t('productFieldSku')}>{product.sku}</DetailRow>
          <DetailRow label={t('productFieldSlug')}>{product.slug}</DetailRow>
          <DetailRow label={t('productFieldPrice')}>
            {formatProductPrice(product.price, locale)}
          </DetailRow>
          <DetailRow label={t('productFieldStock')}>{product.stock}</DetailRow>
          <DetailRow label={t('productsTableCategory')}>
            {product.category
              ? getCategoryName(product.category, locale)
              : t('productNoCategory')}
          </DetailRow>
          <DetailRow label={t('productsTableStatus')}>
            <AdminStatusBadge
              status={product.is_active ? 'active' : 'inactive'}
              label={
                product.is_active ? t('status.active') : t('status.inactive')
              }
            />
          </DetailRow>
          <DetailRow label={t('productDetailCreated')}>
            {formatDateTime(product.created_at, locale) || '—'}
          </DetailRow>
          <DetailRow label={t('productDetailUpdated')}>
            {formatDateTime(product.updated_at, locale) || '—'}
          </DetailRow>
        </dl>

        <div className="mt-4 border-t border-border pt-4">
          <h3 className="text-sm font-medium text-text-primary">
            {t('productDetailCollections')}
          </h3>
          {collections.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {collections.map((collection) => (
                <li key={collection.id}>
                  <Badge variant="default" size="xs">
                    {getCollectionName(collection, locale)}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-text-tertiary">
              {t('productDetailNoCollections')}
            </p>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold text-text-primary">
          {t('productDetailTranslations')}
        </h2>
        {translations.length > 0 ? (
          <ul className="mt-3 space-y-4">
            {translations.map((translation) => (
              <li
                key={translation.locale}
                className="border-b border-border pb-4 last:border-b-0 last:pb-0"
              >
                <div className="flex items-center gap-2">
                  <Badge variant="info" size="xs">
                    {translation.locale.toUpperCase()}
                  </Badge>
                  <p className="min-w-0 break-words font-medium text-text-primary">
                    {translation.name}
                  </p>
                </div>
                {translation.description && (
                  <p className="mt-2 whitespace-pre-line break-words text-sm text-text-secondary">
                    {translation.description}
                  </p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-text-tertiary">
            {t('productDetailNoTranslations')}
          </p>
        )}
      </section>
    </div>
  );

  const renderInventory = () => {
    const inStock = Number(product.stock) > 0;

    return (
      <div className="grid gap-5 sm:grid-cols-2">
        <section className="rounded-xl border border-border bg-surface p-5">
          <h2 className="text-sm font-medium text-text-tertiary">
            {t('productsTableStock')}
          </h2>
          <p className="mt-2 text-3xl font-semibold text-text-primary">
            {product.stock}
          </p>
          <p className="mt-2 text-sm text-text-secondary">
            {inStock ? t('productsInStock') : t('productsOutOfStock')}
          </p>
        </section>

        <section className="rounded-xl border border-border bg-surface p-5">
          <h2 className="text-sm font-medium text-text-tertiary">
            {t('productStockStatus')}
          </h2>
          <div className="mt-3">
            <AdminStatusBadge
              status={inStock ? 'active' : 'inactive'}
              label={inStock ? t('productsInStock') : t('productsOutOfStock')}
            />
          </div>
          <p className="mt-4 text-sm text-text-secondary">
            {t('productsTableStatus')}:{' '}
            <span className="font-medium text-text-primary">
              {product.is_active ? t('status.active') : t('status.inactive')}
            </span>
          </p>
        </section>
      </div>
    );
  };

  const renderImages = () => {
    if (images.length === 0) {
      return (
        <EmptyState
          size="sm"
          icon="image"
          title={t('productImageEmpty')}
        />
      );
    }

    return (
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {images.map((image) => {
          const imageStatus = image.processing_status;
          const statusLabel =
            imageStatus === 'ready'
              ? t('productImageReady')
              : imageStatus === 'failed'
                ? t('productImageFailed')
                : t('productImageProcessing');
          const statusVariant =
            imageStatus === 'ready'
              ? 'success'
              : imageStatus === 'failed'
                ? 'destructive'
                : 'warning';

          return (
            <li
              key={image.id}
              className="overflow-hidden rounded-xl border border-border bg-surface"
            >
              <div className="aspect-[4/3] bg-surface-sunken">
                <ProductImagePreview
                  image={image}
                  altFallback={productName}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 p-3">
                <Badge variant={statusVariant} size="xs">
                  {statusLabel}
                </Badge>
                {image.is_primary && (
                  <Badge variant="primary" size="xs">
                    {t('productImagePrimary')}
                  </Badge>
                )}
              </div>
              {image.alt && (
                <p className="border-t border-border px-3 py-2 text-xs text-text-tertiary">
                  {image.alt}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    );
  };

  const renderOrders = () => {
    if (orderItems.length === 0) {
      return (
        <EmptyState
          size="sm"
          icon="orders"
          title={t('productOrdersEmpty')}
        />
      );
    }

    return (
      <AdminTable
        minWidthClassName="min-w-[40rem]"
        columns={[
          {
            key: 'order',
            label: t('orderNumber'),
            render: (item) => (
              <span className="font-medium text-text-primary">
                {item.order?.number || t('notAvailable')}
              </span>
            ),
          },
          {
            key: 'status',
            label: t('orderStatusFilter'),
            render: (item) =>
              item.order ? (
                <AdminStatusBadge
                  status={item.order.status}
                  label={t(`status.${item.order.status}`)}
                />
              ) : (
                t('notAvailable')
              ),
          },
          {
            key: 'quantity',
            label: t('orderQuantity'),
            render: (item) => item.quantity,
          },
          {
            key: 'total',
            label: t('orderLineTotal'),
            cellClassName: 'whitespace-nowrap font-medium text-text-primary',
            render: (item) =>
              formatProductPrice(
                item.line_total,
                locale,
                item.order?.currency
              ),
          },
          {
            key: 'date',
            label: t('orderDate'),
            render: (item) =>
              item.order?.created_at
                ? formatDate(item.order.created_at, locale)
                : '—',
          },
        ]}
        items={orderItems}
        getRowHref={(item) =>
          item.order ? `/${locale}/admin/orders/${item.order.id}` : undefined
        }
        actionsLabel={tCommon('view')}
      />
    );
  };

  const renderReviews = () => {
    if (reviews.length === 0) {
      return (
        <EmptyState
          size="sm"
          icon="star"
          title={t('productReviewsEmpty')}
        />
      );
    }

    return (
      <AdminTable
        minWidthClassName="min-w-[42rem]"
        columns={[
          {
            key: 'user',
            label: t('reviewCustomer'),
            render: (review) =>
              review.user ? (
                <Link
                  href={`/${locale}/admin/users/${review.user.id}`}
                  className="font-medium text-text-primary hover:text-primary hover:underline"
                >
                  {review.user.name}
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
        items={reviews}
      />
    );
  };

  return (
    <div className="mx-auto max-w-5xl">
      <AdminPageHeader
        eyebrow={t('productDetailEyebrow')}
        title={productName}
        description={product.sku}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {isRefreshing && (
              <RefreshingIndicator label={tCommon('refreshing')} />
            )}
            <Link
              href={`/${locale}/admin/products`}
              className="text-sm font-medium text-primary hover:underline"
            >
              {t('productBackToProducts')}
            </Link>
            {canUpdate && (
              <Link
                href={`/${locale}/admin/products/${product.id}/edit`}
                className="text-sm font-medium text-primary hover:underline"
              >
                {t('productEdit')}
              </Link>
            )}
          </div>
        }
      />

      {product.deleted_at && (
        <Alert
          variant="warning"
          title={t('productDetailDeletedNotice')}
          description={formatDateTime(product.deleted_at, locale)}
          className="mb-5"
        />
      )}

      <AdminDetailTabs
        tabs={tabs}
        activeTab={currentTab}
        onChange={setActiveTab}
        label={t('productTabsLabel')}
      />

      <AdminDetailPanel activeTab={currentTab}>
        {currentTab === 'overview' && renderOverview()}
        {currentTab === 'inventory' && renderInventory()}
        {currentTab === 'images' && renderImages()}
        {currentTab === 'orders' && renderOrders()}
        {currentTab === 'reviews' && renderReviews()}
      </AdminDetailPanel>
    </div>
  );
}

export default AdminProductDetail;
