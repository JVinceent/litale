export class ApiError extends Error {
  constructor(message, { status, body } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status ?? 0;
    this.body = body ?? null;
  }
}

/**
 * Minimal native-fetch HTTP client shared by outbound REST adapters.
 */
export function createHttpClient({ baseUrl = '', getAuthToken = null, fetchImpl = globalThis.fetch } = {}) {
  const root = baseUrl.replace(/\/+$/, '');

  const buildHeaders = async (extra = {}) => {
    const headers = { ...extra };
    const token = typeof getAuthToken === 'function' ? await getAuthToken() : null;
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  };

  const request = async (path, { method = 'GET', body, headers = {}, signal } = {}) => {
    const url = `${root}${path.startsWith('/') ? path : `/${path}`}`;
    const response = await fetchImpl(url, {
      method,
      headers: await buildHeaders(headers),
      body,
      signal,
    });

    const contentType = response.headers?.get?.('content-type') ?? '';
    const parsed = contentType.includes('application/json')
      ? await response.json().catch(() => null)
      : await response.text().catch(() => null);

    if (!response.ok) {
      const msg =
        (parsed && typeof parsed === 'object' && (parsed.error || parsed.message)) ||
        `Request failed (${response.status})`;
      throw new ApiError(msg, { status: response.status, body: parsed });
    }

    return parsed;
  };

  return {
    get: (path, options) => request(path, { ...options, method: 'GET' }),

    postJson: (path, payload, options) =>
      request(path, {
        ...options,
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
        body: JSON.stringify(payload),
      }),

    putJson: (path, payload, options) =>
      request(path, {
        ...options,
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
        body: JSON.stringify(payload),
      }),

    patchJson: (path, payload, options) =>
      request(path, {
        ...options,
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
        body: JSON.stringify(payload),
      }),

    delete: (path, options) => request(path, { ...options, method: 'DELETE' }),

    postForm: (path, formData, options) =>
      request(path, {
        ...options,
        method: 'POST',
        body: formData,
      }),
  };
}
