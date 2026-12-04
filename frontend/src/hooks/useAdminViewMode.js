'use client';

import { useState, useSyncExternalStore } from 'react';

const MOBILE_MEDIA_QUERY = '(max-width: 47.999rem)';

function subscribeToMobileQuery(callback) {
  const mediaQuery = window.matchMedia(MOBILE_MEDIA_QUERY);
  mediaQuery.addEventListener('change', callback);

  return () => mediaQuery.removeEventListener('change', callback);
}

function getMobileSnapshot() {
  return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
}

function getMobileServerSnapshot() {
  return false;
}

/**
 * Cards / Table preference shared by admin listings.
 *
 * The default follows the viewport (cards on mobile, table on desktop), while
 * an explicit user choice overrides it until the page is left. Reading the
 * media query through `useSyncExternalStore` keeps server rendering stable.
 */
export function useAdminViewMode() {
  const isMobile = useSyncExternalStore(
    subscribeToMobileQuery,
    getMobileSnapshot,
    getMobileServerSnapshot
  );
  const [viewMode, setViewMode] = useState(null);

  return {
    view: viewMode || (isMobile ? 'cards' : 'table'),
    setView: setViewMode,
    isMobile,
  };
}
