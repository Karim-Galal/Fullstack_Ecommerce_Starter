/**
 * Helpers for the shared cart query cache. The API returns `{ cart }`
 * envelopes for both guest and authenticated carts.
 */
import { setQueryData } from './query-cache';
import { queryKeys } from './query-keys';

export function normalizeCartResponse(response) {
  if (
    response &&
    typeof response === 'object' &&
    Object.prototype.hasOwnProperty.call(response, 'cart')
  ) {
    return response.cart ?? null;
  }

  return response ?? null;
}

export function cartItemsFromResponse(response) {
  const cart = normalizeCartResponse(response);
  return Array.isArray(cart?.items) ? cart.items : [];
}

export function cartSubtotalFromResponse(response) {
  return cartItemsFromResponse(response).reduce(
    (sum, item) =>
      sum +
      Number(item.product?.price || 0) * Number(item.quantity || 0),
    0
  );
}

export function syncCartData(userId, response) {
  return setQueryData(queryKeys.cart(userId), response);
}

export function updateCartData(userId, updater) {
  return setQueryData(queryKeys.cart(userId), updater);
}

export function cartQueryKey(userId) {
  return queryKeys.cart(userId);
}

function updateCartResponse(response, updateItems) {
  const cart = normalizeCartResponse(response);

  if (!cart || !Array.isArray(cart.items)) return response;

  const nextItems = updateItems(cart.items);

  if (nextItems === cart.items) return response;

  const nextCart = {
    ...cart,
    items: nextItems,
  };

  if (
    response &&
    typeof response === 'object' &&
    Object.prototype.hasOwnProperty.call(response, 'cart')
  ) {
    return {
      ...response,
      cart: nextCart,
    };
  }

  return nextCart;
}

export function cartItemQuantityFromResponse(response, itemId) {
  const item = cartItemsFromResponse(response).find(
    (current) => String(current.id) === String(itemId),
  );

  if (!item) return null;

  const quantity = Number(item.quantity);

  return Number.isFinite(quantity) ? quantity : null;
}

export function setCartItemQuantity(response, itemId, quantity) {
  return updateCartResponse(response, (items) => {
    let changed = false;

    const nextItems = items.map((item) => {
      if (
        String(item.id) !== String(itemId) ||
        Number(item.quantity) === Number(quantity)
      ) {
        return item;
      }

      changed = true;

      return {
        ...item,
        quantity,
      };
    });

    return changed ? nextItems : items;
  });
}

export function mergeServerCartItem(
  response,
  serverResponse,
  itemId,
  quantityOverride,
) {
  const serverItem = cartItemsFromResponse(serverResponse).find(
    (item) => String(item.id) === String(itemId),
  );

  if (!serverItem) return response;

  return updateCartResponse(response, (items) => {
    let changed = false;

    const nextItems = items.map((item) => {
      if (String(item.id) !== String(itemId)) return item;

      changed = true;

      const merged = {
        ...item,
        ...serverItem,
      };

      if (quantityOverride !== undefined) {
        merged.quantity = quantityOverride;
      }

      return merged;
    });

    return changed ? nextItems : items;
  });
}
