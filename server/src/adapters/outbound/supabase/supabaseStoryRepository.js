/** A scenes row -> a scene. The Tagalog sentence is kept in details.textTl (no column for it). */
export function mapSceneRow(row) {
  const textTl = row.details?.textTl;
  return {
    ...(typeof textTl === 'string' && textTl ? { textTl } : {}),
    id: row.id,
    position: row.position,
    title: row.title ?? `Scene ${row.position}`,
    text: row.text,
    visual: row.visual ?? '',
    audio_start: row.audio_start ?? null,
    audio_end: row.audio_end ?? null,
    characters: row.characters ?? [],
    setting: row.setting ?? null,
    time: row.time_of_day ?? null,
    objects: row.objects ?? [],
    details: row.details ?? {},
  };
}

/** A scene -> a scenes row. A Tagalog sentence goes into details.textTl. */
export function toSceneRow(scene, index, storyId) {
  const details = { ...(scene.details ?? {}) };
  if (typeof scene.textTl === 'string' && scene.textTl) details.textTl = scene.textTl;
  return {
    id: scene.id,
    story_id: storyId,
    position: scene.position ?? index + 1,
    title: scene.title ?? `Scene ${scene.position ?? index + 1}`,
    text: scene.text,
    visual: scene.visual ?? '',
    audio_start: scene.audio_start ?? null,
    audio_end: scene.audio_end ?? null,
    characters: scene.characters ?? [],
    setting: scene.setting ?? null,
    time_of_day: scene.time ?? null,
    objects: scene.objects ?? [],
    details,
  };
}

function mapStoryRow(row, sceneRows = []) {
  return {
    id: row.id,
    familyId: row.family_id,
    title: row.title,
    narratorName: row.narrator_name,
    promptId: row.prompt_id ?? null,
    durationSeconds: row.duration_seconds ?? 0,
    audio_path: row.audio_path ?? null,
    status: row.status,
    storyApproved: Boolean(row.story_approved),
    charactersApproved: Boolean(row.characters_approved),
    approvedCharacterIds: row.approved_character_ids ?? [],
    transcript: row.transcript ? row.transcript.split(/\n{2,}/).filter(Boolean) : undefined,
    word_timings: row.word_timings ?? null,
    storyCharacters: row.story_characters ?? [],
    storyNotes: row.story_notes ?? null,
    scenes: sceneRows.length ? sceneRows.sort((a, b) => a.position - b.position).map(mapSceneRow) : undefined,
    illustrations: row.illustrations ?? {},
    coloringPages: row.kept_pages ?? {},
    coloringPageHistory: row.page_history ?? {},
    cover: row.cover ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? undefined,
  };
}

function mapColoringPageRow(row) {
  return {
    generationId: row.generation_id,
    sceneId: row.scene_id,
    status: row.status,
    raw_path: row.raw_path ?? null,
    page_path: row.page_path ?? null,
    width: row.width,
    height: row.height,
    model: row.model,
    seed: row.seed,
    characters: row.characters ?? [],
    created_at: row.created_at,
    error_message: row.error_message ?? null,
  };
}

function toStoryRow(story) {
  const transcriptText = Array.isArray(story.transcript)
    ? story.transcript.join('\n\n')
    : (story.transcriptData?.text ?? story.transcript ?? null);

  return {
    id: story.id,
    family_id: story.familyId,
    title: story.title,
    narrator_name: story.narratorName,
    prompt_id: story.promptId ?? null,
    duration_seconds: story.durationSeconds ?? 0,
    audio_path: story.audio_path ?? null,
    status: story.status,
    story_approved: Boolean(story.storyApproved),
    characters_approved: Boolean(story.charactersApproved),
    approved_character_ids: story.approvedCharacterIds ?? [],
    transcript: transcriptText,
    word_timings: story.word_timings ?? story.transcriptData?.words ?? null,
    story_characters: story.storyCharacters ?? [],
    story_notes: story.storyNotes ?? {},
    illustrations: story.illustrations ?? {},
    kept_pages: story.coloringPages ?? {},
    page_history: story.coloringPageHistory ?? {},
    cover: story.cover ?? null,
    updated_at: story.updatedAt ?? new Date().toISOString(),
  };
}

/**
 * Supabase Postgres StoryRepository adapter.
 * Stores file paths only (never public URLs). Character tables are managed separately.
 */
