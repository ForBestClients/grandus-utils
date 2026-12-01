/**
 * Shared handling of Grandus API responses for SSR/ISR fetches.
 *
 * Grandus answers a non-existing entity (product, category, ...) with
 * HTTP 200 and `data: null`. Anything else that is not a valid JSON success
 * response (network error, timeout, 5xx, HTML error page, `success: false`)
 * is an API failure.
 *
 * API failures must throw: Next.js then keeps the previously cached ISR
 * version (or renders the error page without caching it) instead of caching
 * an empty page / 404 for a product or category that actually exists.
 */
export class GrandusApiError extends Error {
  constructor(message, status = null) {
    super(message);
    this.name = 'GrandusApiError';
    this.status = status;
  }
}

/**
 * @param {Response} response fetch response
 * @param {string} label identifier used in the error message
 * @returns {Promise<object>} parsed JSON body ({ data: null } for 404)
 */
export const parseGrandusApiResponse = async (response, label = '') => {
  if (response?.status === 404) {
    return { data: null };
  }

  if (!response?.ok) {
    throw new GrandusApiError(
      `Grandus API error ${response?.status} (${label})`,
      response?.status ?? null,
    );
  }

  let json;
  try {
    json = await response.json();
  } catch (e) {
    throw new GrandusApiError(
      `Grandus API invalid JSON (${label})`,
      response?.status ?? null,
    );
  }

  if (!json || json?.success === false) {
    throw new GrandusApiError(
      `Grandus API unsuccessful response (${label})`,
      json?.statusCode ?? response?.status ?? null,
    );
  }

  return json;
};
