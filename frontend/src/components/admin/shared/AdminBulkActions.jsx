'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';

/**
 * Toolbar shown only while rows are selected. Parents decide which actions are
 * visible by passing a permission-filtered `actions` array.
 */
export function AdminBulkActions({
  selectedCount,
  onClear,
  actions = [],
  busy = false,
  label,
  clearLabel,
}) {
  const t = useTranslations('admin');

  if (selectedCount <= 0) return null;

  return (
    <div
      role="region"
      aria-label={label || t('bulkActionsLabel')}
      className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface-elevated px-3 py-2"
    >
      <p
        className="text-sm font-medium text-text-primary"
        aria-live="polite"
      >
        {t('bulkSelectedCount', { count: selectedCount })}
      </p>

      <div className="ms-auto flex flex-wrap items-center gap-2">
        {actions.map((action) => (
          <Button
            key={action.key}
            variant={action.variant || 'outline'}
            size="sm"
            leftIcon={action.icon}
            onClick={action.onClick}
            loading={action.loading}
            disabled={busy || action.disabled}
          >
            {action.label}
          </Button>
        ))}

        <Button
          variant="ghost"
          size="sm"
          onClick={onClear}
          disabled={busy}
        >
          {clearLabel || t('bulkClearSelection')}
        </Button>
      </div>
    </div>
  );
}

export default AdminBulkActions;
