'use client';

import { Skeleton } from '../Skeleton';

export function AddressGridSkeleton({
  count = 3,
  className = '',
  gridClassName = 'grid gap-5 md:grid-cols-2',
}) {
  return (
    <div aria-hidden="true" className={`${gridClassName} ${className}`}>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-border bg-surface-elevated p-6"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
          <div className="mt-5 space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
            <Skeleton className="h-3 w-2/3" />
          </div>
          <div className="mt-6 flex gap-2 border-t border-border pt-4">
            <Skeleton
              variant="rectangular"
              className="h-9 flex-1 rounded-full"
            />
            <Skeleton
              variant="rectangular"
              className="h-9 flex-1 rounded-full"
            />
          </div>
        </div>
      ))}
    </div>
  );
}
