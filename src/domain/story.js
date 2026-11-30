/**
 * Pure domain entities & business rules for Litale.
 * Zero React, DOM, fetch, or storage imports allowed in `src/domain/`.
 *
 * NOTE: Draft shapes from Doria's AI/character work (Transcript, DraftScene,
 * ColoringPage, FamilyCharacter) are marked DRAFT and may change once agreed.
 */

export const STORY_STATUS = Object.freeze({
  RECORDED: 'recorded',
  REVIEWED: 'reviewed',
  CHARACTERS_APPROVED: 'characters_approved',
  ILLUSTRATED: 'illustrated',
});

export const CHARACTER_LIFE_STAGES = Object.freeze([
  'infant',
  'child',
  'teen',
  'adult',
  'middle_aged',
  'elderly',
]);

export const CHARACTER_VIEWS = Object.freeze(['face', 'full_body']);

export const COLORING_PAGE_STATUS = Object.freeze({
  READY_FOR_REVIEW: 'ready_for_review',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  FAILED: 'failed',
});

export const REQUIRED_SCENE_COUNT = 4;

/**
 * @typedef {Object} TranscriptWord  DRAFT (Doria · SpeechToText)
 * @property {string} word
 * @property {number} start   seconds
 * @property {number} end     seconds
 *
 * @typedef {Object} TranscriptData  DRAFT (Doria · SpeechToText)
 * @property {string} text
 * @property {TranscriptWord[]} words
 *
 * @typedef {Object} Scene
 * @property {string} id                 Stable sceneId (shared with Doria's parts)
 * @property {number} [position]         1..4 (Doria · SceneDivider draft)
 * @property {string} title              Short caption (UI fallback)
 * @property {string} text               What the child reads
 * @property {string} [visual]           Drawing description (Doria · SceneDivider draft)
 * @property {number} [sentence_start]   Draft boundary index
 * @property {number} [sentence_end]     Draft boundary index
 * @property {number} [audio_start]      Seconds (when transcript has timestamps)
 * @property {number} [audio_end]        Seconds (when transcript has timestamps)
 *
 * @typedef {Object} ColoringPage  (stored by main backend; paths in DB, signed URLs from API)
 * @property {string} generationId
 * @property {string} sceneId
 * @property {'ready_for_review'|'accepted'|'rejected'|'failed'} status
 * @property {string|null} raw_path
 * @property {string|null} page_path
 * @property {string|null} [imageUrl]       Short-lived signed URL for page_path
 * @property {number} width
 * @property {number} height
 * @property {string} model
 * @property {number} seed
 * @property {Array<{ characterId: string, life_stage: string }>} characters
 * @property {string} created_at
 * @property {string|null} error_message
 *
 * @typedef {Object} FamilyCharacter  DRAFT (Doria · FamilyCharacters)
 * @property {string} id
 * @property {string} familyId
 * @property {string} name
 * @property {'infant'|'child'|'teen'|'adult'|'middle_aged'|'elderly'} lifeStage
 * @property {string[]} referenceImages
 *
 * @typedef {Object} Stroke
 * @property {string} color
 * @property {number} size
 * @property {number[][]} points
 *
 * @typedef {Object} SceneArtwork
 * @property {Object<string,string>} fills
 * @property {Stroke[]} colorStrokes
 * @property {Stroke[]} drawStrokes
 * @property {string} caption
 *
 * @typedef {Object} Story
 * @property {string} id                 storyId
 * @property {string} [familyId]         familyId (shared with Doria's parts)
 * @property {string} title
 * @property {string} narratorName
 * @property {string|null} promptId
 * @property {number} durationSeconds
 * @property {string|null} audioUrl
 * @property {'recorded'|'reviewed'|'characters_approved'|'illustrated'} status
 * @property {boolean} [storyApproved]
 * @property {boolean} [charactersApproved]
 * @property {string[]} [approvedCharacterIds]
 * @property {string} createdAt
 * @property {string} [updatedAt]
 * @property {string[]} [transcript]          Paragraphs for current Review UI
 * @property {TranscriptData} [transcriptData] Doria draft shape ({ text, words })
 * @property {Scene[]} [scenes]
 * @property {Object<string,ColoringPage>} [coloringPages]  sceneId → coloring page
 * @property {Object<string,SceneArtwork>} [illustrations]  sceneId → child artwork
 *
 * @typedef {Object} Storyteller
 * @property {string} id
 * @property {string} familyId
 * @property {string} name
 * @property {string|null} voiceId
 *
 * @typedef {Object} WordTiming
 * @property {string} word
 * @property {number} startMs
 * @property {number} endMs
 */

