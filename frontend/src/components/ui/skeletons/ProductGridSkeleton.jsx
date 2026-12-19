'use client';

import { ProductCardSkeleton } from './ProductCardSkeleton';

const DEFAULT_GRID_CLASS =
  'grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';

export function ProductGridSkeleton({
  count = 8,
  className = '',
  gridClassName = '',
}) {
  return (
    <div
      aria-hidden="true"
      className={`${gridClassName || DEFAULT_GRID_CLASS} ${className}`}
    >
      {Array.from({ length: count }, (_, index) => (
        <ProductCardSkeleton key={index} />
      ))}
    </div>
  );
}
