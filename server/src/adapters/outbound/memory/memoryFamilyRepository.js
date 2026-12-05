import crypto from 'node:crypto';
import { makeUuid } from '../../../domain/entities.js';

const clone = (v) => structuredClone(v);

const DEFAULT_FAMILY_ID = '00000000-0000-4000-8000-000000000010';
const DEFAULT_USER_ID = '00000000-0000-4000-8000-000000000001';
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeInviteCode() {
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += INVITE_ALPHABET[crypto.randomInt(0, INVITE_ALPHABET.length)];
  }
  return out;
}

/**
 * In-memory FamilyRepository adapter seeded with one dev family for zero-setup local runs.
 */
export function createMemoryFamilyRepository({ storyRepository = null } = {}) {
  const families = new Map([
    [
      DEFAULT_FAMILY_ID,
      {
        id: DEFAULT_FAMILY_ID,
        name: "Lola's Family",
        inviteCode: 'LITALE',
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
      const family = { id: familyId, name: familyName, inviteCode: makeInviteCode(), createdAt: now };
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

    async joinFamilyByCode({ userId, inviteCode, displayName, role, voiceId = null }) {
      const target = [...families.values()].find(
        (f) => f.inviteCode?.toUpperCase() === inviteCode.toUpperCase(),
      );
      if (!target) return null;

      const list = members.get(target.id) ?? [];
      const existing = list.find((m) => m.userId === userId);
      if (existing) {
        existing.displayName = displayName;
        existing.role = role;
        if (voiceId !== null) existing.voiceId = voiceId;
        return { family: clone(target), member: clone(existing) };
      }

      const member = {
        id: makeUuid(),
        familyId: target.id,
        userId,
        displayName,
        role,
        voiceId,
        createdAt: new Date().toISOString(),
      };
      list.push(member);
      members.set(target.id, list);
      return { family: clone(target), member: clone(member) };
    },

    /** Adds the family if it is not there yet; an existing family is left as it is. */
    async ensureFamily({ id, name }) {
      if (!families.has(id)) {
        families.set(id, { id, name, inviteCode: makeInviteCode(), createdAt: new Date().toISOString() });
      }
      return clone(families.get(id));
    },

    async getFamilyById({ familyId }) {
      const family = families.get(familyId);
      return family ? clone(family) : null;
    },

    async updateFamily({ familyId, name }) {
      const family = families.get(familyId);
      if (!family) return null;
      family.name = name;
      return clone(family);
    },

    async listFamilyMembers({ familyId }) {
      return clone(members.get(familyId) ?? []);
    },

    async addFamilyMember({ familyId, userId = null, displayName, role, voiceId = null, avatarColor = null }) {
      const list = members.get(familyId) ?? [];
      const member = {
        id: makeUuid(),
        familyId,
        userId,
        displayName,
        role,
        voiceId,
        avatarColor,
        createdAt: new Date().toISOString(),
      };
      list.push(member);
      members.set(familyId, list);
      return clone(member);
    },

    async updateFamilyMember({ familyId, memberId, patch }) {
      const list = members.get(familyId) ?? [];
      const target = list.find((m) => m.id === memberId);
      if (!target) return null;
      Object.assign(target, patch);
      return clone(target);
    },

    async removeFamilyMember({ familyId, memberId }) {
      const list = members.get(familyId) ?? [];
      members.set(
        familyId,
        list.filter((m) => m.id !== memberId),
      );
    },

    async getFamilyStats({ familyId }) {
      const memberCount = (members.get(familyId) ?? []).length;
      if (!storyRepository) {
        return { totalStories: 0, completedBooks: 0, totalArtworks: 0, memberCount };
      }
      const list = await storyRepository.listStories({ familyId });
      const completedBooks = list.filter((s) => s.status === 'illustrated').length;
      const totalArtworks = storyRepository.countFamilyArtworks
        ? storyRepository.countFamilyArtworks(familyId)
        : 0;
      return {
        totalStories: list.length,
        completedBooks,
        totalArtworks,
        memberCount,
      };
    },

    findMembershipByUserId(userIdOrObj) {
      const userId = typeof userIdOrObj === 'string' ? userIdOrObj : userIdOrObj?.userId;
      if (!userId) return null;
      for (const list of members.values()) {
        const match = list.find((m) => m.userId === userId);
        if (match) return clone(match);
      }
      return null;
    },
  };
}