export function buildStoryTitle({ narratorName = 'Lola', promptLabel = null, existingCount = 0 }) {
  return promptLabel
    ? `${narratorName}'s Tale: ${promptLabel}`
    : `${narratorName}'s Tale #${existingCount + 1}`;
}

export function normalizeScenes(scenes = []) {
  return scenes.map((scene, index) => ({
    ...scene,
    id: scene.id ?? `scene-${scene.position ?? index + 1}`,
    position: scene.position ?? index + 1,
    title: scene.title ?? `Scene ${scene.position ?? index + 1}`,
    text: (scene.text ?? '').trim(),
  }));
}

export function validateScenes(scenes) {
  if (!Array.isArray(scenes) || scenes.length === 0) {
    return { valid: false, error: 'Story draft has no scenes yet.' };
  }
  const normalized = normalizeScenes(scenes);
  if (normalized.some((scene) => !scene.text)) {
    return { valid: false, error: 'Every scene needs a few words before we draw the pictures.' };
  }
  return { valid: true, error: '', scenes: normalized };
}

export function transcriptToParagraphs(transcriptData) {
  if (Array.isArray(transcriptData)) return transcriptData;
  const raw = (transcriptData?.text ?? '').trim();
  if (!raw) return [];
  return raw
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function isReadableStory(story) {
  return Boolean(story?.scenes?.length);
}

export function isStoryApproved(story) {
  return Boolean(
    story?.storyApproved ||
      story?.status === STORY_STATUS.REVIEWED ||
      story?.status === STORY_STATUS.CHARACTERS_APPROVED ||
      story?.status === STORY_STATUS.ILLUSTRATED,
  );
}

export function areCharactersApproved(story) {
  return Boolean(
    story?.charactersApproved ||
      story?.status === STORY_STATUS.CHARACTERS_APPROVED ||
      story?.status === STORY_STATUS.ILLUSTRATED,
  );
}

/**
 * Workflow rule (from Doria handoff):
 * Final coloring pages are generated ONLY after both the story and its characters are approved.
 */
export function canGenerateColoringPages(story) {
  return isStoryApproved(story) && areCharactersApproved(story);
}

export function applyApprovedDraft(story, { transcript, transcriptData, scenes }) {
  return {
    ...story,
    transcript,
    ...(transcriptData ? { transcriptData } : {}),
    scenes: normalizeScenes(scenes),
    storyApproved: true,
    status: STORY_STATUS.REVIEWED,
  };
}

export function applyApprovedCharacters(story, { characterIds = [] }) {
  const approvedStory = isStoryApproved(story);
  return {
    ...story,
    approvedCharacterIds: [...characterIds],
    charactersApproved: true,
    status: approvedStory ? STORY_STATUS.CHARACTERS_APPROVED : story.status,
  };
}

export function applyColoringPage(story, coloringPage) {
  const existingHistory = story.coloringPageHistory?.[coloringPage.sceneId] ?? [];
  return {
    ...story,
    coloringPages: {
      ...(story.coloringPages ?? {}),
      [coloringPage.sceneId]: coloringPage,
    },
    coloringPageHistory: {
      ...(story.coloringPageHistory ?? {}),
      [coloringPage.sceneId]: [...existingHistory, coloringPage],
    },
  };
}

export function applyIllustrations(story, { scenes, illustrations }) {
  return {
    ...story,
    scenes: story.scenes?.length ? story.scenes : scenes,
    illustrations,
    status: STORY_STATUS.ILLUSTRATED,
  };
}

export function sortStoriesNewestFirst(stories) {
  return [...stories].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
}

export function upsertStoryInList(stories, saved) {
  return stories.some((s) => s.id === saved.id)
    ? stories.map((s) => (s.id === saved.id ? saved : s))
    : [saved, ...stories];
}
