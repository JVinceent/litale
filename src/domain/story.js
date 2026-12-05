/**
 * Pure domain entities & business rules for Litale.
 * Zero React, DOM, fetch, or storage imports allowed in `src/domain/`.
 *
 * NOTE: AI/character data shapes (Transcript, DraftScene,
 * ColoringPage, FamilyCharacter) follow the shared backend API contract.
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

// A story has as many scenes as it really has, from 1 to 4. Scenes are never invented.
export const MIN_SCENES = 1;
export const MAX_SCENES = 4;

/**
 * @typedef {Object} TranscriptWord  (SpeechToText)
 * @property {string} word
 * @property {number} start   seconds
 * @property {number} end     seconds
 *
 * @typedef {Object} TranscriptData  (SpeechToText)
 * @property {string} text
 * @property {TranscriptWord[]} words
 *
 * @typedef {Object} Scene
 * @property {string} id                 Stable sceneId
 * @property {number} [position]         1..4 (SceneDivider)
 * @property {string} title              Short caption (UI fallback)
 * @property {string} text               What the child reads
 * @property {string} [textTl]           The same words in Tagalog, when there is a second version
 * @property {string} [visual]           Drawing description (SceneDivider)
 * @property {number} [sentence_start]   Draft boundary index
 * @property {number} [sentence_end]     Draft boundary index
 * @property {number} [audio_start]      Seconds (when transcript has timestamps)
 * @property {number} [audio_end]        Seconds (when transcript has timestamps)
 * @property {Object[]} [characters]     Who is in it: { character_id, life_stage, action, where?, kind? }
 * @property {string} [setting]          Where it happens
 * @property {string|null} [time]        Time of day, when the story says it
 * @property {string[]} [objects]        Up to 3 things the moment needs
 * @property {Object} [details]          Place, time, weather (said/guess/none), who gives what to whom, feelings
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
 * @typedef {Object} FamilyCharacter  (FamilyCharacters)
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
 * @property {Object<string,string>} fills       Sample drawing: region id → colour
 * @property {Array<{ x: number, y: number, color: string }>} [pageFills]
 *   Generated coloring page: taps in page pixels, replayed in order
 * @property {Stroke[]} colorStrokes
 * @property {Stroke[]} drawStrokes
 * @property {string} caption
 *
 * @typedef {Object} Story
 * @property {string} id                 storyId
 * @property {string} [familyId]         Owning family id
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
 * @property {TranscriptData} [transcriptData] Structured transcript ({ text, words })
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

// ── Uploaded recordings ──

/** The backend and speech-to-text accept up to 25 MB. */
export const MAX_AUDIO_UPLOAD_BYTES = 25 * 1024 * 1024;

const AUDIO_TYPES_BY_EXTENSION = Object.freeze({
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  webm: 'audio/webm',
  flac: 'audio/flac',
});

export const AUDIO_UPLOAD_EXTENSIONS = Object.freeze(Object.keys(AUDIO_TYPES_BY_EXTENSION));

// Other names browsers use for the same formats.
const SUPPORTED_AUDIO_TYPES = new Set([
  ...Object.values(AUDIO_TYPES_BY_EXTENSION),
  'audio/m4a',
  'audio/x-m4a',
  'audio/mp3',
  'audio/x-wav',
  'audio/wave',
  'audio/x-flac',
]);

/**
 * Whether a chosen or dropped file can be used as the story recording.
 * Returns { ok, error, type }; `type` is filled in from the name when the browser left it empty.
 */
