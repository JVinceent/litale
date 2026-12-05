function mapFamilyRow(row) {
  return {
    id: row.id,
    name: row.name,
    inviteCode: row.invite_code ?? null,
    createdAt: row.created_at,
  };
}

function mapMemberRow(row) {
  return {
    id: row.id,
    familyId: row.family_id,
    userId: row.user_id ?? null,
    displayName: row.display_name,
    role: row.role,
    voiceId: row.voice_id ?? null,
    avatarColor: row.avatar_color ?? null,
    createdAt: row.created_at,
  };
}

/**
 * Supabase Postgres FamilyRepository adapter (`families` + `family_members` + Postgres RPCs).
 */
export function createSupabaseFamilyRepository(supabase) {
  return {
    async createFamilyWithOwner({ familyId, userId, familyName, displayName, role, voiceId = null }) {
      const { data, error } = await supabase.rpc('create_family_with_owner', {
        p_family_id: familyId,
        p_user_id: userId,
        p_family_name: familyName,
        p_display_name: displayName,
        p_role: role,
        p_voice_id: voiceId,
      });
      if (error) throw new Error(`Supabase createFamilyWithOwner failed: ${error.message}`);
      return {
        family: mapFamilyRow(data.family),
        member: mapMemberRow(data.member),
      };
    },

    async joinFamilyByCode({ userId, inviteCode, displayName, role, voiceId = null }) {
      const { data, error } = await supabase.rpc('join_family_by_code', {
        p_user_id: userId,
        p_invite_code: inviteCode,
        p_display_name: displayName,
        p_role: role,
        p_voice_id: voiceId,
      });
      if (error) {
        if (error.code === 'P0002' || /invite code/i.test(error.message)) return null;
        throw new Error(`Supabase joinFamilyByCode failed: ${error.message}`);
      }
      return {
        family: mapFamilyRow(data.family),
        member: mapMemberRow(data.member),
      };
    },

    /** Adds the family if it is not there yet; an existing family is left as it is. */
    async ensureFamily({ id, name }) {
      const { error } = await supabase
        .from('families')
        .upsert({ id, name }, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw new Error(`Supabase ensureFamily failed: ${error.message}`);
      return this.getFamilyById({ familyId: id });
    },

    async getFamilyById({ familyId }) {
      const { data, error } = await supabase.from('families').select('*').eq('id', familyId).maybeSingle();
      if (error) throw new Error(`Supabase getFamilyById failed: ${error.message}`);
      return data ? mapFamilyRow(data) : null;
    },

    async updateFamily({ familyId, name }) {
      const { data, error } = await supabase
        .from('families')
        .update({ name })
        .eq('id', familyId)
        .select('*')
        .maybeSingle();
      if (error) throw new Error(`Supabase updateFamily failed: ${error.message}`);
      return data ? mapFamilyRow(data) : null;
    },

    async listFamilyMembers({ familyId }) {
      const { data, error } = await supabase
        .from('family_members')
        .select('*')
        .eq('family_id', familyId)
        .order('created_at', { ascending: true });
      if (error) throw new Error(`Supabase listFamilyMembers failed: ${error.message}`);
      return (data ?? []).map(mapMemberRow);
    },

    async addFamilyMember({ familyId, userId = null, displayName, role, voiceId = null, avatarColor = null }) {
      const payload = {
        family_id: familyId,
        user_id: userId,
        display_name: displayName,
        role,
        voice_id: voiceId,
        ...(avatarColor ? { avatar_color: avatarColor } : {}),
      };
      const { data, error } = await supabase
        .from('family_members')
        .insert(payload)
        .select('*')
        .single();
      if (error) throw new Error(`Supabase addFamilyMember failed: ${error.message}`);
      return mapMemberRow(data);
    },

    async updateFamilyMember({ familyId, memberId, patch }) {
      const rowPatch = {};
      if (patch.displayName !== undefined) rowPatch.display_name = patch.displayName;
      if (patch.role !== undefined) rowPatch.role = patch.role;
      if (patch.voiceId !== undefined) rowPatch.voice_id = patch.voiceId;
      if (patch.avatarColor !== undefined) rowPatch.avatar_color = patch.avatarColor;

      const { data, error } = await supabase
        .from('family_members')
        .update(rowPatch)
        .eq('id', memberId)
        .eq('family_id', familyId)
        .select('*')
        .maybeSingle();
      if (error) throw new Error(`Supabase updateFamilyMember failed: ${error.message}`);
      return data ? mapMemberRow(data) : null;
    },

    async removeFamilyMember({ familyId, memberId }) {
      const { error } = await supabase
        .from('family_members')
        .delete()
        .eq('id', memberId)
        .eq('family_id', familyId);
      if (error) throw new Error(`Supabase removeFamilyMember failed: ${error.message}`);
    },

    async getFamilyStats({ familyId }) {
      const { data, error } = await supabase.rpc('get_family_stats', { p_family_id: familyId });
      if (error) throw new Error(`Supabase getFamilyStats failed: ${error.message}`);
      return {
        totalStories: Number(data?.totalStories ?? 0),
        completedBooks: Number(data?.completedBooks ?? 0),
        totalArtworks: Number(data?.totalArtworks ?? 0),
        memberCount: Number(data?.memberCount ?? 0),
      };
    },

    async findMembershipByUserId(userIdOrObj) {
      const userId = typeof userIdOrObj === 'string' ? userIdOrObj : userIdOrObj?.userId;
      if (!userId) return null;
      const { data, error } = await supabase
        .from('family_members')
        .select('*')
        .eq('user_id', userId)
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(`Supabase findMembershipByUserId failed: ${error.message}`);
      return data ? mapMemberRow(data) : null;
    },
  };
}
