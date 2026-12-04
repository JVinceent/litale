function authError(message, statusCode, code) {
  return Object.assign(new Error(message), { statusCode, code });
}

function mapSupabaseUser(raw, fallbackEmail = '') {
  if (!raw) return null;
  return {
    id: raw.id,
    email: raw.email || fallbackEmail,
    name: raw.user_metadata?.name || raw.email || 'Storyteller',
  };
}

/**
 * Supabase GoTrue REST AuthProvider adapter.
 * Calls `${url}/auth/v1/*` via native fetch so user sign-in/signup NEVER mutates
 * the shared server-side Supabase admin client session.
 */
export function createSupabaseAuthProvider({ url, apiKey, fetchImpl = globalThis.fetch }) {
  if (!url || !apiKey) {
    throw new Error('SUPABASE_URL and an API key are required for createSupabaseAuthProvider.');
  }
  const root = url.replace(/\/+$/, '');

  const callGoTrue = async (path, { method = 'POST', body = null, bearerToken = null } = {}) => {
    const headers = {
      apikey: apiKey,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
    };

    const res = await fetchImpl(`${root}${path}`, {
      method,
      headers,
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  };

  return {
    async signUp({ email, password, name }) {
      const { ok, status, data } = await callGoTrue('/auth/v1/signup', {
        body: { email, password, data: { name } },
      });

      if (!ok) {
        const msg = data?.msg || data?.error_description || data?.message || 'Could not create account.';
        const isDuplicate = status === 422 || /already registered|already exists/i.test(msg);
        throw authError(
          isDuplicate ? 'An account with that email already exists. Try signing in instead.' : msg,
          isDuplicate ? 409 : status >= 400 && status < 500 ? status : 502,
          isDuplicate ? 'EMAIL_EXISTS' : 'SIGNUP_FAILED',
        );
      }

      const rawUser = data?.user ?? data;
      const accessToken = data?.access_token ?? null;
      const refreshToken = data?.refresh_token ?? null;
      return {
        accessToken,
        refreshToken,
        user: mapSupabaseUser(rawUser, email),
        emailConfirmationRequired: !accessToken,
      };
    },

    async signIn({ email, password }) {
      const { ok, status, data } = await callGoTrue('/auth/v1/token?grant_type=password', {
        body: { email, password },
      });

      if (!ok || !data?.access_token) {
        const rawMsg = data?.error_description || data?.msg || data?.message || '';
        const unconfirmed = /email not confirmed/i.test(rawMsg);
        throw authError(
          unconfirmed
            ? 'Please confirm your email address before signing in.'
            : 'Invalid email or password.',
          401,
          unconfirmed ? 'EMAIL_NOT_CONFIRMED' : 'INVALID_CREDENTIALS',
        );
      }

      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token ?? null,
        user: mapSupabaseUser(data.user, email),
        emailConfirmationRequired: false,
      };
    },

    async refreshSession({ refreshToken }) {
      const { ok, data } = await callGoTrue('/auth/v1/token?grant_type=refresh_token', {
        body: { refresh_token: refreshToken },
      });

      if (!ok || !data?.access_token) {
        throw authError('Invalid or expired session. Please sign in again.', 401, 'INVALID_REFRESH_TOKEN');
      }

      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token ?? refreshToken,
        user: mapSupabaseUser(data.user),
        emailConfirmationRequired: false,
      };
    },

    async signOut({ accessToken = null } = {}) {
      if (accessToken) {
        await callGoTrue('/auth/v1/logout', { bearerToken: accessToken }).catch(() => {});
      }
      return { signedOut: true };
    },
  };
}
