// Add an item only after its localized admin page exists. Backend policies
// remain authoritative; permissions here only hide links the user cannot use.
export const adminNavItems = [
  {
    href: '/admin',
    label: 'dashboard',
    icon: 'grid',
    roles: ['master_admin', 'staff'],
  },
  {
    href: '/admin/products',
    label: 'products',
    icon: 'products',
    permission: 'products.view',
    roles: ['master_admin', 'staff'],
  },
  {
    href: '/admin/categories',
    label: 'categories',
    icon: 'list',
    permission: 'categories.view',
    roles: ['master_admin', 'staff'],
  },
  {
    href: '/admin/collections',
    label: 'collections',
    icon: 'layers',
    permission: 'collections.view',
    roles: ['master_admin', 'staff'],
  },
  {
    href: '/admin/orders',
    label: 'orders',
    icon: 'orders',
    permission: 'orders.view',
    roles: ['master_admin', 'staff'],
  },
  {
    href: '/admin/payments',
    label: 'payments',
    icon: 'payment',
    permission: 'payments.view',
    roles: ['master_admin', 'staff'],
  },
  {
    href: '/admin/invoices',
    label: 'invoices',
    icon: 'documents',
    permission: 'invoices.view',
    roles: ['master_admin', 'staff'],
  },
  {
    href: '/admin/coupons',
    label: 'coupons',
    icon: 'discount',
    permission: 'coupons.view',
    roles: ['master_admin', 'staff'],
  },
  {
    href: '/admin/offers',
    label: 'offers',
    icon: 'offer',
    permission: 'offers.view',
    roles: ['master_admin', 'staff'],
  },
  {
    href: '/admin/reviews',
    label: 'reviews',
    icon: 'star',
    permission: 'reviews.view',
    roles: ['master_admin', 'staff'],
  },
  {
    href: '/admin/shipping-methods',
    label: 'shippingMethods',
    icon: 'shipping',
    permission: 'shipping_methods.view',
    roles: ['master_admin', 'staff'],
  },
  {
    href: '/admin/users',
    label: 'users',
    icon: 'users',
    permission: 'users.view',
    roles: ['master_admin', 'staff'],
  },
  {
    href: '/admin/invitations',
    label: 'invitations',
    icon: 'email',
    roles: ['master_admin'],
  },
  {
    href: '/admin/trash',
    label: 'trash',
    icon: 'delete',
    roles: ['master_admin', 'staff'],
  },
];

export function stripLocale(pathname, locale) {
  const localePrefix = `/${locale}`;

  if (pathname === localePrefix) return '/';

  if (pathname.startsWith(`${localePrefix}/`)) {
    return pathname.slice(localePrefix.length);
  }

  return pathname;
}

export function withLocale(locale, href) {
  return `/${locale}${href === '/' ? '' : href}`;
}
