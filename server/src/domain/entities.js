import crypto from 'node:crypto';

export const STORY_STATUS = Object.freeze({
  RECORDED: 'recorded',
  REVIEWED: 'reviewed',
  CHARACTERS_APPROVED: 'characters_approved',
  ILLUSTRATED: 'illustrated',
});

export const LIFE_STAGES = Object.freeze([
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

export const FAMILY_ROLES = Object.freeze(['storyteller', 'guardian', 'child']);

export const REVIEWABLE_COLORING_STATUSES = Object.freeze([
  COLORING_PAGE_STATUS.ACCEPTED,
  COLORING_PAGE_STATUS.REJECTED,
]);

export function validateColoringPageReviewStatus(status) {
  if (!REVIEWABLE_COLORING_STATUSES.includes(status)) {
    const err = new Error(`Invalid review status "${status}". Expected "accepted" or "rejected".`);
    err.statusCode = 400;
    throw err;
  }
  return status;
}

export function validateFamilyRole(role = 'storyteller') {
  if (!FAMILY_ROLES.includes(role)) {
    const err = new Error(`Invalid role "${role}". Expected one of: ${FAMILY_ROLES.join(', ')}.`);
    err.statusCode = 400;
    throw err;
  }
  return role;
}

// A story has as many scenes as it really has, from 1 to 4. Scenes are never invented to fill a count.
export const MIN_SCENES = 1;
export const MAX_SCENES = 4;
export const MAX_REFERENCE_IMAGES = 4;

export function makeUuid() {
  return crypto.randomUUID();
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
 * Workflow rule: final coloring pages can only be generated after
 * BOTH the story and its characters are approved.
 */
export function canGenerateColoringPages(story) {
  return isStoryApproved(story) && areCharactersApproved(story);
}

const optionalText = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null);

// Facts the story understanding step adds to each character. Kept when present, never required,
// so older stories without them still load.
const CHARACTER_FACTS = ['kind', 'gender', 'genderProof', 'knownLook', 'look', 'outfit', 'outfitStatus', 'work', 'ageThen', 'ageNow', 'coupleWith'];

/** Copies the listed keys that hold a non-empty string. */
const pickText = (source, keys) =>
  Object.fromEntries(keys.map((k) => [k, optionalText(source[k])]).filter(([, v]) => v !== null));

/** Story-level people from the SceneDivider. Ids such as "char_001" are local to the story. */
function prepareStoryCharacters(characters) {
  if (!Array.isArray(characters)) return [];
  return characters
    .filter((c) => c && typeof c.id === 'string')
    .map((c) => ({
      id: c.id,
      role: optionalText(c.role) ?? 'person',
      name: optionalText(c.name),
      clothing: optionalText(c.clothing),
      ...pickText(c, CHARACTER_FACTS),
    }));
}

/** Who is visible in one scene, with their action and the model's suggested life stage. */
function prepareSceneCharacters(characters) {
  if (!Array.isArray(characters)) return [];
  return characters
    .filter((c) => c && typeof c.character_id === 'string')
    .map((c) => ({
      character_id: c.character_id,
      life_stage: optionalText(c.life_stage) ?? 'unknown',
      action: optionalText(c.action) ?? '',
      ...pickText(c, ['where', 'status', 'kind']),
    }));
}

/** Scene facts from story understanding (place, weather, feelings...). Plain data, kept as given. */
const prepareSceneDetails = (details) =>
  details && typeof details === 'object' && !Array.isArray(details) ? structuredClone(details) : {};

/**
 * Validates SceneDivider output (1 to 4 scenes) and strips `sentence_start` / `sentence_end`
 * (used for validation only, never stored in DB). Keeps the story's characters and each
 * scene's structured details (characters, setting, time, objects) for the prompt builder.
 */
export function validateAndPrepareScenes(divided) {
  const count = Array.isArray(divided?.scenes) ? divided.scenes.length : 0;
  if (count < MIN_SCENES || count > MAX_SCENES) {
    throw new Error(`A story needs ${MIN_SCENES} to ${MAX_SCENES} scenes, received ${count}.`);
  }

  const scenes = divided.scenes.map((raw, index) => {
    const expectedPos = index + 1;
    const position = raw.position ?? expectedPos;
    if (position !== expectedPos) {
      throw new Error(`Expected scene position ${expectedPos}, received ${position}.`);
    }
    if (
      raw.sentence_start != null &&
      raw.sentence_end != null &&
      raw.sentence_start > raw.sentence_end
    ) {
      throw new Error(`Invalid sentence range on scene ${position}.`);
    }
    const text = (raw.text ?? '').trim();
    if (!text) {
      throw new Error(`Scene ${position} is missing readable text.`);
    }

    return {
      id: raw.id ?? makeUuid(),
      position,
      title: raw.title ?? `Scene ${position}`,
      text,
      // The Tagalog version, when there is one (demo presets; bilingual drafts).
      ...(typeof raw.textTl === 'string' && raw.textTl.trim() ? { textTl: raw.textTl.trim() } : {}),
      visual: (raw.visual ?? text).trim(),
      audio_start: raw.audio_start ?? null,
      audio_end: raw.audio_end ?? null,
      characters: prepareSceneCharacters(raw.characters),
      setting: optionalText(raw.setting),
      time: optionalText(raw.time),
      objects: Array.isArray(raw.objects) ? raw.objects.map(optionalText).filter(Boolean) : [],
      details: prepareSceneDetails(raw.details),
    };
  });

  return {
    title: (divided.title ?? '').trim() || 'Untitled Tale',
    characters: prepareStoryCharacters(divided.characters),
    scenes,
  };
}

export function buildColoringPageRecord({
  generationId = makeUuid(),
  sceneId,
  status,
  rawPath = null,
  pagePath = null,
  width = 1024,
  height = 1024,
  model = 'unknown',
  seed = 0,
  characters = [],
  createdAt = new Date().toISOString(),
  errorMessage = null,
}) {
  const isFailed = status === COLORING_PAGE_STATUS.FAILED;
  return {
    generationId,
    sceneId,
    status,
    raw_path: isFailed ? null : rawPath,
    page_path: isFailed ? null : pagePath,
    width,
    height,
    model,
    seed,
    characters: characters.map((c) => ({
      characterId: c.characterId,
      life_stage: c.life_stage ?? c.lifeStage,
    })),
    created_at: createdAt,
    error_message: isFailed ? (errorMessage || 'Generation failed') : null,
  };
}

export function mimeTypeToAudioExt(mimeType = '') {
  const lower = mimeType.toLowerCase();
  if (lower.includes('mp4') || lower.includes('m4a')) return 'm4a';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  if (lower.includes('wav')) return 'wav';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('flac')) return 'flac';
  return 'webm';
}
