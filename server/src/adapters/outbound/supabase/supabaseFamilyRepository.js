function mapFamilyRow(row) {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
  };
}

function mapMemberRow(row) {
  return {
    id: row.id,
    familyId: row.family_id,
    userId: row.user_id,
    displayName: row.display_name,
    role: row.role,
    voiceId: row.voice_id ?? null,
    createdAt: row.created_at,
  };
}

/**
 * Supabase Postgres FamilyRepository adapter (`families` + `family_members`).
 */
export function createSupabaseFamilyRepository(supabase) {
  return {
    async createFamilyWithOwner({ familyId, userId, familyName, displayName, role, voiceId = null }) {
      const { data: famRow, error: famErr } = await supabase
        .from('families')
        .insert({ id: familyId, name: familyName })
        .select('*')
        .single();
      if (famErr) throw new Error(`Supabase createFamily failed: ${famErr.message}`);

      const { data: memRow, error: memErr } = await supabase
        .from('family_members')
        .insert({
          family_id: famRow.id,
          user_id: userId,
          display_name: displayName,
          role,
          voice_id: voiceId,
        })
        .select('*')
        .single();
      if (memErr) throw new Error(`Supabase createFamilyMember failed: ${memErr.message}`);

      return { family: mapFamilyRow(famRow), member: mapMemberRow(memRow) };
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

    async listFamilyMembers({ familyId }) {
      const { data, error } = await supabase
        .from('family_members')
        .select('*')
        .eq('family_id', familyId)
        .order('created_at', { ascending: true });
      if (error) throw new Error(`Supabase listFamilyMembers failed: ${error.message}`);
      return (data ?? []).map(mapMemberRow);
    },

    async addFamilyMember({ familyId, userId, displayName, role, voiceId = null }) {
      const { data, error } = await supabase
        .from('family_members')
        .insert({
          family_id: familyId,
          user_id: userId,
          display_name: displayName,
          role,
          voice_id: voiceId,
        })
        .select('*')
        .single();
      if (error) throw new Error(`Supabase addFamilyMember failed: ${error.message}`);
      return mapMemberRow(data);
    },
  };
}
