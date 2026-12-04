const STORAGE_KEY = 'litale.auth.session';

/**
 * Tiny persistence helper for Litale's auth session tokens.
 * Uses `localStorage` in browsers and falls back to an in-memory slot in Node/private environments.
 */
export function createSessionStore({ storage = globalThis?.localStorage ?? null, key = STORAGE_KEY } = {}) {
  let memoryFallback = null;

  return {
    get() {
      if (storage) {
        try {
          const raw = storage.getItem(key);
          return raw ? JSON.parse(raw) : null;
        } catch {
          return memoryFallback;
        }
      }
      return memoryFallback;
    },

    set(session) {
      memoryFallback = session ?? null;
      if (storage) {
        try {
          if (session) storage.setItem(key, JSON.stringify(session));
          else storage.removeItem(key);
        } catch {
          // Quota or restricted storage — keep in-memory copy for this tab.
        }
      }
    },

    clear() {
      this.set(null);
    },
  };
}
