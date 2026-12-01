function mapCharacterRow(row) {
  return {
    id: row.id,
    familyId: row.family_id,
    name: row.name,
    design: row.design,
    isDefault: Boolean(row.is_default),
    isCustomized: Boolean(row.is_customized),
    templateKey: row.template_key ?? null,
    defaultExpression: row.default_expression ?? 'happy',
    stages: row.stages ?? {},
    referencePaths: row.reference_paths ?? {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toCharacterRow(character) {
  return {
    id: character.id,
    family_id: character.familyId,
    name: character.name,
    design: character.design,
    is_default: Boolean(character.isDefault),
    is_customized: Boolean(character.isCustomized),
    template_key: character.templateKey ?? null,
    default_expression: character.defaultExpression ?? 'happy',
    stages: character.stages ?? {},
    reference_paths: character.referencePaths ?? {},
    updated_at: character.updatedAt ?? new Date().toISOString(),
  };
}

/**
 * Supabase Postgres CharacterRepository adapter (`public.family_characters`).
 * Stores relative storage paths only; short-lived signed URLs are issued by characterService.
 */
export function createSupabaseCharacterRepository(supabase) {
  return {
    async listCharacters({ familyId }) {
      const { data, error } = await supabase
        .from('family_characters')
        .select('*')
        .eq('family_id', familyId)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: true });
      if (error) throw new Error(`Supabase listCharacters failed: ${error.message}`);
      return (data ?? []).map(mapCharacterRow);
    },

    async getCharacterById({ familyId, characterId }) {
      const { data, error } = await supabase
        .from('family_characters')
        .select('*')
        .eq('id', characterId)
        .eq('family_id', familyId)
        .maybeSingle();
      if (error) throw new Error(`Supabase getCharacterById failed: ${error.message}`);
      return data ? mapCharacterRow(data) : null;
    },

    async createCharacter(character) {
      const { data, error } = await supabase
        .from('family_characters')
        .insert({
          ...toCharacterRow(character),
          created_at: character.createdAt ?? new Date().toISOString(),
        })
        .select('*')
        .single();
      if (error) throw new Error(`Supabase createCharacter failed: ${error.message}`);
      return mapCharacterRow(data);
    },

    async saveCharacter(character) {
      const { data, error } = await supabase
        .from('family_characters')
        .update(toCharacterRow(character))
        .eq('id', character.id)
        .eq('family_id', character.familyId)
        .select('*')
        .single();
      if (error) throw new Error(`Supabase saveCharacter failed: ${error.message}`);
      return mapCharacterRow(data);
    },

    async deleteCharacter({ familyId, characterId }) {
      const { error } = await supabase
        .from('family_characters')
        .delete()
        .eq('id', characterId)
        .eq('family_id', familyId);
      if (error) throw new Error(`Supabase deleteCharacter failed: ${error.message}`);
    },
  };
}
