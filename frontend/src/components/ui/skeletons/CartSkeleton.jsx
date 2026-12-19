'use client';

import { Skeleton } from '../Skeleton';

export function CartSkeleton({ count = 2, className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10 ${className}`}
    >
      <div className="space-y-4">
        {Array.from({ length: count }, (_, index) => (
          <div
            key={index}
            className="flex gap-4 rounded-2xl border border-border bg-surface-elevated p-4 sm:gap-5"
          >
            <Skeleton
              variant="rectangular"
              className="size-24 shrink-0 rounded-xl sm:size-28"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="w-full space-y-2">
                  <Skeleton className="h-4 w-3/5" />
                  <Skeleton className="h-3 w-20" />
                </div>
                <Skeleton className="h-3 w-16 shrink-0" />
              </div>
              <div className="mt-auto flex items-center justify-between gap-3">
                <Skeleton
                  variant="rectangular"
                  className="h-9 w-28 rounded-full"
                />
                <Skeleton className="h-4 w-20" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="h-fit rounded-2xl border border-border bg-surface-elevated p-6">
        <Skeleton className="h-5 w-32" />
        <div className="mt-5 space-y-3">
          <div className="flex justify-between gap-4">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-24" />
          </div>
          <div className="flex justify-between gap-4">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-28" />
          </div>
        </div>
        <div className="mt-5 flex justify-between gap-4 border-t border-border pt-5">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-6 w-28" />
        </div>
        <Skeleton
          variant="rectangular"
          className="mt-6 h-12 w-full rounded-full"
        />
        <Skeleton
          variant="rectangular"
          className="mt-3 h-10 w-full rounded-full"
        />
      </div>
    </div>
  );
}
