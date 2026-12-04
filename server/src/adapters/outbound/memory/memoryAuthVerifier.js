const DEFAULT_DEV_USER = {
  id: '00000000-0000-4000-8000-000000000001',
  familyId: '00000000-0000-4000-8000-000000000010',
  name: 'Lola',
  voiceId: null,
};

function extractBearer(req) {
  const header = req?.headers?.authorization ?? '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

/**
 * Dev AuthVerifier adapter (used when STORAGE_MODE=memory).
 * - If `Authorization: Bearer <token>` is present, validates via `authProvider.resolveAccessToken`.
 * - Otherwise supports `x-dev-user-id` / `x-dev-family-id` headers and falls back to DEFAULT_DEV_USER.
 */
export function createMemoryAuthVerifier({
  defaultUser = DEFAULT_DEV_USER,
  familyRepository = null,
  authProvider = null,
} = {}) {
  const resolveBearerUser = (req) => {
    const token = extractBearer(req);
    if (!token) return null;
    const user = authProvider?.resolveAccessToken ? authProvider.resolveAccessToken(token) : null;
    if (!user) {
      throw Object.assign(new Error('Invalid or expired session token.'), {
        statusCode: 401,
        code: 'UNAUTHORIZED',
      });
    }
    return user;
  };

  return {
    async verifyUserOnly(req) {
      const bearerUser = resolveBearerUser(req);
      if (bearerUser) return bearerUser;

      const userId = req?.headers?.['x-dev-user-id'] || defaultUser.id;
      const name = req?.headers?.['x-dev-user-name'] || defaultUser.name;
      return { id: userId, name };
    },

    async verifyRequest(req) {
      const bearerUser = resolveBearerUser(req);
      if (bearerUser) {
        const membership = familyRepository?.findMembershipByUserId
          ? await familyRepository.findMembershipByUserId(bearerUser.id)
          : null;
        if (!membership) {
          throw Object.assign(
            new Error('User does not belong to a family yet. Create or join a family first.'),
            { statusCode: 403, code: 'NO_FAMILY' },
          );
        }
        return {
          id: bearerUser.id,
          email: bearerUser.email,
          familyId: membership.familyId,
          name: membership.displayName || bearerUser.name,
          voiceId: membership.voiceId ?? null,
        };
      }

      const userId = req?.headers?.['x-dev-user-id'] || defaultUser.id;
      const overrideFamily = req?.headers?.['x-dev-family-id'];
      const membership =
        !overrideFamily && familyRepository?.findMembershipByUserId
          ? await familyRepository.findMembershipByUserId(userId)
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
