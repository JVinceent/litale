const DEFAULT_DEV_USER = {
  id: '00000000-0000-4000-8000-000000000001',
  familyId: '00000000-0000-4000-8000-000000000010',
  name: 'Lola',
  voiceId: null,
};

/**
 * Dev AuthVerifier adapter (used when STORAGE_MODE=memory).
 * Supports `x-dev-user-id` and `x-dev-family-id` headers in tests.
 */
export function createMemoryAuthVerifier({ defaultUser = DEFAULT_DEV_USER, familyRepository = null } = {}) {
  return {
    async verifyUserOnly(req) {
      const userId = req?.headers?.['x-dev-user-id'] || defaultUser.id;
      const name = req?.headers?.['x-dev-user-name'] || defaultUser.name;
      return { id: userId, name };
    },

    async verifyRequest(req) {
      const userId = req?.headers?.['x-dev-user-id'] || defaultUser.id;
      const overrideFamily = req?.headers?.['x-dev-family-id'];
      const membership =
        !overrideFamily && familyRepository?.findMembershipByUserId
          ? familyRepository.findMembershipByUserId(userId)
          : null;

      return {
        id: userId,
        familyId: overrideFamily || membership?.familyId || defaultUser.familyId,
        name: membership?.displayName || defaultUser.name,
        voiceId: membership?.voiceId ?? defaultUser.voiceId,
      };
    },
  };
}
