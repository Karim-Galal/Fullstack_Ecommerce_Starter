'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { useAuthStore } from '@/stores/authStore';
import { Icon } from '@/components/icons';
import { usePersistentBoolean } from '@/hooks/usePersistentBoolean';
import {
  adminNavItems,
  stripLocale,
  withLocale,
} from './adminNavItems';

const DESKTOP_COLLAPSED_KEY = 'admin-sidebar-collapsed';

export function AdminSidebar({ mobileOpen, onMobileClose, isMobile }) {
  const pathname = usePathname();
  const locale = useLocale();
  const tNav = useTranslations('navigation');
  const tAdmin = useTranslations('admin');

  const { user, hasPermission } = useAuthStore();

  const [collapsed, setCollapsed] = usePersistentBoolean(
    DESKTOP_COLLAPSED_KEY
  );

  const sidebarRef = useRef(null);
  const closeButtonRef = useRef(null);

  const isRtl = locale === 'ar';
  const normalizedPath = stripLocale(pathname, locale);

  const isActive = (href) =>
    normalizedPath === href ||
    (href !== '/admin' && normalizedPath.startsWith(`${href}/`));

  const filteredItems = adminNavItems.filter((item) => {
    if (!item.roles.includes(user?.role)) return false;

    if (item.permission && !hasPermission(item.permission)) {
      return false;
    }

    return true;
  });

  useEffect(() => {
    if (isMobile && mobileOpen) {
      closeButtonRef.current?.focus();
    }
  }, [isMobile, mobileOpen]);

  const trapFocus = (event) => {
    if (!isMobile || !mobileOpen || event.key !== 'Tab') return;

    const focusableElements = Array.from(
      sidebarRef.current?.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      ) || []
    ).filter((element) => element.getClientRects().length > 0);

    if (focusableElements.length === 0) {
      event.preventDefault();
      return;
    }

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault();
      lastElement.focus();
    } else if (
      !event.shiftKey &&
      document.activeElement === lastElement
    ) {
      event.preventDefault();
      firstElement.focus();
    }
  };

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          onClick={onMobileClose}
          aria-label={tNav('closeMenu')}
          className="fixed inset-0 z-(--z-modal-backdrop) bg-black/45 backdrop-blur-[2px] md:hidden"
        />
      )}

      <aside
        ref={sidebarRef}
        id="admin-sidebar"
        onKeyDown={trapFocus}
        role={isMobile ? 'dialog' : undefined}
        aria-modal={isMobile && mobileOpen ? 'true' : undefined}
        aria-hidden={isMobile && !mobileOpen ? true : undefined}
        inert={isMobile && !mobileOpen ? true : undefined}
        aria-label={tNav('mainNavigation')}
        className={`fixed inset-y-0 inset-s-0 z-(--z-modal) flex w-64 max-w-[85vw] flex-col border-e border-border bg-surface shadow-2xl
                    transition-transform duration-300 ease-out md:transition-[width] md:duration-300 md:ease-in-out
                    md:sticky md:top-0 md:h-screen md:self-start md:z-auto md:translate-x-0 md:shadow-none
                    ${
          collapsed ? 'md:w-20' : 'md:w-64'
        } ${
          mobileOpen
            ? 'translate-x-0'
            : isRtl
              ? 'translate-x-full'
              : '-translate-x-full'
        }`}
      >
        {/* Sidebar header */}
        <div
          className={`flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border px-4 ${
            collapsed ? 'md:justify-center md:px-0' : ''
          }`}
        >
          <span
            className={`min-w-0 truncate font-bold text-xl text-text-primary ${
              collapsed ? 'md:hidden' : ''
            }`}
          >
            {tAdmin('adminPanel')}
          </span>

          <div className="flex shrink-0 items-center gap-1">
            {/* Mobile close button */}
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onMobileClose}
              aria-label={tNav('closeMenu')}
              className="flex size-10 items-center justify-center rounded-lg text-text-tertiary transition-colors hover:bg-surface-hover hover:text-primary md:hidden"
            >
              <Icon name="close" size="md" />
            </button>

            {/* Desktop collapse button */}
            <button
              type="button"
              onClick={() => setCollapsed((current) => !current)}
              className="hidden rounded-lg p-2 text-text-tertiary transition-colors hover:bg-surface-hover hover:text-primary md:inline-flex"
              aria-label={
                collapsed
                  ? tAdmin('expandSidebar')
                  : tAdmin('collapseSidebar')
              }
              aria-pressed={collapsed}
              aria-controls="admin-sidebar"
            >
              <Icon
                name={
                  collapsed
                    ? isRtl
                      ? 'chevronLeft'
                      : 'chevronRight'
                    : isRtl
                      ? 'chevronRight'
                      : 'chevronLeft'
                }
                size="md"
              />
            </button>
          </div>
        </div>

        {/* Navigation */}
        <nav
          className="min-h-0 flex-1 space-y-1 overflow-y-auto p-4"
          aria-label={tNav('mainNavigation')}
        >
          {filteredItems.map((item) => {
            const active = isActive(item.href);

            return (
              <Link
                key={item.href}
                href={withLocale(locale, item.href)}
                onClick={onMobileClose}
                title={
                  !isMobile && collapsed ? tAdmin(item.label) : undefined
                }
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${
                  collapsed ? 'md:justify-center md:px-2' : ''
                } ${
                  active
                    ? 'bg-primary/10 text-primary'
                    : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon
                  name={item.icon}
                  size="md"
                  className="flex-shrink-0"
                  aria-hidden="true"
                />

                {(!collapsed || isMobile) && (
                  <span className="truncate">
                    {tAdmin(item.label)}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Sidebar footer */}
        <div className="border-t border-border p-4">
          <div
            className={`flex items-center gap-3 px-3 py-2 ${
              collapsed && !isMobile
                ? 'md:justify-center md:px-0'
                : ''
            }`}
          >
            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
              <span className="text-sm font-medium text-primary">
                AD
              </span>
            </div>

            {(!collapsed || isMobile) && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-text-primary">
                  {user?.name || '—'}
                </p>

                <p className="truncate text-xs text-text-tertiary">
                  {user?.role === 'master_admin'
                    ? tAdmin('roleMasterAdmin')
                    : tAdmin('roleStaff')}
                </p>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
