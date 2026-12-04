const FALLBACK_STORYTELLER = {
  id: 'guest-storyteller',
  familyId: 'guest-family',
  name: 'Lola',
  voiceId: null,
};

/**
 * REST HTTP AuthPort adapter.
 * Calls GET /api/auth/me; falls back to guest storyteller if auth endpoint isn't wired yet.
 */
export function createHttpAuthAdapter(httpClient, fallbackUser = FALLBACK_STORYTELLER) {
  return {
    async getCurrentUser() {
      try {
        const user = await httpClient.get('/api/auth/me');
        if (user?.name) {
          return {
            id: user.id ?? fallbackUser.id,
            familyId: user.familyId ?? fallbackUser.familyId,
            name: user.name,
            voiceId: user.voiceId ?? null,
          };
        }
        return { ...fallbackUser };
      } catch {
        return { ...fallbackUser };
      }
    },
  };
}