export function checkAudioUpload(file) {
  if (!file || typeof file.name !== 'string') {
    return { ok: false, error: 'Choose an audio file.', type: '' };
  }
  // A known audio extension wins, because browsers often give .m4a a generic or video type.
  const ext = file.name.includes('.') ? file.name.toLowerCase().split('.').pop() : '';
  const extType = AUDIO_TYPES_BY_EXTENSION[ext];
  const givenType = String(file.type ?? '').toLowerCase();
  let type = '';
  if (extType) type = SUPPORTED_AUDIO_TYPES.has(givenType) ? givenType : extType;
  else if (!ext && SUPPORTED_AUDIO_TYPES.has(givenType)) type = givenType;
  if (!type) {
    return { ok: false, error: 'That is not an audio file. Use MP3, M4A, WAV, OGG, WEBM or FLAC.', type };
  }
  if (!file.size) {
    return { ok: false, error: 'That audio file is empty.', type };
  }
  if (file.size > MAX_AUDIO_UPLOAD_BYTES) {
    return { ok: false, error: 'That file is too big. Use a recording of 25 MB or less.', type };
  }
  return { ok: true, error: '', type };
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

/** A built-in demo book (src/constants/demoBooks.js): read and colored, never saved. */
export function isDemoStory(story) {
  return Boolean(story?.isDemo);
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
 * Workflow rule:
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

// ── Who is who: the built-in character designs a parent picks for each story person ──

/** The approved built-in designs (one female, one male, six life stages each). */
export const CHARACTER_DESIGNS = Object.freeze(['female', 'male']);

const FEMALE_WORDS =
  /\b(grandmother|grandma|lola|mother|mom|mommy|nanay|inay|mama|aunt|auntie|tita|sister|ate|girl|daughter|granddaughter|woman|lady|wife)\b/i;
const MALE_WORDS =
  /\b(grandfather|grandpa|lolo|father|dad|daddy|tatay|itay|papa|uncle|tito|brother|kuya|boy|son|grandson|man|husband)\b/i;

/** A first guess at the design from a role such as "grandmother"; null when unclear. */
export function guessDesign(role) {
  if (typeof role !== 'string') return null;
  if (FEMALE_WORDS.test(role)) return 'female';
  if (MALE_WORDS.test(role)) return 'male';
  return null;
}

const personLabel = (id, known) => {
  if (known?.name && known?.role) return `${known.name} (${known.role})`;
  return known?.name || known?.role || id;
};

/** Animals and plants are drawn from the story's words; only people get a design and age. */
const isPerson = (sceneCharacter, known) => (sceneCharacter?.kind ?? known?.kind ?? 'person') === 'person';

const DESIGN_FOR_GENDER = { woman: 'female', man: 'male' };

/**
 * The people who appear in at least one scene, in order of first appearance, with a
 * suggested design and life stage for the parent to confirm. Scenes without structured
 * `characters` (sample stories) have no people. Animals and plants are left out.
 */
export function listStoryPeople(story) {
  const known = new Map((story?.storyCharacters ?? []).map((c) => [c.id, c]));
  const people = new Map();
  for (const scene of story?.scenes ?? []) {
    for (const c of Array.isArray(scene.characters) ? scene.characters : []) {
      const id = c?.character_id;
      if (typeof id !== 'string' || !isPerson(c, known.get(id))) continue;
      const stage = CHARACTER_LIFE_STAGES.includes(c.life_stage) ? c.life_stage : null;
      const existing = people.get(id);
      if (existing) {
        existing.suggestedLifeStage ??= stage;
        continue;
      }
      const info = known.get(id);
      people.set(id, {
        id,
        label: personLabel(id, info),
        // The story's own words ("lola", "binata") first, then a guess from the role.
        suggestedDesign: DESIGN_FOR_GENDER[info?.gender] ?? guessDesign(info?.role),
        suggestedLifeStage: stage,
      });
    }
  }
  return [...people.values()];
}

const isChosen = (choice) =>
  CHARACTER_DESIGNS.includes(choice?.design) && CHARACTER_LIFE_STAGES.includes(choice?.lifeStage);

/**
 * Two people in a scene who would get the same built-in character (one design per gender), or null.
 * Only people with a chosen design and age count: someone whose gender is unknown is drawn from the
 * back, and two backs can't look like twins. A person listed twice in a scene is one person.
 */
export function findLookAlike(scene, cast = {}, people = []) {
  const ids = [
    ...new Set(
      (Array.isArray(scene?.characters) ? scene.characters : [])
        .filter((c) => isPerson(c, people.find((p) => p.id === c?.character_id)))
        .map((c) => c?.character_id)
        .filter((id) => typeof id === 'string'),
    ),
  ];
  const seen = new Map();
  for (const id of ids.filter((x) => isChosen(cast[x]))) {
    const key = `${cast[id].design}/${cast[id].lifeStage}`;
    if (seen.has(key)) return { firstId: seen.get(key), secondId: id };
    seen.set(key, id);
  }
  return null;
}

/**
 * Why a scene's picture cannot be made with this cast yet, or null when it can.
 * `cast` is { [storyCharacterId]: { design, lifeStage } }. Only look-alikes block a picture:
 * a person nobody chose yet is drawn from the back.
 */
export function sceneCastProblem(scene, cast = {}, people = []) {
  const same = findLookAlike(scene, cast, people);
  if (!same) return null;
  const label = (id) => people.find((p) => p.id === id)?.label ?? id;
  const where = scene.position ? ` in scene ${scene.position}` : '';
  return `${label(same.firstId)} and ${label(same.secondId)} would look the same${where}. Pick a different age for one of them.`;
}

/** True for scenes from the real SceneDivider, which carry the details a picture is drawn from. */
export function hasPictureDetails(scene) {
  return typeof scene?.setting === 'string' && Array.isArray(scene?.characters);
}

/**
 * The cast as the backend expects it: [{ storyCharacterId, design, lifeStage }].
 * A chosen age is sent even when the gender is unknown (`design: null`, drawn from the back).
 */
export function castToList(cast = {}) {
  return Object.entries(cast)
    .filter(([, choice]) => CHARACTER_LIFE_STAGES.includes(choice?.lifeStage))
    .map(([storyCharacterId, { design, lifeStage }]) => ({
      storyCharacterId,
      design: CHARACTER_DESIGNS.includes(design) ? design : null,
      lifeStage,
    }));
}

/** A coloring page as stored on the story: paths only, never short-lived signed URLs. */
/** True when the backup model drew the page because the main model failed. */
export function isBackupPage(page) {
  return /\(backup\)$/.test(page?.model ?? '');
}

export function toStoredColoringPage(page) {
  const signed = new Set(['rawUrl', 'pageUrl', 'imageUrl']);
  return Object.fromEntries(Object.entries(page ?? {}).filter(([key]) => !signed.has(key)));
}

export function sortStoriesNewestFirst(stories) {
  return [...stories].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
}

export function upsertStoryInList(stories, saved) {
  return stories.some((s) => s.id === saved.id)
    ? stories.map((s) => (s.id === saved.id ? saved : s))
    : [saved, ...stories];
}
