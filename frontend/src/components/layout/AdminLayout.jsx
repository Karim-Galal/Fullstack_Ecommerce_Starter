'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { AdminSidebar } from './admin/layout/AdminSidebar';
import { AdminHeader } from './admin/layout/AdminHeader';

export { AdminSidebar, AdminHeader };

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

function useIsMobile() {
  return useSyncExternalStore(
    subscribeToMobileQuery,
    getMobileSnapshot,
    getMobileServerSnapshot
  );
}

export function AdminLayout({ children }) {
  const isMobile = useIsMobile();

  const [mobileOpen, setMobileOpen] = useState(false);

  const mobileToggleRef = useRef(null);

  const closeMobileNav = useCallback(() => {
    setMobileOpen(false);

    if (isMobile) {
      window.requestAnimationFrame(() => {
        mobileToggleRef.current?.focus();
      });
    }
  }, [isMobile]);

  useEffect(() => {
    const desktopQuery = window.matchMedia('(min-width: 48rem)');

    const closeOnDesktop = (event) => {
      if (event.matches) {
        setMobileOpen(false);
      }
    };

    desktopQuery.addEventListener('change', closeOnDesktop);

    return () => {
      desktopQuery.removeEventListener('change', closeOnDesktop);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return undefined;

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
  }, [mobileOpen, closeMobileNav]);

  return (
    <div className="flex min-h-screen bg-surface-sunken">
      <AdminSidebar
        mobileOpen={mobileOpen}
        onMobileClose={closeMobileNav}
        isMobile={isMobile}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AdminHeader
          mobileNavOpen={mobileOpen}
          mobileToggleRef={mobileToggleRef}
          onToggleMobileNav={() =>
            mobileOpen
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
