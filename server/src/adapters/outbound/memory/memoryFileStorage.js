/**
 * In-memory FileStorage adapter mimicking private buckets + short-lived signed URLs.
 */
export function createMemoryFileStorage({ baseUrl = 'http://localhost:3000' } = {}) {
  const store = new Map(); // `${bucket}/${path}` -> { bytes, contentType }

  return {
    async uploadBytes({ bucket, path, bytes, contentType }) {
      const data = bytes instanceof Uint8Array ? new Uint8Array(bytes) : new Uint8Array(Buffer.from(bytes));
      store.set(`${bucket}/${path}`, { bytes: data, contentType });
      return { bucket, path };
    },

    async downloadBytes({ bucket, path }) {
      const entry = store.get(`${bucket}/${path}`);
      if (!entry) {
        const err = new Error(`File not found in bucket "${bucket}" at "${path}".`);
        err.statusCode = 404;
        throw err;
      }
      return new Uint8Array(entry.bytes);
    },

    async createSignedUrl({ bucket, path, expiresInSeconds = 3600 }) {
      const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
      return `${baseUrl}/mock-signed/${bucket}/${path}?exp=${exp}`;
    },

    /** Serves a URL made by createSignedUrl, for local development only. */
    async readSignedFile({ bucket, path, exp }) {
      const expiresAt = Number(exp);
      if (!Number.isFinite(expiresAt) || expiresAt < Math.floor(Date.now() / 1000)) {
        const err = new Error('Signed URL is missing its expiry or has expired.');
        err.statusCode = 403;
        throw err;
      }
      const entry = store.get(`${bucket}/${path}`);
      if (!entry) {
        const err = new Error(`File not found in bucket "${bucket}" at "${path}".`);
        err.statusCode = 404;
        throw err;
      }
      return { bytes: new Uint8Array(entry.bytes), contentType: entry.contentType ?? 'application/octet-stream' };
    },
  };
}
