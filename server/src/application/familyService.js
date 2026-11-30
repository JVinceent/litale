import { assertPort } from '../domain/ports.js';
import { makeUuid, validateFamilyRole } from '../domain/entities.js';

/**
 * Application Service for Families & Family Members (owned by main backend).
 */
export function createFamilyService({ familyRepository }) {
  assertPort('familyRepository', familyRepository);

  return {
    async createFamily({ userId, familyName, displayName, role = 'storyteller', voiceId = null }) {
      const cleanName = (familyName ?? '').trim();
      if (!cleanName) {
        const err = new Error('Family name is required.');
        err.statusCode = 400;
        throw err;
      }
      const cleanDisplay = (displayName ?? '').trim() || 'Storyteller';
      const validRole = validateFamilyRole(role);

      return familyRepository.createFamilyWithOwner({
        familyId: makeUuid(),
        userId,
        familyName: cleanName,
        displayName: cleanDisplay,
        role: validRole,
        voiceId,
      });
    },

    async getMyFamily({ familyId }) {
      const family = await familyRepository.getFamilyById({ familyId });
      if (!family) {
        const err = new Error(`Family "${familyId}" not found.`);
        err.statusCode = 404;
        throw err;
      }
      const members = await familyRepository.listFamilyMembers({ familyId });
      return { family, members };
    },

    async addMember({ familyId, userId, displayName, role = 'storyteller', voiceId = null }) {
      if (!userId) {
        const err = new Error('userId is required to add a family member.');
        err.statusCode = 400;
        throw err;
      }
      const cleanDisplay = (displayName ?? '').trim();
      if (!cleanDisplay) {
        const err = new Error('displayName is required.');
        err.statusCode = 400;
        throw err;
      }
      const validRole = validateFamilyRole(role);

      return familyRepository.addFamilyMember({
        familyId,
        userId,
        displayName: cleanDisplay,
        role: validRole,
        voiceId,
      });
    },
  };
}