export function createSupabaseStoryRepository(supabase) {
  const syncScenes = async (storyId, scenes) => {
    if (!Array.isArray(scenes)) return;
    // Scenes no longer in the story are removed first, so they do not stay forever and their
    // positions are free for the scenes being saved.
    const keep = scenes.map((scene) => scene.id).filter(Boolean);
    let removal = supabase.from('scenes').delete().eq('story_id', storyId);
    if (keep.length) removal = removal.not('id', 'in', `(${keep.join(',')})`);
    const { error: removeError } = await removal;
    if (removeError) throw new Error(`Supabase scenes cleanup failed: ${removeError.message}`);

    const rows = scenes.map((scene, index) => toSceneRow(scene, index, storyId));
    if (!rows.length) return;
    const { error } = await supabase.from('scenes').upsert(rows, { onConflict: 'story_id,position' });
    if (error) throw new Error(`Supabase scenes upsert failed: ${error.message}`);
  };

  return {
    async listStories({ familyId }) {
      const { data, error } = await supabase
        .from('stories')
        .select('*, scenes(*)')
        .eq('family_id', familyId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(`Supabase listStories failed: ${error.message}`);
      return (data ?? []).map((row) => mapStoryRow(row, row.scenes ?? []));
    },

    async getStoryById({ familyId, storyId }) {
      const { data, error } = await supabase
        .from('stories')
        .select('*, scenes(*)')
        .eq('id', storyId)
        .eq('family_id', familyId)
        .maybeSingle();
      if (error) throw new Error(`Supabase getStoryById failed: ${error.message}`);
      return data ? mapStoryRow(data, data.scenes ?? []) : null;
    },

    async createStory(story) {
      const { data, error } = await supabase
        .from('stories')
        .insert({ ...toStoryRow(story), created_at: story.createdAt ?? new Date().toISOString() })
        .select('*')
        .single();
      if (error) throw new Error(`Supabase createStory failed: ${error.message}`);
      await syncScenes(data.id, story.scenes);
      return this.getStoryById({ familyId: story.familyId, storyId: data.id });
    },

    async saveStory(story) {
      const { error } = await supabase
        .from('stories')
        .update(toStoryRow(story))
        .eq('id', story.id)
        .eq('family_id', story.familyId);
      if (error) throw new Error(`Supabase saveStory failed: ${error.message}`);
      await syncScenes(story.id, story.scenes);
      return this.getStoryById({ familyId: story.familyId, storyId: story.id });
    },

    async deleteStory({ familyId, storyId }) {
      const { error } = await supabase
        .from('stories')
        .delete()
        .eq('id', storyId)
        .eq('family_id', familyId);
      if (error) throw new Error(`Supabase deleteStory failed: ${error.message}`);
    },

    async saveColoringPage({ familyId, storyId, page }) {
      const row = {
        generation_id: page.generationId,
        scene_id: page.sceneId,
        story_id: storyId,
        family_id: familyId,
        status: page.status,
        raw_path: page.raw_path,
        page_path: page.page_path,
        width: page.width,
        height: page.height,
        model: page.model,
        seed: page.seed,
        characters: page.characters ?? [],
        created_at: page.created_at,
        error_message: page.error_message ?? null,
      };
      const { data, error } = await supabase.from('coloring_pages').insert(row).select('*').single();
      if (error) throw new Error(`Supabase saveColoringPage failed: ${error.message}`);
      return mapColoringPageRow(data);
    },

    async listColoringPages({ familyId, storyId, sceneId }) {
      let query = supabase
        .from('coloring_pages')
        .select('*')
        .eq('family_id', familyId)
        .eq('story_id', storyId)
        .order('created_at', { ascending: false });
      if (sceneId) query = query.eq('scene_id', sceneId);
      const { data, error } = await query;
      if (error) throw new Error(`Supabase listColoringPages failed: ${error.message}`);
      return (data ?? []).map(mapColoringPageRow);
    },

    async updateColoringPageStatus({ familyId, storyId, sceneId, generationId, status }) {
      const { data, error } = await supabase
        .from('coloring_pages')
        .update({ status })
        .eq('generation_id', generationId)
        .eq('scene_id', sceneId)
        .eq('story_id', storyId)
        .eq('family_id', familyId)
        .select('*')
        .maybeSingle();
      if (error) throw new Error(`Supabase updateColoringPageStatus failed: ${error.message}`);
      return data ? mapColoringPageRow(data) : null;
    },

    async saveArtwork(artwork) {
      const { data, error } = await supabase
        .from('artworks')
        .insert({
          id: artwork.id,
          family_id: artwork.familyId,
          scene_id: artwork.sceneId,
          artwork_path: artwork.artwork_path,
          created_at: artwork.createdAt ?? new Date().toISOString(),
        })
        .select('*')
        .single();
      if (error) throw new Error(`Supabase saveArtwork failed: ${error.message}`);
      return {
        id: data.id,
        familyId: data.family_id,
        sceneId: data.scene_id,
        artwork_path: data.artwork_path,
        createdAt: data.created_at,
      };
    },

    async listArtworks({ familyId, sceneId }) {
      const { data, error } = await supabase
        .from('artworks')
        .select('*')
        .eq('family_id', familyId)
        .eq('scene_id', sceneId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(`Supabase listArtworks failed: ${error.message}`);
      return (data ?? []).map((row) => ({
        id: row.id,
        familyId: row.family_id,
        sceneId: row.scene_id,
        artwork_path: row.artwork_path,
        createdAt: row.created_at,
      }));
    },
  };
}
