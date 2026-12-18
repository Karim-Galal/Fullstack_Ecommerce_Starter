import { api } from './api';

export const reviewService = {
  async list(productId, page = 1, { signal } = {}) {
    const params = new URLSearchParams({ page: page.toString() });
    if (productId) params.set('product_id', productId);
    return api(`/reviews?${params.toString()}`, { signal });
  },

  async myReviews(page = 1, { signal } = {}) {
    return api(`/reviews/mine?page=${page}`, { signal });
  },

  async get(reviewId, { signal } = {}) {
    return api(`/reviews/${reviewId}`, { signal });
  },

  async create(data, { signal } = {}) {
    return api('/reviews', {
      method: 'POST',
      body: JSON.stringify(data),
      signal,
    });
  },

  async update(reviewId, data, { signal } = {}) {
    return api(`/reviews/${reviewId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
      signal,
    });
  },

  async delete(reviewId, { signal } = {}) {
    return api(`/reviews/${reviewId}`, { method: 'DELETE', signal });
  },
};

export const wishlistService = {
  async get({ signal } = {}) {
    return api('/wishlist', { signal });
  },

  async add(productId, { signal } = {}) {
    return api('/wishlist', {
      method: 'POST',
      body: JSON.stringify({ product_id: productId }),
      signal,
    });
  },

  async remove(productId, { signal } = {}) {
    return api(`/wishlist/${productId}`, { method: 'DELETE', signal });
  },
};

export const addressService = {
  async list({ signal } = {}) {
    return api('/addresses', { signal });
  },

  async get(addressId, { signal } = {}) {
    return api(`/addresses/${addressId}`, { signal });
  },

  async create(data, { signal } = {}) {
    return api('/addresses', {
      method: 'POST',
      body: JSON.stringify(data),
      signal,
    });
  },

  async update(addressId, data, { signal } = {}) {
    return api(`/addresses/${addressId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
      signal,
    });
  },

  async delete(addressId, { signal } = {}) {
    return api(`/addresses/${addressId}`, { method: 'DELETE', signal });
  },

  async setDefault(addressId, { signal } = {}) {
    return api(`/addresses/${addressId}/default`, {
      method: 'PATCH',
      signal,
    });
  },
};
