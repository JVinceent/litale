import crypto from 'node:crypto';
import { makeUuid } from '../../../domain/entities.js';

const DEFAULT_USER_ID = '00000000-0000-4000-8000-000000000001';

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, expectedHex] = String(stored ?? '').split(':');
  if (!salt || !expectedHex) return false;
  const actual = crypto.scryptSync(password, salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function makeToken(prefix) {
  return `${prefix}_${crypto.randomBytes(24).toString('hex')}`;
}

function authError(message, statusCode, code) {
  return Object.assign(new Error(message), { statusCode, code });
}

/**
 * In-memory AuthProvider adapter for STORAGE_MODE=memory and automated tests.
 * Pre-seeds one demo account (`lola@litale.local` / `litale123`) linked to the default dev family.
 */
export function createMemoryAuthProvider() {
  const usersByEmail = new Map();
  const usersById = new Map();
  const accessTokens = new Map(); // accessToken -> userId
  const refreshTokens = new Map(); // refreshToken -> userId

  const seedUser = ({ id, email, password, name }) => {
    const cleanEmail = email.trim().toLowerCase();
    const record = { id, email: cleanEmail, name, passwordHash: hashPassword(password) };
    usersByEmail.set(cleanEmail, record);
    usersById.set(id, record);
  };

  seedUser({
    id: DEFAULT_USER_ID,
    email: 'lola@litale.local',
    password: 'litale123',
    name: 'Lola',
  });

  const issueTokens = (user) => {
    const accessToken = makeToken('mem_at');
    const refreshToken = makeToken('mem_rt');
    accessTokens.set(accessToken, user.id);
    refreshTokens.set(refreshToken, user.id);
    return {
      accessToken,
      refreshToken,
      user: { id: user.id, email: user.email, name: user.name },
      emailConfirmationRequired: false,
    };
  };

  return {
    async signUp({ email, password, name }) {
      const cleanEmail = email.trim().toLowerCase();
      if (usersByEmail.has(cleanEmail)) {
        throw authError('An account with that email already exists. Try signing in instead.', 409, 'EMAIL_EXISTS');
      }
      const user = {
        id: makeUuid(),
        email: cleanEmail,
        name: name || cleanEmail.split('@')[0] || 'Storyteller',
        passwordHash: hashPassword(password),
      };
      usersByEmail.set(cleanEmail, user);
      usersById.set(user.id, user);
      return issueTokens(user);
    },

    async signIn({ email, password }) {
      const cleanEmail = email.trim().toLowerCase();
      const user = usersByEmail.get(cleanEmail);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        throw authError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
      }
      return issueTokens(user);
    },

    async refreshSession({ refreshToken }) {
      const userId = refreshTokens.get(refreshToken);
      const user = userId ? usersById.get(userId) : null;
      if (!user) {
        throw authError('Invalid or expired session. Please sign in again.', 401, 'INVALID_REFRESH_TOKEN');
      }
      refreshTokens.delete(refreshToken);
      return issueTokens(user);
    },

    async signOut({ accessToken = null, refreshToken = null } = {}) {
      if (accessToken) accessTokens.delete(accessToken);
      if (refreshToken) refreshTokens.delete(refreshToken);
      return { signedOut: true };
    },

    /** Helper for memoryAuthVerifier to resolve Bearer tokens issued by this adapter. */
    resolveAccessToken(token) {
      const userId = accessTokens.get(token);
      const user = userId ? usersById.get(userId) : null;
      return user ? { id: user.id, email: user.email, name: user.name } : null;
    },
  };
}
