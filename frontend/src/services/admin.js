import { api, csrf } from './api';
import { invalidateQueries, queryKeyStartsWith } from '@/lib/query-cache';

function buildQuery(params = {}) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    if (typeof value === 'boolean') {
      query.set(key, value ? '1' : '0');
      return;
    }
    query.set(key, String(value));
  });

  const queryString = query.toString();

  return queryString ? `?${queryString}` : '';
}

async function request(path, { method = 'GET', body, signal } = {}) {
  if (method !== 'GET') {
    await csrf();
  }

  return api(path, {
    method,
    signal,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

function invalidateAdmin() {
  invalidateQueries((key) => queryKeyStartsWith(key, ['admin']));
}

function invalidatePublic() {
  invalidateQueries((key) => queryKeyStartsWith(key, ['public']));
}

function invalidateUserOrders() {
  invalidateQueries(
    (key) =>
      Array.isArray(key) &&
      key[0] === 'user' &&
      (key[2] === 'orders' || key[2] === 'order')
  );
}

async function afterSuccess(operation, invalidators) {
  const result = await operation();
  invalidators.forEach((invalidate) => invalidate());
  return result;
}

function tagCacheResource(service, resource) {
  if (typeof service.list === 'function') {
    service.list.cacheResource = resource;
  }
  if (typeof service.get === 'function') {
    service.get.cacheResource = resource;
  }
  return service;
}

/**
 * CRUD helper shared by the admin resources that follow the same REST shape.
 * Restore/force-delete routes only exist for soft-deletable resources.
 */
function createResource(
  base,
  {
    restorable = true,
    cacheResource,
    invalidators = [invalidateAdmin],
  } = {}
) {
  const mutate = (operation) => afterSuccess(operation, invalidators);

  const resource = {
    list(params = {}, { signal } = {}) {
      return api(`${base}${buildQuery(params)}`, { signal });
    },
    get(id, { signal } = {}) {
      return api(`${base}/${id}`, { signal });
    },
    create(data) {
      return mutate(() => request(base, { method: 'POST', body: data }));
    },
    update(id, data) {
      return mutate(() =>
        request(`${base}/${id}`, { method: 'PATCH', body: data })
      );
    },
    delete(id) {
      return mutate(() => request(`${base}/${id}`, { method: 'DELETE' }));
    },
    ...(restorable
      ? {
          restore(id) {
            return mutate(() =>
              request(`${base}/${id}/restore`, { method: 'POST' })
            );
          },
          forceDelete(id) {
            return mutate(() =>
              request(`${base}/${id}/force`, { method: 'DELETE' })
            );
          },
        }
      : {}),
  };

  return tagCacheResource(resource, cacheResource);
}

const catalogInvalidators = [invalidateAdmin, invalidatePublic];

const products = createResource('/admin/products', {
  cacheResource: 'products',
  invalidators: catalogInvalidators,
});

export const adminProductService = {
  ...products,
  bulkActions(ids, action) {
    return afterSuccess(
      () =>
        request('/admin/products/bulk-actions', {
          method: 'POST',
          body: { ids, action },
        }),
      catalogInvalidators
    );
  },
  uploadImages(productId, formData) {
    return csrf()
      .then(() =>
        api(`/admin/products/${productId}/images`, {
          method: 'POST',
          body: formData,
        })
      )
      .then((response) => {
        catalogInvalidators.forEach((invalidate) => invalidate());
        return response;
      });
  },
  replaceImage(productId, imageId, formData) {
    return csrf()
      .then(() =>
        api(`/admin/products/${productId}/images/${imageId}/replace`, {
          method: 'POST',
          body: formData,
        })
      )
      .then((response) => {
        catalogInvalidators.forEach((invalidate) => invalidate());
        return response;
      });
  },
  updateImage(productId, imageId, data) {
    return csrf()
      .then(() =>
        api(`/admin/products/${productId}/images/${imageId}`, {
          method: 'PATCH',
          body: JSON.stringify(data),
        })
      )
      .then((response) => {
        catalogInvalidators.forEach((invalidate) => invalidate());
        return response;
      });
  },
  deleteImage(productId, imageId) {
    return csrf()
      .then(() =>
        api(`/admin/products/${productId}/images/${imageId}`, {
          method: 'DELETE',
        })
      )
      .then((response) => {
        catalogInvalidators.forEach((invalidate) => invalidate());
        return response;
      });
  },
};

export const adminCategoryService = {
  ...createResource('/admin/categories', {
    cacheResource: 'categories',
    invalidators: catalogInvalidators,
  }),
  bulkActions(ids, action) {
    return afterSuccess(
      () =>
        request('/admin/categories/bulk-actions', {
          method: 'POST',
          body: { ids, action },
        }),
      catalogInvalidators
    );
  },
};

export const adminCollectionService = {
  ...createResource('/admin/collections', {
    cacheResource: 'collections',
    invalidators: catalogInvalidators,
  }),
  bulkActions(ids, action) {
    return afterSuccess(
      () =>
        request('/admin/collections/bulk-actions', {
          method: 'POST',
          body: { ids, action },
        }),
      catalogInvalidators
    );
  },
};

export const adminCouponService = createResource('/admin/coupons', {
  cacheResource: 'coupons',
  invalidators: [invalidateAdmin],
});

export const adminOfferService = createResource('/admin/offers', {
  cacheResource: 'offers',
  invalidators: catalogInvalidators,
});

export const adminReviewService = {
  ...createResource('/admin/reviews', {
    cacheResource: 'reviews',
    invalidators: catalogInvalidators,
  }),
  moderate(reviewId, status) {
    return afterSuccess(
      () =>
        request(`/admin/reviews/${reviewId}/status`, {
          method: 'PATCH',
          body: { status },
        }),
      catalogInvalidators
    );
  },
};

const orderInvalidators = [
  invalidateAdmin,
  invalidateUserOrders,
  invalidatePublic,
];

export const adminOrderService = tagCacheResource(
  {
    list(params = {}, { signal } = {}) {
      return api(`/admin/orders${buildQuery(params)}`, { signal });
    },
    get(orderId, { signal } = {}) {
      return api(`/admin/orders/${orderId}`, { signal });
    },
    updateStatus(orderId, status) {
      return afterSuccess(
        () =>
          request(`/admin/orders/${orderId}/status`, {
            method: 'PATCH',
            body: { status },
          }),
        orderInvalidators
      );
    },
  },
  'orders'
);

export const adminPaymentService = tagCacheResource(
  {
    list(params = {}, { signal } = {}) {
      return api(`/admin/payments${buildQuery(params)}`, { signal });
    },
    get(paymentId, { signal } = {}) {
      return api(`/admin/payments/${paymentId}`, { signal });
    },
    refund(paymentId, amount) {
      return afterSuccess(
        () =>
          request(`/admin/payments/${paymentId}/refund`, {
            method: 'POST',
            body:
              amount === undefined || amount === null || amount === ''
                ? {}
                : { amount },
          }),
        orderInvalidators
      );
    },
  },
  'payments'
);

export const adminInvoiceService = tagCacheResource(
  {
    list(params = {}, { signal } = {}) {
      return api(`/admin/invoices${buildQuery(params)}`, { signal });
    },
    get(invoiceId, { signal } = {}) {
      return api(`/admin/invoices/${invoiceId}`, { signal });
    },
    restore(invoiceId) {
      return afterSuccess(
        () =>
          request(`/admin/invoices/${invoiceId}/restore`, {
            method: 'POST',
          }),
        orderInvalidators
      );
    },
  },
  'invoices'
);

export const adminShippingMethodService = {
  ...createResource('/admin/shipping-methods', {
    restorable: false,
    cacheResource: 'shipping-methods',
    invalidators: catalogInvalidators,
  }),
  setDefault(id) {
    return afterSuccess(
      () =>
        request(`/admin/shipping-methods/${id}/default`, {
          method: 'PATCH',
        }),
      catalogInvalidators
    );
  },
};

export const adminUserService = {
  ...createResource('/admin/users', {
    cacheResource: 'users',
    invalidators: [invalidateAdmin],
  }),
  activate(userId) {
    return afterSuccess(
      () =>
        request(`/admin/users/${userId}/activate`, { method: 'PATCH' }),
      [invalidateAdmin]
    );
  },
  deactivate(userId) {
    return afterSuccess(
      () =>
        request(`/admin/users/${userId}/deactivate`, { method: 'PATCH' }),
      [invalidateAdmin]
    );
  },
};

export const adminInvitationService = tagCacheResource(
  {
    list(params = {}, { signal } = {}) {
      return api(`/admin/invitations${buildQuery(params)}`, { signal });
    },
    get(invitationId, { signal } = {}) {
      return api(`/admin/invitations/${invitationId}`, { signal });
    },
    create(data) {
      return afterSuccess(
        () => request('/admin/invitations', { method: 'POST', body: data }),
        [invalidateAdmin]
      );
    },
    approve(invitationId) {
      return afterSuccess(
        () =>
          request(`/admin/invitations/${invitationId}/approve`, {
            method: 'POST',
          }),
        [invalidateAdmin]
      );
    },
    reject(invitationId) {
      return afterSuccess(
        () =>
          request(`/admin/invitations/${invitationId}/reject`, {
            method: 'POST',
          }),
        [invalidateAdmin]
      );
    },
    revoke(invitationId) {
      return afterSuccess(
        () =>
          request(`/admin/invitations/${invitationId}/revoke`, {
            method: 'POST',
          }),
        [invalidateAdmin]
      );
    },
  },
  'invitations'
);

export const adminPermissionOptions = [
  'products.view',
  'products.create',
  'products.update',
  'products.delete',
  'categories.view',
  'categories.create',
  'categories.update',
  'categories.delete',
  'collections.view',
  'collections.create',
  'collections.update',
  'collections.delete',
  'offers.view',
  'offers.create',
  'offers.update',
  'offers.delete',
  'coupons.view',
  'coupons.create',
  'coupons.update',
  'coupons.delete',
  'reviews.view',
  'reviews.update',
  'reviews.delete',
  'shipping_methods.view',
  'shipping_methods.create',
  'shipping_methods.update',
  'shipping_methods.delete',
  'orders.view',
  'orders.update',
  'payments.view',
  'payments.refund',
  'invoices.view',
  'invoices.update',
  'users.view',
  'addresses.view',
  'addresses.update',
  'wishlists.view',
];
