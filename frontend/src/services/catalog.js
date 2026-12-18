import { api } from './api';

function buildQuery(params = {}) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    query.set(key, String(value));
  });

  return query.toString();
}

export const productService = {
  async list(params = {}, { signal } = {}) {
    const filters = typeof params === 'number' ? { page: params } : params;
    const query = buildQuery(filters);

    return api(`/products${query ? `?${query}` : ''}`, { signal });
  },

  async get(identifier, { signal } = {}) {
    return api(`/products/${encodeURIComponent(identifier)}`, { signal });
  },
};

export const categoryService = {
  async list({ signal } = {}) {
    return api('/categories', { signal });
  },
};

export const collectionService = {
  async list(params = {}, { signal } = {}) {
    const filters = typeof params === 'number' ? { page: params } : params;
    const query = buildQuery(filters);

    return api(`/collections${query ? `?${query}` : ''}`, { signal });
  },

  async get(identifier, { signal } = {}) {
    return api(`/collections/${encodeURIComponent(identifier)}`, { signal });
  },
};

export const cartService = {
  async get({ signal } = {}) {
    return api('/cart', { signal });
  },

  async add(productId, quantity, { signal } = {}) {
    return api('/cart/items', {
      method: 'POST',
      body: JSON.stringify({ product_id: productId, quantity }),
      signal,
    });
  },

  async update(itemId, quantity, { signal } = {}) {
    return api(`/cart/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity }),
      signal,
    });
  },

  async remove(itemId, { signal } = {}) {
    return api(`/cart/items/${itemId}`, {
      method: 'DELETE',
      signal,
    });
  },
};

export const shippingMethodService = {
  async list({ signal } = {}) {
    return api('/shipping-methods', { signal });
  },
};
