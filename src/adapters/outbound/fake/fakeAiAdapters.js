import { MANGO_TREE_STORY } from '../../../constants/sampleStories.js';
import { findPreset, getPreset } from '../../../constants/demoPresets.js';

const wait = (ms) => (ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve());
const clone = (value) =>
  typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));

/**
 * ════════════════════════════════════════════════════════════════════════════
 *  FAKE ADAPTERS FOR AI & CHARACTER PIPELINE PORTS (offline / mock mode)
 * ════════════════════════════════════════════════════════════════════════════
 *  Returns sample data matching the shared backend API shapes:
 *   1. SpeechToText
 *   2. SceneDivider
 *   3. FamilyCharacters
 *   4. IllustrationGenerator
 *   5. ImageCleaner
 */

function buildFakeWordTimings(text) {
  let cursor = 0;
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const start = Number(cursor.toFixed(2));
      cursor += 0.42;
      const end = Number(cursor.toFixed(2));
      return { word, start, end };
    });
}

const SAMPLE_SCENE_VISUALS = [
  'Young Lola climbing a big mango tree in the morning sun, waving happily.',
  'Lola peeking through green mango leaves and spotting bright yellow mangoes.',
  'Lola and her little brother Ambo sitting in the shade sharing juicy mangoes.',
  'Lola and Ambo laughing under the mango tree as Inay calls them for breakfast.',
];

/** 1 · SpeechToText fake adapter (DRAFT shape: { text, words: [{ word, start, end }] }) */
export function createFakeSpeechToText({ delayMs = 600 } = {}) {
  return {
    async transcribe({ preset = null } = {}) {
      await wait(delayMs);
      // "Try a demo story": the premade story's Tagalog lines stand in for a recording.
      const demo = getPreset(preset);
      const text = demo ? demo.scenes.map((s) => s.tl).join('\n\n') : MANGO_TREE_STORY.transcript.join('\n\n');
      return {
        text,
        words: buildFakeWordTimings(text),
      };
    },
  };
}

// Toto's questions, in the same shape the real story checker sends (see server storyRules).
const FAKE_QUESTIONS = ['I heard "Ambu". Did you mean "Ambo"?', 'Scene 1: was this at the mango tree in your yard?'];
const FAKE_ASKS = [
  {
    id: 'word:ambo',
    kind: 'word',
    text: FAKE_QUESTIONS[0],
    word: 'Ambu',
    maybe: 'Ambo',
    choices: [{ label: 'Yes, "Ambo"', value: 'yes' }, { label: 'No, keep "Ambu"', value: 'no' }],
  },
  { id: 'place:1', kind: 'place', scene: 1, text: FAKE_QUESTIONS[1], choices: [{ label: 'Yes', value: 'yes' }] },
];

const NO_NOTES = { questions: [], asks: [], unclearWords: [], planned: [], fixes: [], warnings: [] };

// The premade demo story, shaped like the server's answer: no questions, so Toto stays quiet.
const presetDivision = (preset) => ({
  title: preset.title,
  scenes: preset.scenes.map((scene, index) => ({
    id: `${preset.id}-${index + 1}`,
    title: scene.title,
    position: index + 1,
    text: scene.en,
    textTl: scene.tl,
    visual: scene.visual,
    characters: [],
    details: { preset: { id: preset.id, page: index + 1 }, textTl: scene.tl },
  })),
  storyCharacters: [],
  storyNotes: { ...NO_NOTES },
});

/** 2 · SceneDivider fake adapter (DRAFT shape: { title, scenes: [4 scenes, positions 1–4] }) */
export function createFakeSceneDivider({ delayMs = 600 } = {}) {
  return {
    async divideIntoScenes({ transcript, preset = null } = {}) {
      await wait(delayMs);
      const demo = getPreset(preset) ?? findPreset(transcript?.text);
      if (demo) return presetDivision(demo);
      const hasTimestamps = Boolean(transcript?.words?.length);
      const scenes = MANGO_TREE_STORY.scenes.map((scene, index) => {
        const position = index + 1;
        const base = {
          id: scene.id,
          title: scene.title,
          position,
          sentence_start: index,
          sentence_end: index,
          text: scene.text,
          ...(scene.textTl ? { textTl: scene.textTl } : {}),
          visual: SAMPLE_SCENE_VISUALS[index] ?? scene.text,
        };
        if (hasTimestamps) {
          base.audio_start = index * 12;
          base.audio_end = (index + 1) * 12;
        }
        return base;
      });

      return {
        title: MANGO_TREE_STORY.title,
        scenes,
        // Same shape as the real story notes, so the parent's questions show in mock mode too.
        storyNotes: {
          questions: FAKE_QUESTIONS,
          asks: FAKE_ASKS,
          unclearWords: [{ sentence: 3, word: 'Ambu', maybe: 'Ambo', matters: true }],
          planned: [],
          fixes: [],
          warnings: [],
        },
      };
    },
  };
}

