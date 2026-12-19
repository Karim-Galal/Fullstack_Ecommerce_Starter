'use client';

import { Skeleton } from '../Skeleton';

export function CategoryGridSkeleton({
  count = 6,
  className = '',
  gridClassName = 'grid gap-6 sm:grid-cols-2 lg:grid-cols-3',
}) {
  return (
    <div aria-hidden="true" className={`${gridClassName} ${className}`}>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-border bg-surface-elevated p-6"
        >
          <div className="flex items-start justify-between gap-4">
            <Skeleton variant="circular" className="size-12 shrink-0" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <Skeleton className="mt-5 h-5 w-2/3" />
          <div className="mt-3 space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
          </div>
          <Skeleton className="mt-6 h-4 w-24" />
        </div>
      ))}
    </div>
  );
}
