'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useSyncExternalStore,
} from 'react';
import { AdminSidebar } from './admin/layout/AdminSidebar';
import { AdminHeader } from './admin/layout/AdminHeader';
import { usePersistentBoolean } from '@/hooks/usePersistentBoolean';

export { AdminSidebar, AdminHeader };

const MOBILE_MEDIA_QUERY = '(max-width: 47.999rem)';
const MOBILE_DRAWER_KEY = 'admin-mobile-drawer-open';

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

function useIsMobile() {
  return useSyncExternalStore(
    subscribeToMobileQuery,
    getMobileSnapshot,
    getMobileServerSnapshot
  );
}

export function AdminLayout({ children }) {
  const isMobile = useIsMobile();

  const [mobileOpen, setMobileOpen] = usePersistentBoolean(MOBILE_DRAWER_KEY);

  // The stored mobile preference must not open a drawer on desktop. Keeping
  // the raw preference untouched also means resizing never overwrites it.
  const drawerOpen = isMobile && mobileOpen;

  const mobileToggleRef = useRef(null);

  const closeMobileNav = useCallback(() => {
    setMobileOpen(false);

    if (isMobile) {
      window.requestAnimationFrame(() => {
        mobileToggleRef.current?.focus();
      });
    }
  }, [isMobile, setMobileOpen]);

  useEffect(() => {
    if (!drawerOpen) return undefined;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        closeMobileNav();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [drawerOpen, closeMobileNav]);

  return (
    <div className="flex min-h-screen bg-surface-sunken">
      <AdminSidebar
        mobileOpen={drawerOpen}
        onMobileClose={closeMobileNav}
        isMobile={isMobile}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AdminHeader
          mobileNavOpen={drawerOpen}
          mobileToggleRef={mobileToggleRef}
          onToggleMobileNav={() =>
            drawerOpen
              ? closeMobileNav()
              : setMobileOpen(true)
          }
        />

        <main className="flex-1 p-6 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
