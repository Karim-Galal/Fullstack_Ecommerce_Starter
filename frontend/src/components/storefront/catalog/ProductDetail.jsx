'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Breadcrumbs } from '@/components/ui/navigation/Breadcrumbs';
import { ProductCard } from '@/components/storefront/ProductCard';
import { ProductDetailSkeleton } from '@/components/ui/skeletons/ProductDetailSkeleton';
import { ProductGridSkeleton } from '@/components/ui/skeletons/ProductGridSkeleton';
import { RefreshingIndicator } from '@/components/ui/feedback/RefreshingIndicator';
import { ProgressiveImage } from '@/components/ui/media/ProgressiveImage';
import { Icon } from '@/components/icons';
import { useToast } from '@/components/ui/feedback/ToastProvider';
import { useQuery } from '@/hooks/useQuery';
import { getApiErrorMessage } from '@/lib/api-error';
import { syncCartData } from '@/lib/cart-query';
import { CATALOG_STALE_TIME, queryKeys } from '@/lib/query-keys';
import { cartService, productService } from '@/services/catalog';
import {
  formatProductPrice,
  getCategoryName,
  getProductDescription,
  getProductImage,
  getProductImages,
  getProductName,
} from '@/lib/product';
import { useAuthStore } from '@/stores/authStore';
import { useCartStore } from '@/stores/cartStore';
import { useWishlistStore } from '@/stores/wishlistStore';

