/**
 * ════════════════════════════════════════════════════════════════════════════
 *  FAKE BACKEND ADAPTERS FOR AI PIPELINE PORTS
 * ════════════════════════════════════════════════════════════════════════════
 *  Pure data/bytes interfaces — ZERO DB or storage access.
 *  Used in offline dev and automated tests when API keys are unset;
 *  real adapters are wired in `server/src/config/container.js`.
 *
 *   - SpeechToText.transcribe(audio) -> { text, words: [{ word, start, end }] }
 *   - SceneDivider.divide(transcript) -> { title, scenes: [4 scenes] }
 *   - IllustrationGenerator.generate(prompt, referenceImages) -> { bytes, model, seed }
 *   - ImageCleaner.clean(imageBytes) -> Uint8Array (PNG bytes)
 */

const SAMPLE_TRANSCRIPT_TEXT = [
  'Noong bata pa ako sa Batangas, tuwing umaga ay umaakyat ako sa puno ng mangga sa likod ng bahay namin.',
  'Sisilipin ko talaga yung mga dahon para maghanap ng matamis at dilaw na mangga.',
  'Tapos bababa ako at hahatiin ko kay Ambo sa lilim ng puno.',
  'Tawa kami nang tawa hanggang tawagin kami ni Inay para mag-almusal.',
].join('\n\n');

// Minimal valid 1x1 PNG header bytes for deterministic offline fake outputs.
const FAKE_PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

export function createFakeSpeechToText() {
  return {
    async transcribe() {
      let t = 0;
      const words = SAMPLE_TRANSCRIPT_TEXT.split(/\s+/)
        .filter(Boolean)
        .map((word) => {
          const start = Number(t.toFixed(2));
          t += 0.4;
          return { word, start, end: Number(t.toFixed(2)) };
        });
      return { text: SAMPLE_TRANSCRIPT_TEXT, words };
    },
  };
}

export function createFakeSceneDivider() {
  return {
    async divide(transcript) {
      const hasWords = Boolean(transcript?.words?.length);
      const templates = [
        {
          position: 1,
          sentence_start: 1,
          sentence_end: 1,
          text: 'Every morning, Lola climbed the mango tree and waved at the sun.',
          visual: 'Young Lola climbing a mango tree in bright morning sunlight, waving happily.',
        },
        {
          position: 2,
          sentence_start: 2,
          sentence_end: 2,
          text: 'She looked closely at the green leaves to find sweet, yellow mangoes.',
          visual: 'Lola peeking through leafy mango branches looking at ripe mangoes.',
        },
        {
          position: 3,
          sentence_start: 3,
          sentence_end: 3,
          text: 'She shared the juicy fruit with her little brother under the shade.',
          visual: 'Lola and little brother Ambo sitting under the tree sharing mangoes.',
        },
        {
          position: 4,
          sentence_start: 4,
          sentence_end: 4,
          text: 'They laughed together until it was time for breakfast.',
          visual: 'Lola and Ambo laughing together as Inay waves from the house porch.',
        },
      ];

      return {
        title: 'The Mango Tree',
        scenes: templates.map((scene, i) =>
          hasWords ? { ...scene, audio_start: i * 8, audio_end: (i + 1) * 8 } : scene,
        ),
        // Same shape as the real divider's notes, so the parent's questions show offline too.
        notes: {
          questions: ['I heard "Ambu". Did you mean "Ambo"?', 'Scene 1: was this at the mango tree in your yard?'],
          asks: [
            {
              id: 'word:ambo',
              kind: 'word',
              text: 'I heard "Ambu". Did you mean "Ambo"?',
              word: 'Ambu',
              maybe: 'Ambo',
              choices: [{ label: 'Yes, "Ambo"', value: 'yes' }, { label: 'No, keep "Ambu"', value: 'no' }],
            },
            { id: 'place:1', kind: 'place', scene: 1, text: 'Scene 1: was this at the mango tree in your yard?', choices: [{ label: 'Yes', value: 'yes' }] },
          ],
          unclearWords: [{ sentence: 3, word: 'Ambu', maybe: 'Ambo', matters: true }],
          planned: [],
          fixes: [],
          warnings: [],
        },
      };
    },
  };
}

export function createFakeIllustrationGenerator() {
  let seed = 1000;
  return {
    async generate(prompt, referenceImages = []) {
      if (referenceImages.length > 4) {
        throw new Error('IllustrationGenerator accepts at most 4 reference images.');
      }
      seed += 1;
      const bytes = new TextEncoder().encode(`FAKE_JPG:${seed}:${prompt}`);
      return {
        bytes,
        model: 'fake-flux-2-klein-4b',
        seed,
      };
    },
  };
}

export function createFakeImageCleaner() {
  return {
    async clean(imageBytes) {
      if (!imageBytes || imageBytes.byteLength === 0) {
        throw new Error('ImageCleaner received empty image bytes.');
      }
      return new Uint8Array(FAKE_PNG_BYTES);
    },
  };
}

/** Keeps the scene as it is and notes the request in `visual`, so the flow works offline. */
export function createFakeSceneReviser() {
  return {
    async revise({ scene, request }) {
      if (typeof request !== 'string' || !request.trim()) {
        throw new Error('SceneReviser needs a request from the parent.');
      }
      return {
        visual: `${scene.visual ?? ''} (Requested: ${request.trim()})`.trim(),
        characters: scene.characters ?? [],
        setting: scene.setting ?? '',
        time: scene.time ?? null,
        objects: scene.objects ?? [],
      };
    },
  };
}

export function createFakeVoiceNarrator() {
  return {
    async synthesize() {
      return { audioBytes: null, mimeType: null, wordTimings: null };
    },
  };
}
