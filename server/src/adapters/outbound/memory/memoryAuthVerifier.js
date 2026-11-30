const DEFAULT_DEV_USER = {
  id: '00000000-0000-4000-8000-000000000001',
  familyId: '00000000-0000-4000-8000-000000000010',
  name: 'Lola',
  voiceId: null,
};

/**
 * Dev AuthVerifier adapter (used when STORAGE_MODE=memory).
 * Allows optional `x-dev-family-id` header in tests to verify family isolation.
 */
export function createMemoryAuthVerifier(defaultUser = DEFAULT_DEV_USER) {
  return {
    async verifyRequest(req) {
      const overrideFamily = req?.headers?.['x-dev-family-id'];
      return {
        ...defaultUser,
        familyId: overrideFamily || defaultUser.familyId,
      };
    },
  };
}
