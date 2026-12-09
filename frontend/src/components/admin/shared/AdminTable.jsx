'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { TableSkeleton } from '@/components/ui/skeletons/TableSkeleton';

// Clicks on these elements keep their own behavior and must not toggle the
// surrounding row/card selection.
const INTERACTIVE_TARGET_SELECTOR = [
  'a',
  'button',
  'input',
  'select',
  'textarea',
  'label',
  'summary',
  '[role="button"]',
  '[role="checkbox"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[role="menuitemcheckbox"]',
  '[role="menuitemradio"]',
  '[role="switch"]',
  '[contenteditable="true"]',
].join(', ');

function isInteractiveTarget(target) {
  return Boolean(target?.closest?.(INTERACTIVE_TARGET_SELECTOR));
}

const statusVariants = {
  pending: 'warning',
  unpaid: 'warning',
  confirmed: 'info',
  processing: 'info',
  shipped: 'primary',
  delivered: 'success',
  approved: 'success',
  accepted: 'success',
  active: 'success',
  paid: 'success',
  issued: 'success',
  inactive: 'default',
  rejected: 'destructive',
  cancelled: 'destructive',
  refunded: 'destructive',
  failed: 'destructive',
  expired: 'destructive',
  revoked: 'destructive',
  master_admin: 'primary',
  staff: 'info',
  customer: 'default',
};

export function AdminStatusBadge({ status, label }) {
  return (
    <Badge variant={statusVariants[status] || 'default'} size="sm" dot>
      {label || status}
    </Badge>
  );
}

