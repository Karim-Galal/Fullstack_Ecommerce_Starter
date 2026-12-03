'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Icon } from '@/components/icons';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { AdminUserMenu } from './AdminUserMenu';
import { stripLocale, withLocale } from './adminNavItems';

export function AdminHeader({
  mobileNavOpen,
  mobileToggleRef,
  onToggleMobileNav,
}) {
  const pathname = usePathname();
  const locale = useLocale();

  const tNav = useTranslations('navigation');
  const tAdmin = useTranslations('admin');

  const normalizedPath = stripLocale(pathname, locale);

  const breadcrumbLabels = {
    // admin: 'adminPanel',
    products: 'products',
    categories: 'categories',
    collections: 'collections',
    orders: 'orders',
    payments: 'payments',
    invoices: 'invoices',
    coupons: 'coupons',
    offers: 'offers',
    reviews: 'reviews',
    users: 'users',
    invitations: 'invitations',
    'shipping-methods': 'shippingMethods',
    trash: 'trash',
    new: 'create',
    edit: 'edit',
  };

  const detailSegments = {
    detail: 'view',
  };

  const breadcrumbs = normalizedPath
  .split('/')
  .filter(Boolean)
  .filter((segment, index) => !(index === 0 && segment === 'admin'))
  .map((segment, index, segments) => {
    const isLast = index === segments.length - 1;

    const translationKey =
      breadcrumbLabels[segment] || detailSegments[segment];

    return {
      key: segments.slice(0, index + 1).join('/'),
      label: translationKey
        ? tAdmin(translationKey)
        : segment
            .charAt(0)
            .toUpperCase() + segment.slice(1).replace(/-/g, ' '),
      isLast,
    };
  });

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

          {/* Breadcrumbs */}
          <nav
            className="min-w-0 overflow-hidden"
            aria-label={tAdmin('breadcrumb')}
          >
            <ol className="flex items-center gap-2">
              {breadcrumbs.map((crumb, index) => (
                <li
                  key={crumb.key}
                  className="flex items-center gap-2"
                >
                  {index > 0 && (
                    <Icon
                      name="chevronRight"
                      size="xs"
                      className="text-text-tertiary rtl:rotate-180"
                      aria-hidden="true"
                    />
                  )}

                  {crumb.isLast ? (
                    <span className="truncate font-medium text-text-primary">
                      {crumb.label}
                    </span>
                  ) : (
                    <span className="truncate text-sm text-text-secondary">
                      {crumb.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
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
