'use client';

import { Skeleton } from '../Skeleton';

export function ProductDetailSkeleton({ className = '' }) {
  return (
    <div aria-hidden="true" className={`space-y-8 ${className}`}>
      <Skeleton className="h-3 w-56" />

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="space-y-4">
          <Skeleton
            variant="rectangular"
            className="aspect-square w-full rounded-2xl"
          />
          <div className="grid grid-cols-4 gap-3">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton
                key={index}
                variant="rectangular"
                className="aspect-square w-full rounded-xl"
              />
            ))}
          </div>
        </div>

        <div className="space-y-5">
          <Skeleton className="h-4 w-28" />
          <div className="space-y-3">
            <Skeleton className="h-9 w-4/5" />
            <Skeleton className="h-9 w-3/5" />
          </div>
          <Skeleton className="h-7 w-36" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
          </div>
          <div className="flex gap-3 pt-2">
            <Skeleton
              variant="rectangular"
              className="h-12 w-32 rounded-full"
            />
            <Skeleton
              variant="rectangular"
              className="h-12 flex-1 rounded-full"
            />
          </div>
          <Skeleton
            variant="rectangular"
            className="mt-6 h-28 w-full rounded-2xl"
          />
        </div>
      </div>

      <div className="space-y-4 border-t border-border pt-8">
        <Skeleton className="h-6 w-40" />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton
              key={index}
              variant="rectangular"
              className="aspect-[4/5] w-full rounded-xl"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
