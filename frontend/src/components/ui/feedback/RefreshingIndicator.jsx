'use client';

import { LoadingSpinner } from '@/components/ui/Skeleton';

/**
 * Compact inline status shown while cached data stays visible during a
 * background refresh. Announced politely for assistive technology.
 */
export function RefreshingIndicator({
  label,
  className = '',
  spinnerSize = 'sm',
}) {
  if (!label) return null;

  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary ${className}`}
    >
      <LoadingSpinner
        size={spinnerSize}
        aria-label={label}
        className="shrink-0"
      />
      <span>{label}</span>
    </span>
  );
}

export default RefreshingIndicator;
