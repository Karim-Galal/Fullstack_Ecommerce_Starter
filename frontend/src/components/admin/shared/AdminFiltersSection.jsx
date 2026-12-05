'use client';

import { useTranslations } from 'next-intl';
import { Icon } from '@/components/icons';
import { Button } from '@/components/ui/Button';

/**
 * Shared filters section: owns the panel, header, icon, label, optional
 * clear-filters action, and spacing above the page-specific controls.
 */
export function AdminFiltersSection({
  children,
  ariaLabel,
  showClear = false,
  onClear,
}) {
  const t = useTranslations('admin');

  return (
    <section
      aria-label={ariaLabel || t('filters')}
      className="rounded-xl border border-border bg-surface p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span
            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
            aria-hidden="true"
          >
            <Icon name="filter" size="sm" />
          </span>
          <p className="text-sm font-semibold text-text-primary">
            {t('filters')}
          </p>
        </div>

        {showClear && onClear && (
          <Button variant="outline" size="sm" onClick={onClear}>
            {t('clearFilters')}
          </Button>
        )}
      </div>

      <div className="mt-4">{children}</div>
    </section>
  );
}