export function ProductDetail() {
  const params = useParams();
  const locale = useLocale();
  const t = useTranslations('product');
  const tCommon = useTranslations('common');
  const tNav = useTranslations('navigation');
  const { toast } = useToast();

  const identifier = Array.isArray(params.identifier)
    ? params.identifier[0]
    : params.identifier;

  const userId = useAuthStore((state) => state.user?.id ?? null);
  const setCart = useCartStore((state) => state.setCart);
  const wishlistItems = useWishlistStore((state) => state.items);
  const toggleWishlist = useWishlistStore((state) => state.toggleItem);

  const [selection, setSelection] = useState({
    identifier,
    quantity: 1,
    selectedImage: 0,
  });
  const currentSelection =
    selection.identifier === identifier
      ? selection
      : { identifier, quantity: 1, selectedImage: 0 };
  const quantity = currentSelection.quantity;
  const selectedImage = currentSelection.selectedImage;
  const setQuantity = (next) =>
    setSelection((current) => {
      const base =
        current.identifier === identifier
          ? current
          : { identifier, quantity: 1, selectedImage: 0 };

      return {
        ...base,
        quantity:
          typeof next === 'function' ? next(base.quantity) : next,
      };
    });
  const setSelectedImage = (next) =>
    setSelection((current) => {
      const base =
        current.identifier === identifier
          ? current
          : { identifier, quantity: 1, selectedImage: 0 };

      return {
        ...base,
        selectedImage:
          typeof next === 'function' ? next(base.selectedImage) : next,
      };
    });
  const [adding, setAdding] = useState(false);
  const [relatedAddingIds, setRelatedAddingIds] = useState([]);
  const addingRef = useRef(false);
  const relatedAddingRef = useRef(new Set());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  const {
    data: productResponse,
    status: queryStatus,
    error,
    isRefreshing,
    refetch,
  } = useQuery({
    queryKey: queryKeys.publicProduct(identifier),
    queryFn: ({ signal }) => productService.get(identifier, { signal }),
    enabled: Boolean(identifier),
    staleTime: CATALOG_STALE_TIME,
  });

  const product = productResponse ?? null;
  const isNotFound =
    queryStatus === 'error' && error?.kind === 'not_found';
  const status = isNotFound ? 'not-found' : queryStatus;

  const relatedParams = product?.category_id
    ? {
        category_id: product.category_id,
        per_page: 5,
        sort: 'created_at',
        direction: 'desc',
      }
    : null;

  const {
    data: relatedResponse,
    status: relatedStatus,
  } = useQuery({
    queryKey: queryKeys.publicRelatedProducts(
      relatedParams || { category_id: null },
    ),
    queryFn: ({ signal }) =>
      productService.list(relatedParams, { signal }),
    enabled: Boolean(relatedParams),
    staleTime: CATALOG_STALE_TIME,
  });

  const related = useMemo(() => {
    if (!product?.category_id || relatedStatus !== 'ready') return [];

    const items = Array.isArray(relatedResponse?.data)
      ? relatedResponse.data
      : [];

    return items.filter((item) => item.id !== product.id).slice(0, 4);
  }, [product, relatedResponse, relatedStatus]);

  const handleRetry = () => {
    refetch();
  };

  const images = useMemo(() => getProductImages(product), [product]);
  const primaryImage = getProductImage(product, 'card');
  const productName = getProductName(product, locale);
  const description = getProductDescription(product, locale);
  const categoryName = getCategoryName(product?.category, locale);
  const stock = Number(product?.stock ?? 0);
  const inStock = stock > 0;
  const isInWishlist = wishlistItems.some(
    (item) => item.product_id === product?.id,
  );

  const handleAddToCart = async (productToAdd = product, amount = quantity) => {
    if (!productToAdd || addingRef.current) return;

    addingRef.current = true;
    setAdding(true);

    try {
      const response = await cartService.add(productToAdd.id, amount);

      if (!mountedRef.current) return;

      syncCartData(userId, response);
      setCart(response);
      toast({
        variant: 'success',
        title: t('addedToCart'),
        description: getProductName(productToAdd, locale),
      });
    } catch (error) {
      if (!mountedRef.current) return;

      toast({
        variant: 'destructive',
        title: tCommon('error'),
        description: getApiErrorMessage(error, tCommon, t('addError')),
      });
    } finally {
      addingRef.current = false;

      if (mountedRef.current) {
        setAdding(false);
      }
    }
  };

  const handleRelatedAdd = async (relatedProduct) => {
    if (relatedAddingRef.current.has(relatedProduct.id)) return;

    relatedAddingRef.current.add(relatedProduct.id);
    setRelatedAddingIds(Array.from(relatedAddingRef.current));

    try {
      const response = await cartService.add(relatedProduct.id, 1);

      if (!mountedRef.current) return;

      syncCartData(userId, response);
      setCart(response);
      toast({
        variant: 'success',
        title: t('addedToCart'),
        description: getProductName(relatedProduct, locale),
      });
    } catch (error) {
      if (!mountedRef.current) return;

      toast({
        variant: 'destructive',
        title: tCommon('error'),
        description: getApiErrorMessage(error, tCommon, t('addError')),
      });
    } finally {
      relatedAddingRef.current.delete(relatedProduct.id);

      if (mountedRef.current) {
        setRelatedAddingIds(Array.from(relatedAddingRef.current));
      }
    }
  };

  const breadcrumbItems = [
    { href: `/${locale}`, label: tNav('home') },
    { href: `/${locale}/products`, label: tNav('shop') },
    { label: productName || identifier },
  ];

  if (status === 'loading') {
    return (
      <div className="shell py-10 sm:py-14">
        <div role="status" aria-label={tCommon('loading')}>
          <ProductDetailSkeleton />
          <span className="sr-only">{tCommon('loading')}</span>
        </div>
      </div>
    );
  }

  if (status === 'error' || status === 'not-found' || !product) {
    return (
      <div className="shell py-14">
        <Breadcrumbs items={breadcrumbItems} className="mb-8 text-sm" />
        <div className="rounded-2xl border border-border bg-surface-elevated px-6 py-16 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-surface-sunken text-text-secondary">
            <Icon name="warning" size="lg" />
          </div>
          <h1 className="mt-5 text-xl font-medium text-text-primary">
            {status === 'not-found' ? t('notFoundTitle') : t('loadErrorTitle')}
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-text-secondary">
            {status === 'not-found' ? t('notFoundText') : t('loadErrorText')}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full px-6"
              onClick={handleRetry}
            >
              {t('retry')}
            </Button>
            <Link
              href={`/${locale}/products`}
              className="inline-flex min-h-10 items-center rounded-full px-4 text-sm font-medium text-text-secondary transition-colors hover:text-text-primary"
            >
              {t('backToShop')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeImage = images[selectedImage] || null;
  const mainImageUrl = activeImage?.url || primaryImage;
  const mainImageAlt = activeImage?.alt || productName;

  return (
    <div className="shell py-10 sm:py-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumbs items={breadcrumbItems} className="mb-8 text-sm" />
        {isRefreshing && (
          <RefreshingIndicator label={tCommon('refreshing')} className="mb-8" />
        )}
      </div>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-14">
        <section aria-label={t('gallery')}>
          <div className="overflow-hidden rounded-3xl border border-border bg-surface-sunken">
            {mainImageUrl ? (
              <ProgressiveImage
                key={mainImageUrl}
                src={mainImageUrl}
                alt={mainImageAlt}
                wrapperClassName="aspect-[4/5] w-full"
                className="h-full w-full object-cover"
                loading="eager"
                fallback={
                  <div className="flex aspect-[4/5] w-full items-center justify-center bg-gradient-to-br from-[#f8f5f0] to-[#e9e3d9]">
                    <span
                      aria-hidden="true"
                      className="block size-24 rounded-full border-[10px] border-[#d3ccc0] shadow-inner"
                    />
                  </div>
                }
              />
            ) : (
              <div className="flex aspect-[4/5] w-full items-center justify-center bg-gradient-to-br from-[#f8f5f0] to-[#e9e3d9]">
                <span
                  aria-hidden="true"
                  className="block size-24 rounded-full border-[10px] border-[#d3ccc0] shadow-inner"
                />
              </div>
            )}
          </div>

          {images.length > 1 && (
            <div className="mt-4 grid grid-cols-5 gap-2">
              {images.map((image, index) => (
                <button
                  key={image.id || image.url}
                  type="button"
                  onClick={() => setSelectedImage(index)}
                  aria-label={t('image', { index: index + 1 })}
                  aria-current={index === selectedImage ? 'true' : undefined}
                  className={`overflow-hidden rounded-xl border transition-colors ${
                    index === selectedImage
                      ? 'border-text-primary'
                      : 'border-border hover:border-border-strong'
                  }`}
                >
                  <ProgressiveImage
                    src={image.url}
                    alt={image.alt || productName}
                    wrapperClassName="aspect-square w-full"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="flex flex-wrap items-center gap-2">
            {categoryName && (
              <Badge variant="outline" size="sm">
                {categoryName}
              </Badge>
            )}
            <Badge
              variant={inStock ? 'success' : 'default'}
              size="sm"
              dot
            >
              {inStock ? t('inStock') : t('outOfStock')}
            </Badge>
          </div>

          <h1 className="mt-5 text-3xl font-normal tracking-[-0.03em] text-text-primary sm:text-4xl">
            {productName}
          </h1>

          <p className="mt-4 text-2xl font-medium text-text-primary">
            {formatProductPrice(product.price, locale, product.currency)}
          </p>

          {inStock && stock <= 5 && (
            <p className="mt-2 text-sm text-text-secondary">
              {t('lowStock', { count: stock })}
            </p>
          )}

          {description && (
            <p className="mt-6 max-w-prose text-sm leading-7 text-text-secondary sm:text-base">
              {description}
            </p>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-text-secondary">
              <span>{t('quantity')}</span>
              <input
                type="number"
                min="1"
                max={Math.max(stock, 1)}
                value={quantity}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setQuantity(
                    Number.isFinite(next)
                      ? Math.min(Math.max(next, 1), Math.max(stock, 1))
                      : 1,
                  );
                }}
                disabled={!inStock}
                className="w-20 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text-primary focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
              />
            </label>

            <Button
              type="button"
              size="lg"
              className="min-w-44 rounded-full"
              onClick={() => handleAddToCart()}
              loading={adding}
              disabled={!inStock}
            >
              {inStock ? t('addToCart') : t('outOfStock')}
            </Button>

            <button
              type="button"
              onClick={() => toggleWishlist(product)}
              aria-pressed={isInWishlist}
              className={`inline-flex size-12 items-center justify-center rounded-full border transition-colors ${
                isInWishlist
                  ? 'border-accent bg-accent-light text-accent'
                  : 'border-border text-text-secondary hover:border-border-strong hover:text-text-primary'
              }`}
              aria-label={
                isInWishlist
                  ? t('removeFromWishlist')
                  : t('addToWishlist')
              }
            >
              <Icon
                name="wishlist"
                size="md"
                className={isInWishlist ? 'fill-current' : ''}
              />
            </button>
          </div>

          <dl className="mt-10 space-y-3 border-t border-border pt-6 text-sm">
            {product.sku && (
              <div className="flex justify-between gap-4">
                <dt className="text-text-secondary">{t('sku')}</dt>
                <dd className="text-text-primary">{product.sku}</dd>
              </div>
            )}
            {categoryName && (
              <div className="flex justify-between gap-4">
                <dt className="text-text-secondary">{t('category')}</dt>
                <dd className="text-text-primary">{categoryName}</dd>
              </div>
            )}
            {inStock && (
              <div className="flex justify-between gap-4">
                <dt className="text-text-secondary">{t('inStock')}</dt>
                <dd className="text-text-primary">
                  {t('inStockCount', { count: stock })}
                </dd>
              </div>
            )}
          </dl>
        </section>
      </div>

      <section className="mt-16 border-t border-border pt-12 sm:mt-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-2xl font-normal tracking-[-0.03em] text-text-primary sm:text-3xl">
            {t('related')}
          </h2>
          <Link
            href={
              product.category_id
                ? `/${locale}/products?category_id=${product.category_id}`
                : `/${locale}/products`
            }
            className="text-sm font-medium text-text-secondary underline-offset-4 transition-colors hover:text-text-primary hover:underline"
          >
            {t('viewAll')}
          </Link>
        </div>

        {relatedParams && relatedStatus === 'loading' ? (
          <div
            role="status"
            aria-label={tCommon('loading')}
            className="mt-8"
          >
            <ProductGridSkeleton
              count={4}
              gridClassName="grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
            />
            <span className="sr-only">{tCommon('loading')}</span>
          </div>
        ) : related.length > 0 ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                onAddToCart={handleRelatedAdd}
                onAddToWishlist={toggleWishlist}
                isInWishlist={wishlistItems.some(
                  (wishlistItem) => wishlistItem.product_id === item.id,
                )}
                isAdding={relatedAddingIds.includes(item.id)}
              />
            ))}
          </div>
        ) : (
          <p className="mt-6 text-sm text-text-secondary">
            {t('relatedEmpty')}
          </p>
        )}
      </section>
    </div>
  );
}

export default ProductDetail;
