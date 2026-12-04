/**
 * AuthVerifier adapter for development before the login screen exists (AUTH_MODE=dev).
 *
 * Every request belongs to one test family, stored in the real database so the team can see
 * its books. The family row is created on first use. No login token is read, so this must
 * never run in production: the container refuses AUTH_MODE=dev when NODE_ENV=production.
 */
export const DEFAULT_DEV_FAMILY = Object.freeze({
  id: '00000000-0000-4000-8000-000000000010', // the same id the memory backend uses
  name: 'Litale Test Family',
});
const DEV_USER = Object.freeze({ id: '00000000-0000-4000-8000-000000000001', name: 'Lola', voiceId: null });

export function createDevFamilyAuthVerifier({ familyRepository, family = DEFAULT_DEV_FAMILY } = {}) {
  if (!familyRepository?.ensureFamily) throw new Error('createDevFamilyAuthVerifier needs a familyRepository with ensureFamily.');
  let ready = null; // one shared "make sure the family exists" call; tried again if it failed

  const ensure = () => {
    ready ??= familyRepository.ensureFamily(family).catch((err) => {
      ready = null;
      throw err;
    });
    return ready;
  };

  return {
    async verifyUserOnly() {
      return { id: DEV_USER.id, name: DEV_USER.name };
    },

    async verifyRequest() {
      await ensure();
      return { id: DEV_USER.id, familyId: family.id, name: DEV_USER.name, voiceId: DEV_USER.voiceId };
    },
  };
}
