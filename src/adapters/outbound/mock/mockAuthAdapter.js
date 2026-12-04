/**
 * Mock AuthPort adapter for offline UI work (`VITE_API_MODE=mock`) and unit tests.
 * Starts signed in as a local storyteller so offline dev isn't blocked,
 * while still supporting full sign-in / sign-up / sign-out testing.
 */
export function createMockAuthAdapter(
  initialUser = { id: 'local-lola', email: 'lola@litale.local', familyId: 'local-family', name: 'Lola', voiceId: null },
) {
  let current = initialUser ? { ...initialUser } : null;
  let signedInExplicitly = false;

  return {
    async getCurrentUser() {
      return current ? { ...current } : { ...initialUser };
    },

    async getSession() {
      if (!current) {
        return { status: 'unauthenticated', user: null, hasStoredSession: false };
      }
      return {
        status: current.familyId ? 'authenticated' : 'needs_onboarding',
        user: { ...current },
        hasStoredSession: signedInExplicitly,
      };
    },

    async signIn({ email, password }) {
      if (!email || !password) throw new Error('Email and password are required.');
      const cleanEmail = email.trim().toLowerCase();
      current = {
        id: 'local-lola',
        email: cleanEmail,
        familyId: 'local-family',
        name: cleanEmail.split('@')[0] || 'Lola',
        voiceId: null,
      };
      signedInExplicitly = true;
      return { user: { ...current }, familyId: current.familyId, needsOnboarding: false };
    },

    async signUp({ email, password, name }) {
      if (!email || !password) throw new Error('Email and password are required.');
      const cleanEmail = email.trim().toLowerCase();
      current = {
        id: `local-${Date.now()}`,
        email: cleanEmail,
        familyId: null,
        name: (name ?? '').trim() || cleanEmail.split('@')[0] || 'Storyteller',
        voiceId: null,
      };
      signedInExplicitly = true;
      return {
        user: { ...current },
        familyId: null,
        needsOnboarding: true,
        emailConfirmationRequired: false,
      };
    },

    async refreshSession() {
      if (!current) throw new Error('Not signed in.');
      return {
        user: { ...current },
        familyId: current.familyId,
        needsOnboarding: !current.familyId,
      };
    },

    async signOut() {
      current = null;
      signedInExplicitly = false;
      return { signedOut: true };
    },

    /** Local helper so mock onboarding updates the mock auth user's familyId. */
    linkFamily({ familyId, displayName }) {
      if (!current) return;
      current = {
        ...current,
        familyId,
        name: displayName || current.name,
      };
    },
  };
}
