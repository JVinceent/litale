import { createSessionStore } from '../browser/sessionStore.js';

const FALLBACK_STORYTELLER = {
  id: 'guest-storyteller',
  familyId: 'guest-family',
  name: 'Lola',
  voiceId: null,
};

function normalizeUser(raw, fallback = FALLBACK_STORYTELLER) {
  if (!raw) return null;
  return {
    id: raw.id ?? fallback.id,
    email: raw.email ?? null,
    familyId: raw.familyId ?? null,
    name: raw.name || raw.email || fallback.name,
    voiceId: raw.voiceId ?? null,
  };
}

/**
 * REST HTTP AuthPort adapter.
 * Talks exclusively to Litale's own backend `/api/auth/*` endpoints (no vendor SDK in frontend).
 */
export function createHttpAuthAdapter(
  httpClient,
  { fallbackUser = FALLBACK_STORYTELLER, sessionStore = createSessionStore() } = {},
) {
  const persistSession = (payload) => {
    if (!payload?.accessToken) return;
    sessionStore.set({
      accessToken: payload.accessToken,
      refreshToken: payload.refreshToken ?? null,
      user: normalizeUser({ ...payload.user, familyId: payload.familyId ?? null }, fallbackUser),
      familyId: payload.familyId ?? null,
      needsOnboarding: Boolean(payload.needsOnboarding),
    });
  };

  const fetchMe = async () => {
    const user = await httpClient.get('/api/auth/me');
    return normalizeUser(user, fallbackUser);
  };

  const adapter = {
    async getCurrentUser() {
      try {
        const user = await fetchMe();
        return user?.name ? user : { ...fallbackUser };
      } catch {
        return { ...fallbackUser };
      }
    },

    async getSession() {
      const stored = sessionStore.get();
      const hasStoredSession = Boolean(stored?.accessToken);

      try {
        const user = await fetchMe();
        return {
          status: 'authenticated',
          user,
          hasStoredSession,
        };
      } catch (err) {
        if (err?.status === 403 && err?.body?.code === 'NO_FAMILY') {
          return {
            status: 'needs_onboarding',
            user: stored?.user ?? null,
            hasStoredSession,
          };
        }

        if (err?.status === 401) {
          if (stored?.refreshToken) {
            try {
              const refreshed = await adapter.refreshSession();
              if (refreshed.needsOnboarding) {
                return {
                  status: 'needs_onboarding',
                  user: refreshed.user,
                  hasStoredSession: true,
                };
              }
              const user = await fetchMe();
              return { status: 'authenticated', user, hasStoredSession: true };
            } catch {
              sessionStore.clear();
              return { status: 'unauthenticated', user: null, hasStoredSession: false };
            }
          }
          sessionStore.clear();
          return { status: 'unauthenticated', user: null, hasStoredSession: false };
        }

        // Network/offline error: surface to caller so UI can explain cleanly
        throw err;
      }
    },

    async signIn({ email, password }) {
      const data = await httpClient.postJson('/api/auth/login', { email, password });
      persistSession(data);
      return {
        user: normalizeUser({ ...data.user, familyId: data.familyId ?? null }, fallbackUser),
        familyId: data.familyId ?? null,
        needsOnboarding: Boolean(data.needsOnboarding),
      };
    },

    async signUp({ email, password, name }) {
      const data = await httpClient.postJson('/api/auth/signup', { email, password, name });
      if (data.accessToken) persistSession(data);
      return {
        user: normalizeUser({ ...data.user, familyId: data.familyId ?? null }, fallbackUser),
        familyId: data.familyId ?? null,
        needsOnboarding: Boolean(data.needsOnboarding),
        emailConfirmationRequired: Boolean(data.emailConfirmationRequired),
      };
    },

    async refreshSession() {
      const stored = sessionStore.get();
      if (!stored?.refreshToken) {
        sessionStore.clear();
        throw new Error('No refresh token available.');
      }
      const data = await httpClient.postJson('/api/auth/refresh', {
        refreshToken: stored.refreshToken,
      });
      persistSession(data);
      return {
        user: normalizeUser({ ...data.user, familyId: data.familyId ?? null }, fallbackUser),
        familyId: data.familyId ?? null,
        needsOnboarding: Boolean(data.needsOnboarding),
      };
    },

    async signOut() {
      const stored = sessionStore.get();
      try {
        await httpClient.postJson('/api/auth/logout', {
          refreshToken: stored?.refreshToken ?? null,
        });
      } catch {
        // Best-effort server logout; always clear local session.
      } finally {
        sessionStore.clear();
      }
      return { signedOut: true };
    },
  };

  return adapter;
}
