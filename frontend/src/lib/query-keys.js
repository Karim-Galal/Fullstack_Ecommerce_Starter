export const DEFAULT_STALE_TIME = 30 * 1000;
export const CATALOG_STALE_TIME = 5 * 60 * 1000;
export const CATEGORIES_STALE_TIME = 5 * 60 * 1000;

/**
 * Public categories are safe to persist for the browser session. The locale is
 * part of both the key and the persisted payload so localized names can never
 * leak across locales.
 */
export function categoriesPersistConfig(locale) {
  return {
    version: 1,
    ttl: CATEGORIES_STALE_TIME,
    locale,
  };
}

export const queryKeys = {
  publicCategories: (locale) => ['public', 'categories', locale],
  publicProducts: (params = {}) => ['public', 'products', params],
  publicProduct: (identifier) => ['public', 'product', identifier],
  publicRelatedProducts: (params = {}) => [
    'public',
    'product-related',
    params,
  ],
  publicCollections: (params = {}) => ['public', 'collections', params],
  publicCollection: (identifier) => ['public', 'collection', identifier],
  publicShippingMethods: () => ['public', 'shipping-methods'],

  user: (userId, ...parts) => ['user', userId || 'guest', ...parts],
  addresses: (userId) => ['user', userId || 'guest', 'addresses'],
  orders: (userId) => ['user', userId || 'guest', 'orders'],
  tokens: (userId) => ['user', userId || 'guest', 'account-tokens'],
  reviews: (userId, params = {}) => [
    'user',
    userId || 'guest',
    'reviews',
    params,
  ],

  cart: (userId) => ['cart', userId || 'guest'],

  admin: (userId, ...parts) => ['admin', userId || 'guest', ...parts],
  adminList: (userId, resource, params = {}) => [
    'admin',
    userId || 'guest',
    resource,
    'list',
    params,
  ],
  adminDetail: (userId, resource, id) => [
    'admin',
    userId || 'guest',
    resource,
    'detail',
    id,
  ],
  adminCustom: (userId, resource, key, params = null) =>
    params === null
      ? ['admin', userId || 'guest', resource, key]
      : ['admin', userId || 'guest', resource, key, params],
};
