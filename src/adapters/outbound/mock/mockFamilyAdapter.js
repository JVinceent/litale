const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeCode() {
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return code;
}

/**
 * Mock FamilyPort adapter for offline UI work (`VITE_API_MODE=mock`) and unit tests.
 * Includes a seeded family with invite code `LITALE` so Join Family can be tested offline.
 */
export function createMockFamilyAdapter({ onFamilyLinked = null } = {}) {
  const families = new Map([
    [
      'local-family',
      {
        id: 'local-family',
        name: 'Litale Family',
        inviteCode: 'LITALE',
        createdAt: new Date().toISOString(),
      },
    ],
  ]);

  const membersByFamily = new Map([
    [
      'local-family',
      [
        {
          id: 'local-member-1',
          familyId: 'local-family',
          userId: 'local-lola',
          displayName: 'Lola',
          role: 'storyteller',
          voiceId: null,
          createdAt: new Date().toISOString(),
        },
      ],
    ],
  ]);

  let activeFamilyId = 'local-family';

  return {
    async createFamily({ name, displayName, role = 'storyteller', voiceId = null }) {
      const id = `local-fam-${Date.now()}`;
      const family = {
        id,
        name: name.trim(),
        inviteCode: makeCode(),
        createdAt: new Date().toISOString(),
      };
      const member = {
        id: `local-mem-${Date.now()}`,
        familyId: id,
        userId: 'local-user',
        displayName: (displayName ?? '').trim() || 'Storyteller',
        role,
        voiceId,
        createdAt: new Date().toISOString(),
      };
      families.set(id, family);
      membersByFamily.set(id, [member]);
      activeFamilyId = id;
      onFamilyLinked?.({ family, member });
      return { family: { ...family }, member: { ...member } };
    },

    async joinFamily({ inviteCode, displayName, role = 'storyteller', voiceId = null }) {
      const clean = String(inviteCode ?? '').trim().toUpperCase();
      const target = [...families.values()].find((f) => f.inviteCode.toUpperCase() === clean);
      if (!target) {
        throw new Error('No family matches that invite code.');
      }
      const member = {
        id: `local-mem-${Date.now()}`,
        familyId: target.id,
        userId: 'local-user',
        displayName: (displayName ?? '').trim() || 'Storyteller',
        role,
        voiceId,
        createdAt: new Date().toISOString(),
      };
      const list = membersByFamily.get(target.id) ?? [];
      list.push(member);
      membersByFamily.set(target.id, list);
      activeFamilyId = target.id;
      onFamilyLinked?.({ family: target, member });
      return { family: { ...target }, member: { ...member } };
    },

    async getMyFamily() {
      const family = families.get(activeFamilyId) ?? [...families.values()][0];
      return {
        family: { ...family },
        members: (membersByFamily.get(family.id) ?? []).map((m) => ({ ...m })),
      };
    },

    async getFamilyStats() {
      return {
        totalStories: 0,
        completedBooks: 0,
        totalArtworks: 0,
        memberCount: (membersByFamily.get(activeFamilyId) ?? []).length,
      };
    },

    async addMember({ displayName, role = 'storyteller', voiceId = null, avatarColor = null }) {
      const list = membersByFamily.get(activeFamilyId) ?? [];
      const member = {
        id: `local-mem-${Date.now()}-${Math.round(Math.random() * 1e4)}`,
        familyId: activeFamilyId,
        userId: null,
        displayName: displayName.trim(),
        role,
        voiceId,
        avatarColor,
        createdAt: new Date().toISOString(),
      };
      list.push(member);
      membersByFamily.set(activeFamilyId, list);
      return { ...member };
    },

    async updateMember({ memberId, displayName, role, voiceId, avatarColor }) {
      const list = membersByFamily.get(activeFamilyId) ?? [];
      const target = list.find((m) => m.id === memberId);
      if (!target) throw new Error('Profile not found.');
      if (displayName !== undefined) target.displayName = displayName.trim();
      if (role !== undefined) target.role = role;
      if (voiceId !== undefined) target.voiceId = voiceId;
      if (avatarColor !== undefined) target.avatarColor = avatarColor;
      return { ...target };
    },

    async removeMember({ memberId }) {
      const list = membersByFamily.get(activeFamilyId) ?? [];
      if (list.length <= 1) throw new Error('Cannot remove the last member of a family.');
      membersByFamily.set(
        activeFamilyId,
        list.filter((m) => m.id !== memberId),
      );
      return { deleted: true, id: memberId };
    },
  };
}