function SelectionCheckbox({
  checked,
  indeterminate = false,
  onChange,
  label,
  className = '',
}) {
  const inputRef = useRef(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  return (
    <input
      ref={inputRef}
      type="checkbox"
      checked={checked}
      onChange={onChange}
      aria-label={label}
      className={`h-4 w-4 rounded border-border text-primary focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-surface ${className}`}
    />
  );
}

/**
 * Responsive admin table. Desktop renders a real table, mobile renders compact
 * cards instead of a horizontally scrolling table.
 */
export function AdminTable({
  columns,
  items,
  getRowKey = (item) => item.id,
  getRowHref,
  renderCard,
  actions,
  actionsLabel,
  view = 'auto',
  minWidthClassName = 'min-w-[48rem]',
  selectable = false,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  isAllSelected = false,
  isIndeterminate = false,
  selectAllLabel,
  selectRowLabel,
  getSelectionLabel,
  rowSelectionActive = false,
}) {
  const renderCell = (column, item) =>
    column.render ? column.render(item) : item?.[column.key] ?? '—';
  const rowSelectionLabel = (item) =>
    getSelectionLabel
      ? getSelectionLabel(item)
      : String(getRowKey(item));

  const canToggleRow = selectable && rowSelectionActive;

  const handleRowClick = (event, item) => {
    if (!canToggleRow || event.defaultPrevented) return;
    if (isInteractiveTarget(event.target)) return;

    onToggleSelect?.(getRowKey(item));
  };

  const tableVisibility =
    view === 'cards' ? 'hidden' : view === 'table' ? '' : 'hidden md:block';
  const cardsVisibility =
    view === 'table' ? 'hidden' : view === 'cards' ? '' : 'md:hidden';
  const cardsLayout =
    view === 'cards'
      ? 'grid gap-3 sm:grid-cols-2 xl:grid-cols-3'
      : 'space-y-3';

  return (
    <>
      <div
        className={`${tableVisibility} overflow-hidden rounded-xl border border-border bg-surface`}
      >
        <div className="overflow-x-auto">
          <table className={`m-0 w-full text-sm ${minWidthClassName}`}>
            <thead className="border-b border-border bg-surface-elevated">
              <tr>
                {selectable && (
                  <th
                    scope="col"
                    className="w-10 bg-surface-elevated px-3 py-3 text-start"
                  >
                    <SelectionCheckbox
                      checked={isAllSelected}
                      indeterminate={isIndeterminate}
                      onChange={() => onToggleSelectAll?.()}
                      label={selectAllLabel}
                    />
                  </th>
                )}
                {columns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    className={`whitespace-nowrap bg-surface-elevated px-4 py-3 text-start text-xs font-medium uppercase tracking-wide text-text-secondary ${
                      column.headerClassName || ''
                    }`}
                  >
                    {column.label}
                  </th>
                ))}
                {actions && (
                  <th
                    scope="col"
                    className="sticky inset-e-0 z-10 whitespace-nowrap border-s border-border bg-surface-elevated px-4 py-3 text-end"
                  >
                    <span className="sr-only">{actionsLabel}</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((item) => {
                const href = getRowHref?.(item);
                const isSelected = Boolean(
                  selectedIds?.has(getRowKey(item))
                );

                return (
                  <tr
                    key={getRowKey(item)}
                    onClick={
                      canToggleRow
                        ? (event) => handleRowClick(event, item)
                        : undefined
                    }
                    className={`group transition-colors ${
                      canToggleRow ? 'cursor-pointer' : ''
                    } ${
                      isSelected ? 'bg-primary/5' : ''
                    } hover:bg-surface-hover`}
                  >
                    {selectable && (
                      <td className="px-3 py-3 align-top">
                        <SelectionCheckbox
                          checked={Boolean(
                            selectedIds?.has(getRowKey(item))
                          )}
                          onChange={() => onToggleSelect?.(getRowKey(item))}
                          label={`${selectRowLabel || selectAllLabel}: ${rowSelectionLabel(item)}`}
                        />
                      </td>
                    )}
                    {columns.map((column, index) => (
                      <td
                        key={column.key}
                        className={`px-4 py-3 align-top text-text-secondary ${
                          column.cellClassName || ''
                        }`}
                      >
                        {index === 0 && href ? (
                          <Link href={href} className="block cursor-pointer">
                            {renderCell(column, item)}
                          </Link>
                        ) : (
                          renderCell(column, item)
                        )}
                      </td>
                    ))}
                    {actions && (
                      <td
                        className={`sticky inset-e-0 z-10 border-s border-border px-4 py-3 text-end align-top ${
                          isSelected ? 'bg-surface-sunken' : 'bg-surface'
                        }`}
                      >
                        {actions(item)}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <ul className={`${cardsLayout} ${cardsVisibility}`}>
        {items.map((item) => {
          const href = getRowHref?.(item);
          const isSelected = Boolean(selectedIds?.has(getRowKey(item)));

          return (
            <li
              key={getRowKey(item)}
              onClick={
                canToggleRow
                  ? (event) => handleRowClick(event, item)
                  : undefined
              }
              className={`rounded-xl border p-4 transition-colors ${
                isSelected
                  ? 'border-primary/40 bg-primary/5'
                  : 'border-border bg-surface'
              } ${canToggleRow ? 'cursor-pointer hover:bg-surface-hover' : ''}`}
            >
              {selectable && (
                <div className="mb-3 flex items-center">
                  <SelectionCheckbox
                    checked={Boolean(selectedIds?.has(getRowKey(item)))}
                    onChange={() => onToggleSelect?.(getRowKey(item))}
                    label={`${selectRowLabel || selectAllLabel}: ${rowSelectionLabel(item)}`}
                  />
                </div>
              )}

              {renderCard ? (
                renderCard(item)
              ) : (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 font-medium text-text-primary">
                      {renderCell(columns[0], item)}
                    </div>
                  </div>
                  <dl className="mt-3 space-y-1.5 text-sm">
                    {columns.slice(1).map((column) => (
                      <div
                        key={column.key}
                        className="flex items-start justify-between gap-3"
                      >
                        <dt className="text-text-tertiary">{column.label}</dt>
                        <dd className="text-end text-text-secondary">
                          {renderCell(column, item)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </>
              )}

              {(href || actions) && (
                <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
                  {href && !actions && (
                    <Link
                      href={href}
                      className="text-sm font-medium text-primary hover:underline"
                    >
                      {actionsLabel}
                    </Link>
                  )}
                  {actions?.(item)}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function AdminTableSkeleton({ columns = 5, rows = 6, view = 'auto' }) {
  const tableVisibility =
    view === 'cards' ? 'hidden' : view === 'table' ? '' : 'hidden md:block';
  const cardsVisibility =
    view === 'table' ? 'hidden' : view === 'cards' ? '' : 'md:hidden';
  const cardsLayout =
    view === 'cards'
      ? 'grid gap-3 sm:grid-cols-2 xl:grid-cols-3'
      : 'space-y-3';

  return (
    <div aria-hidden="true">
      <div className={tableVisibility}>
        <TableSkeleton rows={rows} columns={columns} />
      </div>
      <div className={`${cardsLayout} ${cardsVisibility}`}>
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="rounded-xl border border-border bg-surface p-4"
          >
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="mt-3 h-3 w-1/3" />
            <Skeleton className="mt-2 h-3 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}
