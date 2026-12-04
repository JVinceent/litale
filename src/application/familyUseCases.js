import { assertPort } from '../domain/ports.js';

export const FAMILY_ROLES = Object.freeze(['storyteller', 'guardian', 'child']);

function validateRole(role) {
  const clean = role || 'storyteller';
  if (!FAMILY_ROLES.includes(clean)) {
    throw new Error('Please choose a valid family role.');
  }
  return clean;
}

/**
 * Application layer use cases for family creation, joining by invite code, and stats.
 * Depends ONLY on the `family` outbound port.
 */
export function createFamilyUseCases({ family }) {
  assertPort('family', family);

  return {
    async createFamily({ name, displayName, role = 'storyteller', voiceId = null }) {
      const cleanName = String(name ?? '').trim();
      if (!cleanName) {
        throw new Error('Please enter a name for your family.');
      }
      const cleanDisplay = String(displayName ?? '').trim();
      if (!cleanDisplay) {
        throw new Error('Please enter your display name.');
      }
      const validRole = validateRole(role);
      return family.createFamily({
        name: cleanName,
        displayName: cleanDisplay,
        role: validRole,
        voiceId,
      });
    },

    async joinFamily({ inviteCode, displayName, role = 'storyteller', voiceId = null }) {
      const cleanCode = String(inviteCode ?? '').trim().toUpperCase();
      if (cleanCode.length < 4) {
        throw new Error('Please enter the 6-character family invite code.');
      }
      const cleanDisplay = String(displayName ?? '').trim();
      if (!cleanDisplay) {
        throw new Error('Please enter your display name.');
      }
      const validRole = validateRole(role);
      return family.joinFamily({
        inviteCode: cleanCode,
        displayName: cleanDisplay,
        role: validRole,
        voiceId,
      });
    },

    async getMyFamily() {
      return family.getMyFamily();
    },

    async getFamilyStats() {
      return family.getFamilyStats();
    },
  };
}
