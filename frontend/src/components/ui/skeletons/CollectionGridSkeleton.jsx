'use client';

import { Skeleton } from '../Skeleton';

export function CollectionGridSkeleton({
  count = 6,
  className = '',
  gridClassName = 'grid gap-6 md:grid-cols-2 lg:grid-cols-3',
}) {
  return (
    <div aria-hidden="true" className={`${gridClassName} ${className}`}>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="overflow-hidden rounded-2xl border border-border bg-surface-elevated"
        >
          <Skeleton
            variant="rectangular"
            className="aspect-[16/10] w-full rounded-none"
          />
          <div className="space-y-3 p-5">
            <Skeleton className="h-5 w-2/3" />
            <div className="space-y-2">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-5/6" />
            </div>
            <div className="flex items-center justify-between gap-4 pt-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-4 w-24" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
