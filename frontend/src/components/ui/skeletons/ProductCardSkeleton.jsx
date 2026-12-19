'use client';

import { Skeleton } from '../Skeleton';

export function ProductCardSkeleton({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-sm ${className}`}
    >
      <div className="relative overflow-hidden rounded-lg bg-surface-sunken">
        <Skeleton
          variant="rectangular"
          className="aspect-[4/3] w-full rounded-none"
        />
      </div>

      <div className="flex flex-1 flex-col px-3 pb-3 pt-1 sm:px-4 sm:pb-4">
        <div className="flex flex-1 flex-col gap-2">
          <div className="min-h-12 space-y-2">
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-3/5" />
          </div>
          <Skeleton className="h-5 w-24" />
        </div>

        <div className="mt-4 flex items-center gap-2 border-t border-border/70 pt-3">
          <Skeleton variant="circular" className="size-1.5 shrink-0" />
          <Skeleton className="h-3 w-20" />
        </div>

        <Skeleton
          variant="rectangular"
          className="mt-3 h-11 w-full rounded-lg"
        />
      </div>
    </div>
  );
}
