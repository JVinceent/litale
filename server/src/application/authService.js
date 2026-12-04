import { assertPort } from '../domain/ports.js';

const badRequest = (message, code = 'BAD_REQUEST') =>
  Object.assign(new Error(message), { statusCode: 400, code });

function normalizeEmail(raw) {
  const email = String(raw ?? '').trim().toLowerCase();
  if (!email || !email.includes('@') || !email.includes('.')) {
    throw badRequest('Please enter a valid email address.', 'INVALID_EMAIL');
  }
  return email;
}

/**
 * Application Service for user authentication (signup, login, token refresh, logout).
 * Depends ONLY on `authProvider` and `familyRepository` outbound ports.
 */
export function createAuthService({ authProvider, familyRepository }) {
  assertPort('authProvider', authProvider);
  assertPort('familyRepository', familyRepository);

  const attachMembership = async (session) => {
    const userId = session?.user?.id;
    const membership = userId
      ? await familyRepository.findMembershipByUserId(userId)
      : null;
    const familyId = membership?.familyId ?? null;
    return {
      accessToken: session.accessToken ?? null,
      refreshToken: session.refreshToken ?? null,
      user: session.user,
      familyId,
      needsOnboarding: !familyId,
      ...(session.emailConfirmationRequired ? { emailConfirmationRequired: true } : {}),
    };
  };

  return {
    async signUp({ email, password, name }) {
      const cleanEmail = normalizeEmail(email);
      const cleanPassword = String(password ?? '');
      if (cleanPassword.length < 6) {
        throw badRequest('Password must be at least 6 characters long.', 'WEAK_PASSWORD');
      }
      const cleanName = String(name ?? '').trim() || cleanEmail.split('@')[0] || 'Storyteller';

      const session = await authProvider.signUp({
        email: cleanEmail,
        password: cleanPassword,
        name: cleanName,
      });
      return attachMembership(session);
    },

    async login({ email, password }) {
      const cleanEmail = normalizeEmail(email);
      const cleanPassword = String(password ?? '');
      if (!cleanPassword) {
        throw badRequest('Password is required.', 'MISSING_PASSWORD');
      }

      const session = await authProvider.signIn({
        email: cleanEmail,
        password: cleanPassword,
      });
      return attachMembership(session);
    },

    async refresh({ refreshToken }) {
      const cleanToken = String(refreshToken ?? '').trim();
      if (!cleanToken) {
        throw badRequest('Refresh token is required.', 'MISSING_REFRESH_TOKEN');
      }

      const session = await authProvider.refreshSession({ refreshToken: cleanToken });
      return attachMembership(session);
    },

    async logout({ accessToken = null, refreshToken = null } = {}) {
      await authProvider.signOut({ accessToken, refreshToken });
      return { signedOut: true };
    },
  };
}
