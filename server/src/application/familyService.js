import { assertPort } from '../domain/ports.js';
import { makeUuid, validateFamilyRole } from '../domain/entities.js';

const badRequest = (message) => Object.assign(new Error(message), { statusCode: 400 });
const notFound = (message) => Object.assign(new Error(message), { statusCode: 404 });

/**
 * Application Service for Families & Family Members (owned by main backend).
 */
export function createFamilyService({ familyRepository }) {
  assertPort('familyRepository', familyRepository);

  return {
    async createFamily({ userId, familyName, displayName, role = 'storyteller', voiceId = null }) {
      const cleanName = (familyName ?? '').trim();
      if (!cleanName) throw badRequest('Family name is required.');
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

    async joinFamilyByCode({ userId, inviteCode, displayName, role = 'storyteller', voiceId = null }) {
      const cleanCode = String(inviteCode ?? '').trim().toUpperCase();
      if (!cleanCode) throw badRequest('Invite code is required.');
      const cleanDisplay = (displayName ?? '').trim() || 'Storyteller';
      const validRole = validateFamilyRole(role);

      const joined = await familyRepository.joinFamilyByCode({
        userId,
        inviteCode: cleanCode,
        displayName: cleanDisplay,
        role: validRole,
        voiceId,
      });
      if (!joined) throw notFound('No family matches that invite code.');
      return joined;
    },

    async getMyFamily({ familyId }) {
      const family = await familyRepository.getFamilyById({ familyId });
      if (!family) throw notFound(`Family "${familyId}" not found.`);
      const members = await familyRepository.listFamilyMembers({ familyId });
      return { family, members };
    },

    async renameFamily({ familyId, name }) {
      const cleanName = (name ?? '').trim();
      if (!cleanName) throw badRequest('Family name is required.');
      const updated = await familyRepository.updateFamily({ familyId, name: cleanName });
      if (!updated) throw notFound(`Family "${familyId}" not found.`);
      return updated;
    },

    async getFamilyStats({ familyId }) {
      const family = await familyRepository.getFamilyById({ familyId });
      if (!family) throw notFound(`Family "${familyId}" not found.`);
      return familyRepository.getFamilyStats({ familyId });
    },

    async addMember({ familyId, userId = null, displayName, role = 'storyteller', voiceId = null, avatarColor = null }) {
      const cleanDisplay = (displayName ?? '').trim();
      if (!cleanDisplay) throw badRequest('displayName is required.');
      const validRole = validateFamilyRole(role);

      return familyRepository.addFamilyMember({
        familyId,
        userId: userId || null,
        displayName: cleanDisplay,
        role: validRole,
        voiceId,
        avatarColor: avatarColor || null,
      });
    },

    async updateMember({ familyId, memberId, displayName, role, voiceId, avatarColor }) {
      const patch = {};
      if (displayName !== undefined) {
        const cleanDisplay = String(displayName).trim();
        if (!cleanDisplay) throw badRequest('displayName cannot be empty.');
        patch.displayName = cleanDisplay;
      }
      if (role !== undefined) patch.role = validateFamilyRole(role);
      if (voiceId !== undefined) patch.voiceId = voiceId;
      if (avatarColor !== undefined) patch.avatarColor = avatarColor || null;

      if (!Object.keys(patch).length) throw badRequest('No member fields provided to update.');
      const updated = await familyRepository.updateFamilyMember({ familyId, memberId, patch });
      if (!updated) throw notFound(`Family member "${memberId}" not found.`);
      return updated;
    },

    async removeMember({ familyId, memberId }) {
      const members = await familyRepository.listFamilyMembers({ familyId });
      if (!members.some((m) => m.id === memberId)) {
        throw notFound(`Family member "${memberId}" not found.`);
      }
      if (members.length <= 1) {
        throw badRequest('Cannot remove the last member of a family.');
      }
      await familyRepository.removeFamilyMember({ familyId, memberId });
      return { deleted: true, id: memberId };
    },
  };
}
