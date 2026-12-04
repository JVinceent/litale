import { assertPort } from '../domain/ports.js';

/**
 * Application layer use cases for authentication & session lifecycle.
 * Depends ONLY on the `auth` outbound port.
 */
export function createAuthUseCases({ auth }) {
  assertPort('auth', auth);

  return {
    async restoreSession() {
      return auth.getSession();
    },

    async signIn({ email, password }) {
      const cleanEmail = String(email ?? '').trim();
      const cleanPassword = String(password ?? '');
      if (!cleanEmail || !cleanEmail.includes('@')) {
        throw new Error('Please enter a valid email address.');
      }
      if (!cleanPassword) {
        throw new Error('Please enter your password.');
      }
      return auth.signIn({ email: cleanEmail, password: cleanPassword });
    },

    async signUp({ email, password, name }) {
      const cleanEmail = String(email ?? '').trim();
      const cleanPassword = String(password ?? '');
      const cleanName = String(name ?? '').trim();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        throw new Error('Please enter a valid email address.');
      }
      if (cleanPassword.length < 6) {
        throw new Error('Password must be at least 6 characters long.');
      }
      return auth.signUp({ email: cleanEmail, password: cleanPassword, name: cleanName });
    },

    async refreshSession() {
      return auth.refreshSession();
    },

    async signOut() {
      return auth.signOut();
    },
  };
}
