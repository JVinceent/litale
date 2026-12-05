/**
 * Demo presets: premade stories for presentations, used instead of the AI models.
 *
 *   findPreset(text)  -> preset | null   (the storyteller mentioned it while recording)
 *   presetDraft(id)   -> the same shape the SceneDivider returns, or null for an unknown id
 *
 * Each scene is marked in `details.preset`, so its coloring page comes from
 * server/assets/demo/<id>/scene-N.png instead of the image model. `details.textTl` keeps the
 * Tagalog sentence, because the scenes table has no Tagalog column.
 */

export const GOLDILOCKS = Object.freeze({
  id: 'goldilocks',
  title: 'Goldilocks and the Three Bears',
  keywords: /goldie?\s?locks?|tatlong\s+oso|three\s+bears/i, // also "Goldie locks", "Goldilock"
  scenes: [
    {
      title: 'Three Bowls of Porridge',
      en: 'Goldilocks found a cozy cottage and tasted three bowls of warm porridge.',
      tl: 'Nakakita si Goldilocks ng maliit na bahay at tumikim ng tatlong mangkok ng lugaw.',
      visual: 'A cute girl with curly hair beside a wide wooden table with a big bowl, a medium bowl and a tiny steaming bowl.',
    },
    {
      title: 'Three Wooden Chairs',
      en: 'She tried the big chair and medium chair, then sat on the just-right little chair.',
      tl: 'Sinubukan niya ang malaki at katamtamang upuan, at umupo sa maliit na upuan.',
      visual: 'Three rounded wooden chairs in big, medium and small sizes side by side, a soft round cushion on the smallest.',
    },
    {
      title: 'A Nap in the Little Bed',
      en: 'Feeling sleepy, Goldilocks curled up and took a nap in the soft little bed.',
      tl: 'Nang antukin, nahiga at nakatulog si Goldilocks sa malambot at maliit na kama.',
      visual: 'Goldilocks sleeping under a puffy blanket in a small wooden bed beside two larger beds and a round window.',
    },
    {
      title: 'Meeting the Three Bears',
      en: 'The three friendly bears came home, and Goldilocks said sorry before waving goodbye.',
      tl: 'Umuwi ang tatlong mabait na oso, at nagpaalam si Goldilocks nang may ngiti.',
      visual: 'Three chubby round bears, big, medium and small, smiling gently while Goldilocks waves goodbye.',
    },
  ],
});

const PRESETS = [GOLDILOCKS];

export const isPresetId = (id) => PRESETS.some((p) => p.id === id);

/** The preset the storyteller talked about, if any. */
export function findPreset(text = '') {
  return PRESETS.find((p) => p.keywords.test(String(text))) ?? null;
}

/** A SceneDivider-shaped answer for a preset: no questions, so Toto stays quiet. */
export function presetDraft(id) {
  const preset = PRESETS.find((p) => p.id === id);
  if (!preset) return null;
  return {
    title: preset.title,
    characters: [],
    scenes: preset.scenes.map((scene, i) => ({
      position: i + 1,
      title: scene.title,
      text: scene.en,
      textTl: scene.tl,
      visual: scene.visual,
      characters: [],
      objects: [],
      details: { preset: { id: preset.id, page: i + 1 }, textTl: scene.tl },
    })),
    notes: { questions: [], asks: [], unclearWords: [], planned: [], fixes: [], warnings: [] },
  };
}
