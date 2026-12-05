/**
 * REST HTTP FamilyPort adapter.
 * Calls Litale's `/api/families*` endpoints and keeps stored session metadata synced after onboarding.
 */
export function createHttpFamilyAdapter(httpClient, { sessionStore = null } = {}) {
  const syncSessionWithFamily = (result) => {
    if (!sessionStore || !result?.family?.id) return;
    const stored = sessionStore.get();
    if (!stored) return;
    sessionStore.set({
      ...stored,
      familyId: result.family.id,
      needsOnboarding: false,
      user: {
        ...(stored.user ?? {}),
        familyId: result.family.id,
        name: result.member?.displayName || stored.user?.name || 'Storyteller',
      },
    });
  };

  return {
    async createFamily({ name, displayName, role = 'storyteller', voiceId = null }) {
      const result = await httpClient.postJson('/api/families', {
        name,
        displayName,
        role,
        voiceId,
      });
      syncSessionWithFamily(result);
      return result;
    },

    async joinFamily({ inviteCode, displayName, role = 'storyteller', voiceId = null }) {
      const result = await httpClient.postJson('/api/families/join', {
        inviteCode,
        displayName,
        role,
        voiceId,
      });
      syncSessionWithFamily(result);
      return result;
    },

    async getMyFamily() {
      return httpClient.get('/api/families/me');
    },

    async getFamilyStats() {
      return httpClient.get('/api/families/stats');
    },

    async addMember({ displayName, role = 'storyteller', voiceId = null, avatarColor = null }) {
      return httpClient.postJson('/api/families/members', {
        displayName,
        role,
        voiceId,
        avatarColor,
      });
    },

    async updateMember({ memberId, displayName, role, voiceId, avatarColor }) {
      return httpClient.patchJson(`/api/families/members/${encodeURIComponent(memberId)}`, {
        ...(displayName !== undefined ? { displayName } : {}),
        ...(role !== undefined ? { role } : {}),
        ...(voiceId !== undefined ? { voiceId } : {}),
        ...(avatarColor !== undefined ? { avatarColor } : {}),
      });
    },

    async removeMember({ memberId }) {
      return httpClient.delete(`/api/families/members/${encodeURIComponent(memberId)}`);
    },
  };
}
