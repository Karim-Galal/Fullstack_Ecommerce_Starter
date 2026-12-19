'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Breadcrumbs } from '@/components/ui/navigation/Breadcrumbs';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Pagination } from '@/components/ui/navigation/Pagination';
import { EmptyState } from '@/components/ui/data-display/EmptyState';
import { CollectionGridSkeleton } from '@/components/ui/skeletons/CollectionGridSkeleton';
import { RefreshingIndicator } from '@/components/ui/feedback/RefreshingIndicator';
import { ProgressiveImage } from '@/components/ui/media/ProgressiveImage';
import { Icon } from '@/components/icons';
import { useQuery } from '@/hooks/useQuery';
import { CATALOG_STALE_TIME, queryKeys } from '@/lib/query-keys';
import { collectionService } from '@/services/catalog';
import {
  getCollectionDescription,
  getCollectionName,
  getProductImage,
} from '@/lib/product';

const PAGE_SIZE = 12;

export function CollectionsPage() {
  const locale = useLocale();
  const t = useTranslations('catalog');
  const tNav = useTranslations('navigation');
  const tCommon = useTranslations('common');

  const [page, setPage] = useState(1);

  const {
    data: response,
    status,
    isRefreshing,
    refetch,
  } = useQuery({
    queryKey: queryKeys.publicCollections({ page, per_page: PAGE_SIZE }),
    queryFn: ({ signal }) =>
      collectionService.list({ page, per_page: PAGE_SIZE }, { signal }),
    staleTime: CATALOG_STALE_TIME,
    keepPreviousData: true,
  });

  const collections = Array.isArray(response?.data) ? response.data : [];
  const pagination = response
    ? {
        currentPage: Number(response?.current_page || 1),
        lastPage: Number(response?.last_page || 1),
      }
    : null;

  const handleRetry = () => {
    refetch();
  };

  const handlePageChange = (nextPage) => {
    if (nextPage === page) return;
    setPage(nextPage);
  };

  const breadcrumbItems = [
    { href: `/${locale}`, label: tNav('home') },
    { label: tNav('collections') },
  ];

  return (
    <div className="shell py-10 sm:py-14">
      <Breadcrumbs items={breadcrumbItems} className="mb-8 text-sm" />

      <SectionHeading
        as="h1"
        eyebrow={t('collectionsPage.eyebrow')}
        title={t('collectionsPage.title')}
        description={t('collectionsPage.description')}
        className="max-w-2xl"
        titleClassName="text-4xl font-normal tracking-[-0.035em] text-text-primary sm:text-5xl"
        descriptionClassName="mt-4 text-sm leading-7 text-text-secondary sm:text-base"
      />

      <div className="mt-10">
        {isRefreshing && (
          <div className="mb-4">
            <RefreshingIndicator label={tCommon('refreshing')} />
          </div>
        )}

        {status === 'loading' && (
          <div role="status" aria-label={tCommon('loading')}>
            <CollectionGridSkeleton count={6} />
            <span className="sr-only">{tCommon('loading')}</span>
          </div>
        )}

        {status === 'error' && (
          <div className="rounded-2xl border border-border bg-surface-elevated px-6 py-16 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-surface-sunken text-text-secondary">
              <Icon name="warning" size="lg" />
            </div>
            <h2 className="mt-5 text-xl font-medium text-text-primary">
              {t('collectionsPage.errorTitle')}
            </h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-6 rounded-full px-6"
              onClick={handleRetry}
            >
              {t('collectionsPage.retry')}
            </Button>
          </div>
        )}

        {status === 'ready' && collections.length === 0 && (
          <EmptyState
            icon="layers"
            title={t('collectionsPage.emptyTitle')}
            description={t('collectionsPage.emptyText')}
          />
        )}

        {status === 'ready' && collections.length > 0 && (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {collections.map((collection) => {
                const name = getCollectionName(collection, locale);
                const description = getCollectionDescription(collection, locale);
                const products = Array.isArray(collection.products)
                  ? collection.products
                  : [];
                const imageUrl = getProductImage(products[0], 'card');
                const href = `/${locale}/collections/${encodeURIComponent(
                  `${collection.slug}-${collection.id}`
                )}`;

                return (
                  <article
                    key={collection.id}
                    className="group overflow-hidden rounded-2xl border border-border bg-surface-elevated transition-colors hover:border-border-strong"
                  >
                    <Link
                      href={href}
                      className="block aspect-[4/3] overflow-hidden bg-surface-sunken"
                    >
                      <ProgressiveImage
                        src={imageUrl}
                        alt={name}
                        wrapperClassName="h-full w-full"
                        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                        fallback={
                          <span className="flex h-full w-full items-center justify-center">
                            <span
                              aria-hidden="true"
                              className="block size-16 rounded-full border-[7px] border-[#d3ccc0]"
                            />
                          </span>
                        }
                      />
                    </Link>

                    <div className="p-6">
                      <div className="flex items-start justify-between gap-4">
                        <h2 className="text-xl font-normal tracking-[-0.02em] text-text-primary">
                          <Link href={href} className="hover:text-accent">
                            {name}
                          </Link>
                        </h2>
                        <span className="shrink-0 text-xs text-text-tertiary">
                          {t('collectionsPage.pieces', {
                            count: products.length,
                          })}
                        </span>
                      </div>

                      {description && (
                        <p className="mt-3 line-clamp-2 text-sm leading-6 text-text-secondary">
                          {description}
                        </p>
                      )}

                      <Link
                        href={href}
                        className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-text-primary underline-offset-4 hover:underline"
                      >
                        {t('collectionsPage.viewCollection')}
                        <Icon
                          name="arrowRight"
                          size="sm"
                          className="rtl:rotate-180"
                        />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

            <Pagination
              className="mt-10 flex justify-center"
              currentPage={pagination?.currentPage || 1}
              totalPages={pagination?.lastPage || 1}
              onPageChange={handlePageChange}
              labels={{
                previous: t('previous'),
                next: t('next'),
                page: t('page'),
                first: t('first'),
                last: t('last'),
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}

export default CollectionsPage;
