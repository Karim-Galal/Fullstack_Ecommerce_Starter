'use client';

import { Fragment, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/icons';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/actions/IconButton';

// Keep in sync with the `.animate-toolbar-out` duration in animations.css.
const TOOLBAR_EXIT_MS = 160;

/**
 * Floating bulk-action toolbar shown while rows are selected.
 *
 * The component owns its own presence so it can play an exit animation after
 * the selection is cleared. Parents still decide which actions are visible and
 * supply permission-filtered handlers; the toolbar has no resource knowledge.
 */
export function AdminBulkActions({
  selectedCount = 0,
  onClear,
  actions = [],
  busy = false,
  label,
  clearLabel,
}) {
  const t = useTranslations('admin');
  const [isPresent, setIsPresent] = useState(selectedCount > 0);
  const isClosing = isPresent && selectedCount <= 0;

  useEffect(() => {
    if (selectedCount > 0) {
      // Presence must outlive `selectedCount` so the exit animation can finish.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsPresent(true);
      return undefined;
    }

    if (!isPresent) return undefined;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const timeout = window.setTimeout(
      () => setIsPresent(false),
      prefersReducedMotion ? 0 : TOOLBAR_EXIT_MS
    );

    return () => window.clearTimeout(timeout);
  }, [selectedCount, isPresent]);

  if (!isPresent) return null;

  const clearLabelText = clearLabel || t('bulkClearSelection');

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-(--z-fixed) flex justify-center px-4">
      <div
        role="region"
        aria-label={label || t('bulkActionsLabel')}
        className={`flex w-full max-w-2xl items-center gap-2 rounded-2xl border border-border bg-surface-elevated px-3 py-2 shadow-xl ring-1 ring-black/5 ${
          isClosing
            ? 'animate-toolbar-out pointer-events-none'
            : 'animate-toolbar-in pointer-events-auto'
        } motion-reduce:animate-none`}
      >
        <p
          className="flex min-w-0 shrink-0 items-center whitespace-nowrap"
          aria-live="polite"
        >
          <span
            aria-hidden="true"
            className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary sm:hidden"
          >
            {selectedCount}
            <Icon name="check" size="xs" />
          </span>
          <span
            aria-hidden="true"
            className="hidden whitespace-nowrap text-sm font-medium text-text-primary sm:inline"
          >
            {t('bulkSelectedCount', { count: selectedCount })}
          </span>
          <span className="sr-only">
            {t('bulkSelectedCount', { count: selectedCount })}
          </span>
        </p>

        <div className="ms-auto flex shrink-0 items-center gap-1.5">
          {actions.map((action, index) => {
            const previousAction = actions[index - 1];
            const startsDestructiveGroup =
              action.variant === 'destructive' &&
              (!previousAction || previousAction.variant !== 'destructive');

            return (
              <Fragment key={action.key}>
                {startsDestructiveGroup && (
                  <span
                    aria-hidden="true"
                    className="mx-0.5 h-6 w-px shrink-0 bg-border"
                  />
                )}
                <Button
                  variant={action.variant || 'outline'}
                  size="sm"
                  leftIcon={action.icon}
                  onClick={action.onClick}
                  loading={action.loading}
                  disabled={busy || action.disabled}
                  aria-label={action.label}
                  title={action.label}
                  className="shrink-0 whitespace-nowrap"
                >
                  <span className="hidden whitespace-nowrap sm:inline">
                    {action.compactLabel || action.label}
                  </span>
                </Button>
              </Fragment>
            );
          })}

          <IconButton
            name="close"
            size="sm"
            onClick={onClear}
            disabled={busy}
            label={clearLabelText}
            title={clearLabelText}
            className="shrink-0"
          />
        </div>
      </div>
    </div>
  );
}

export default AdminBulkActions;
