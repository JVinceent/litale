import { makeUuid } from '../../../domain/entities.js';

const clone = (v) => structuredClone(v);

const DEFAULT_FAMILY_ID = '00000000-0000-4000-8000-000000000010';
const DEFAULT_USER_ID = '00000000-0000-4000-8000-000000000001';

/**
 * In-memory FamilyRepository adapter seeded with one dev family for zero-setup local runs.
 */
export function createMemoryFamilyRepository() {
  const families = new Map([
    [
      DEFAULT_FAMILY_ID,
      {
        id: DEFAULT_FAMILY_ID,
        name: "Lola's Family",
        createdAt: new Date().toISOString(),
      },
    ],
  ]);

  const members = new Map([
    [
      DEFAULT_FAMILY_ID,
      [
        {
          id: makeUuid(),
          familyId: DEFAULT_FAMILY_ID,
          userId: DEFAULT_USER_ID,
          displayName: 'Lola',
          role: 'storyteller',
          voiceId: null,
          createdAt: new Date().toISOString(),
        },
      ],
    ],
  ]);

  return {
    async createFamilyWithOwner({ familyId, userId, familyName, displayName, role, voiceId = null }) {
      const now = new Date().toISOString();
      const family = { id: familyId, name: familyName, createdAt: now };
      const member = {
        id: makeUuid(),
        familyId,
        userId,
        displayName,
        role,
        voiceId,
        createdAt: now,
      };
      families.set(familyId, family);
      members.set(familyId, [member]);
      return { family: clone(family), member: clone(member) };
    },

    /** Adds the family if it is not there yet; an existing family is left as it is. */
    async ensureFamily({ id, name }) {
      if (!families.has(id)) families.set(id, { id, name, createdAt: new Date().toISOString() });
      return clone(families.get(id));
    },

    async getFamilyById({ familyId }) {
      const family = families.get(familyId);
      return family ? clone(family) : null;
    },

    async listFamilyMembers({ familyId }) {
      return clone(members.get(familyId) ?? []);
    },

    async addFamilyMember({ familyId, userId, displayName, role, voiceId = null }) {
      const list = members.get(familyId) ?? [];
      const member = {
        id: makeUuid(),
        familyId,
        userId,
        displayName,
        role,
        voiceId,
        createdAt: new Date().toISOString(),
      };
      list.push(member);
      members.set(familyId, list);
      return clone(member);
    },

    findMembershipByUserId(userId) {
      for (const list of members.values()) {
        const match = list.find((m) => m.userId === userId);
        if (match) return clone(match);
      }
      return null;
    },
  };
}