/** 3 · FamilyCharacters fake adapter (in-memory sample characters & approvals) */
export function createFakeFamilyCharacters({ delayMs = 300 } = {}) {
  const characters = new Map([
    [
      'char-lola',
      {
        id: 'char-lola',
        familyId: 'local-family',
        name: 'Lola',
        lifeStage: 'elderly',
        referenceImages: [],
      },
    ],
    [
      'char-ambo',
      {
        id: 'char-ambo',
        familyId: 'local-family',
        name: 'Ambo',
        lifeStage: 'child',
        referenceImages: [],
      },
    ],
    [
      'char-inay',
      {
        id: 'char-inay',
        familyId: 'local-family',
        name: 'Inay',
        lifeStage: 'adult',
        referenceImages: [],
      },
    ],
  ]);

  return {
    async extractFromStory() {
      await wait(delayMs);
      return [
        { name: 'Lola', scenePositions: [1, 2, 3, 4], matchedCharacterId: 'char-lola' },
        { name: 'Ambo', scenePositions: [3, 4], matchedCharacterId: 'char-ambo' },
      ];
    },

    async listFamilyCharacters({ familyId } = {}) {
      await wait(delayMs);
      return clone([...characters.values()].filter((c) => !familyId || c.familyId === familyId));
    },

    async saveCharacter({ familyId = 'local-family', character }) {
      await wait(delayMs);
      const id = character.id ?? `char-${Date.now()}`;
      const saved = {
        id,
        familyId,
        name: character.name || 'Family Member',
        lifeStage: character.lifeStage || 'adult',
        referenceImages: character.referenceImages ?? [],
      };
      characters.set(id, saved);
      return clone(saved);
    },

    async approveStoryCharacters({ characterIds = [] }) {
      await wait(delayMs);
      return { approved: true, characterIds: [...characterIds] };
    },
  };
}

/** 4 · IllustrationGenerator fake adapter (1024×1024 per scene, regeneratable per scene) */
export function createFakeIllustrationGenerator({ delayMs = 500 } = {}) {
  let version = 0;
  return {
    async generateSceneIllustration({ storyId = 'draft', sceneId }) {
      await wait(delayMs);
      version += 1;
      return {
        sceneId,
        rawImageUrl: `fake://illustrations/${storyId}/${sceneId}-v${version}.png`,
        width: 1024,
        height: 1024,
      };
    },
  };
}

/** 5 · ImageCleaner fake adapter (raw image → black-and-white coloring page) */
export function createFakeImageCleaner({ delayMs = 300 } = {}) {
  let seedCounter = 100;
  return {
    async cleanToColoringPage({ familyId = 'local-family', storyId = 'draft', sceneId, rawImageUrl }) {
      await wait(delayMs);
      seedCounter += 1;
      const generationId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `gen-${Date.now()}-${seedCounter}`;
      const rawPath = `${familyId}/scenes/${sceneId}/${generationId}.raw.jpg`;
      const pagePath = `${familyId}/scenes/${sceneId}/${generationId}.png`;
      return {
        generationId,
        sceneId,
        status: 'ready_for_review',
        raw_path: rawPath,
        page_path: pagePath,
        imageUrl: rawImageUrl
          ? rawImageUrl.replace('fake://illustrations/', 'fake://coloring-pages/')
          : `fake://coloring-pages/${storyId}/${sceneId}/${generationId}.png`,
        width: 1024,
        height: 1024,
        model: 'fake-flux-klein-4b',
        seed: seedCounter,
        characters: [],
        created_at: new Date().toISOString(),
        error_message: null,
      };
    },
  };
}
