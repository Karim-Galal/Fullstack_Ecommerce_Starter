'use client';

import { useTranslations } from 'next-intl';
import { Icon } from '@/components/icons';
import { AdminResultSummary } from './AdminPagination';

/**
 * Shared results toolbar: localized result counter on one side and, when a
 * page supports both layouts, the Cards / Table view switch on the other.
 */
export function AdminResultsToolbar({
  status,
  isRefreshing,
  pagination,
  resourceKey,
  view,
  onViewChange,
  showViewToggle = false,
  labels,
}) {
  const t = useTranslations('admin');
  const hasToggle = showViewToggle && view && onViewChange;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <AdminResultSummary
          status={status}
          isRefreshing={isRefreshing}
          pagination={pagination}
          resourceKey={resourceKey}
          labels={labels}
        />
      </div>

      {hasToggle && (
        <div
          role="group"
          aria-label={t('viewMode')}
          className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-border bg-surface-sunken p-0.5"
        >
          <button
            type="button"
            onClick={() => onViewChange('cards')}
            aria-label={t('viewCards')}
            aria-pressed={view === 'cards'}
            title={t('viewCards')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              view === 'cards'
                ? 'bg-surface-elevated text-text-primary shadow-sm'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Icon name="grid" size="sm" />
            <span className="hidden sm:inline">{t('viewCards')}</span>
          </button>

          <button
            type="button"
            onClick={() => onViewChange('table')}
            aria-label={t('viewTable')}
            aria-pressed={view === 'table'}
            title={t('viewTable')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              view === 'table'
                ? 'bg-surface-elevated text-text-primary shadow-sm'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Icon name="list" size="sm" />
            <span className="hidden sm:inline">{t('viewTable')}</span>
          </button>
        </div>
      )}
    </div>
  );
}
