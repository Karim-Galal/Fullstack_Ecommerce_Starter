import axios from 'axios';

const apiUrl =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

const backendUrl = apiUrl.replace(/\/api\/v1\/?$/, '');
const guestCartTokenKey = 'guest-cart-token';
const requestTimeout = 15000;
const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

const supportedLocales = ['en', 'ar'];
const defaultLocale = 'en';

export const apiClient = axios.create({
  baseURL: apiUrl,
  timeout: requestTimeout,
  withCredentials: true,
  withXSRFToken: true,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

export class ApiError extends Error {
  constructor(message, options = {}) {
    super(message);

    this.name = 'ApiError';
    this.kind = options.kind || 'unknown';
    this.status = options.status ?? null;
    this.code = options.code ?? null;
    this.errors = options.errors || {};
    this.data = options.data ?? null;
    this.retryable = options.retryable ?? false;
    this.isApiError = true;
  }
}


function getHttpErrorKind(status) {
  switch (status) {
    case 400:
      return 'bad_request';
    case 401:
      return 'unauthenticated';
    case 403:
      return 'forbidden';
    case 404:
      return 'not_found';
    case 408:
      return 'timeout';
    case 409:
      return 'conflict';
    case 419:
      return 'session_expired';
    case 422:
      return 'validation';
    case 429:
      return 'rate_limit';
    default:
      return status >= 500 ? 'server' : 'http';
  }
}

export function normalizeApiError(error) {
  if (error?.isApiError) {
    return error;
  }

  if (!axios.isAxiosError(error)) {
    if (
      error?.name === 'AbortError' ||
      error?.name === 'CanceledError' ||
      error?.code === 'ABORT_ERR'
    ) {
      return new ApiError('Request was cancelled.', {
        kind: 'cancelled',
        code: error.code || 'ERR_CANCELED',
      });
    }

    return new ApiError(
      'An unexpected error occurred.',
      { kind: 'unknown' },
    );
  }

  if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
    return new ApiError('Request was cancelled.', {
      kind: 'cancelled',
      code: error.code || 'ERR_CANCELED',
    });
  }

  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return new ApiError('The request timed out.', {
      kind: 'timeout',
      code: error.code,
      retryable: true,
    });
  }

  if (!error.response) {
    const isOffline =
      typeof navigator !== 'undefined' && navigator.onLine === false;

    return new ApiError(
      isOffline
        ? 'You are offline.'
        : 'Unable to connect to the server.',
      {
        kind: isOffline ? 'offline' : 'network',
        code: error.code,
        retryable: true,
      },
    );
  }

  const { status, data } = error.response;
  const kind = getHttpErrorKind(status);

  const retryable =
    status === 408 || status === 429 || status >= 500;

  return new ApiError(
    data?.message || 'The request could not be completed.',
    {
      kind,
      status,
      code: error.code,
      errors:
        data?.errors &&
        typeof data.errors === 'object' &&
        !Array.isArray(data.errors)
          ? data.errors
          : {},
      data,
      retryable,
    },
  );
}

export function getCurrentLocale() {
  if (typeof window === 'undefined') {
    return defaultLocale;
  }

  const locale = window.location.pathname.split('/').filter(Boolean)[0];

  return supportedLocales.includes(locale) ? locale : defaultLocale;
}

function normalizeLocale(locale) {
  return supportedLocales.includes(locale) ? locale : defaultLocale;
}

function getGuestCartToken() {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.localStorage.getItem(guestCartTokenKey);
  } catch {
    return null;
  }
}

function saveGuestCartToken(token) {
  if (typeof window === 'undefined' || !token) {
    return;
  }

  try {
    window.localStorage.setItem(guestCartTokenKey, token);
  } catch {
    // Storage may be unavailable in restricted browser contexts.
  }
}

let csrfState = null;
let csrfGeneration = 0;

async function requestCsrfCookie() {
  try {
    await axios.get(`${backendUrl}/sanctum/csrf-cookie`, {
      timeout: requestTimeout,
      withCredentials: true,
      withXSRFToken: true,
      headers: {
        Accept: 'application/json',
        'Accept-Language': getCurrentLocale(),
      },
    });
  } catch (error) {
    throw normalizeApiError(error);
  }
}

function getCsrfState() {
  if (!csrfState) {
    const generation = ++csrfGeneration;
    const state = { generation, promise: null };

    state.promise = requestCsrfCookie().then(
      () => undefined,
      (error) => {
        if (csrfState === state) {
          csrfState = null;
        }
        throw error;
      },
    );

    csrfState = state;
  }

  return csrfState;
}

function invalidateCsrf(generation) {
  if (csrfState?.generation === generation) {
    csrfState = null;
  }
}

export async function csrf() {
  await getCsrfState().promise;
}

export async function api(path, options = {}) {
  const { headers, locale, body, ...requestOptions } = options;
  const language = normalizeLocale(locale || getCurrentLocale());
  const data = body !== undefined ? body : requestOptions.data;
  const method = String(requestOptions.method || 'GET').toUpperCase();
  const requiresCsrf = !safeMethods.has(method);

  const requestHeaders = {
    'Accept-Language': language,
    ...headers,
  };

  const guestCartToken = getGuestCartToken();

  if (guestCartToken && !requestHeaders['X-Guest-Cart']) {
    requestHeaders['X-Guest-Cart'] = guestCartToken;
  }

  if (typeof FormData !== 'undefined' && data instanceof FormData) {
    requestHeaders['Content-Type'] = undefined;
  }

  const requestConfig = {
    ...requestOptions,
    url: path,
    data,
    headers: requestHeaders,
  };

  const handleResponse = (response) => {
    saveGuestCartToken(response.headers['x-guest-cart']);

    return response.status === 204 ? null : response.data;
  };

  let csrfGenerationUsed = null;

  if (requiresCsrf) {
    const state = getCsrfState();
    csrfGenerationUsed = state.generation;
    await state.promise;
  }

  try {
    const response = await apiClient.request(requestConfig);
    return handleResponse(response);
  } catch (error) {
    if (requiresCsrf && error?.response?.status === 419) {
      invalidateCsrf(csrfGenerationUsed);

      const refreshedState = getCsrfState();
      await refreshedState.promise;

      try {
        const retryResponse = await apiClient.request(requestConfig);
        return handleResponse(retryResponse);
      } catch (retryError) {
        throw normalizeApiError(retryError);
      }
    }

    throw normalizeApiError(error);
  }
}

export function getAuthHeaders() {
  return {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'Accept-Language': getCurrentLocale(),
  };
}

export { apiUrl };