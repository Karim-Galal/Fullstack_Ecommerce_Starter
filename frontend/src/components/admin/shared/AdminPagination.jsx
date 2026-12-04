'use client';

import { useTranslations } from 'next-intl';
import { Pagination } from '@/components/ui/navigation/Pagination';

/**
 * Localized "showing X–Y of Z <resource>" summary.
 *
 * `resourceKey` points at a pluralized resource label in the admin
 * translations (for example `resources.products`). Keeping the plural rules
 * in the translation layer lets English and Arabic resolve their own forms.
 */
export function AdminResultSummary({
  status,
  isRefreshing,
  pagination,
  resourceKey,
  labels,
}) {
  const t = useTranslations('admin');
  const total = pagination?.total ?? 0;
  const isLoading = status === 'loading' || isRefreshing;

  let text = '';

  if (status === 'loading') {
    text = labels?.loading ?? t('loading');
  } else if (status === 'error') {
    text = labels?.error ?? t('loadErrorTitle');
  } else if (total > 0) {
    const from = pagination?.from ?? 0;
    const to = pagination?.to ?? 0;
    const resource = resourceKey
      ? t(`resources.${resourceKey}`, { count: total })
      : '';

    text = resourceKey
      ? t('showingResults', { from, to, total, resource })
      : (labels?.showing ?? t.raw('showingResults'))
          .replace(' {resource}', '')
          .replace('{resource}', '')
          .replace('{from}', String(from))
          .replace('{to}', String(to))
          .replace('{total}', String(total));
  } else {
    text = labels?.noResults ?? t('noResults');
  }

  return (
    <div className="flex min-h-6 min-w-0 items-center gap-3">
      {isLoading ? (
        <span
          className="flex min-w-0 items-center gap-2 text-sm text-text-secondary"
          role="status"
        >
          <span
            aria-hidden="true"
            className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-border border-t-primary motion-reduce:animate-none"
          />
          {labels?.loading ?? t('loading')}
        </span>
      ) : (
        <p className="min-w-0 text-sm text-text-secondary" aria-live="polite">
          {text}
        </p>
      )}
    </div>
  );
}

export function AdminPaginationBar({
  pagination,
  onPageChange,
  labels,
  showWhenEmpty = false,
}) {
  if (!showWhenEmpty && (pagination?.total ?? 0) === 0) return null;

  // A single page has nothing to navigate; avoid leaving an empty spaced
  // wrapper behind when the shared Pagination component renders null.
  if ((pagination?.lastPage ?? 1) <= 1) return null;

  return (
    <div className="mt-6 overflow-x-auto">
      <Pagination
        className="flex justify-center sm:justify-end"
        currentPage={pagination?.currentPage || 1}
        totalPages={pagination?.lastPage || 1}
        onPageChange={onPageChange}
        labels={labels}
      />
    </div>
  );
}
