'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Icon } from '@/components/icons';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { AdminUserMenu } from './AdminUserMenu';
import {
  adminNavItems,
  stripLocale,
  withLocale,
} from './adminNavItems';

export function AdminHeader({
  mobileNavOpen,
  mobileToggleRef,
  onToggleMobileNav,
}) {
  const locale = useLocale();
  const pathname = usePathname();

  const tNav = useTranslations('navigation');
  const tAdmin = useTranslations('admin');

  const normalizedPath = stripLocale(pathname, locale);
  const currentItem = adminNavItems.find(
    (item) =>
      normalizedPath === item.href ||
      (item.href !== '/admin' && normalizedPath.startsWith(`${item.href}/`))
  );
  const contextLabel = currentItem ? tAdmin(currentItem.label) : null;

  return (
    <header className="sticky top-0 z-(--z-sticky) h-16 border-b border-border">
      {/*
        The blurred backdrop lives on an absolutely positioned sibling instead
        of the header itself. A backdrop-filter on the header would become the
        containing block for its fixed-position descendants (the language
        dropdown), which offsets them by the desktop sidebar width and pushes
        the menu outside the viewport in LTR.
      */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-surface/95 backdrop-blur-sm"
      />

      <div className="shell flex h-full items-center justify-between">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          {/* Mobile navigation toggle */}
          <button
            ref={mobileToggleRef}
            type="button"
            onClick={onToggleMobileNav}
            className="shrink-0 rounded-lg p-2 text-text-secondary transition-colors hover:bg-surface-hover hover:text-primary md:hidden"
            aria-label={
              mobileNavOpen
                ? tNav('closeMenu')
                : tNav('openMenu')
            }
            aria-expanded={mobileNavOpen}
            aria-controls="admin-sidebar"
          >
            <Icon
              name={mobileNavOpen ? 'close' : 'menu'}
              size="md"
            />
          </button>

          {contextLabel && (
            <>
              <span
                aria-hidden="true"
                className="hidden h-5 w-px shrink-0 bg-border md:block"
              />
              <span className="hidden min-w-0 truncate text-sm font-medium text-text-secondary md:block">
                {contextLabel}
              </span>
            </>
          )}
        </div>

        {/* Header actions */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Link
            href={withLocale(locale, '/')}
            className="hidden rounded-lg px-3 py-1.5 text-sm text-text-secondary transition-colors hover:bg-surface-hover hover:text-primary sm:block"
            target="_blank"
            rel="noopener noreferrer"
          >
            {tNav('shop')}
          </Link>

          <ThemeToggle />
          <LanguageSwitcher />

          {/* User menu */}
          <AdminUserMenu />
        </div>
      </div>
    </header>
  );
}
