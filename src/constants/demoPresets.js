/**
 * The Goldilocks demo story, for presentations when the AI models are down.
 *
 * The server keeps the real copy (server/src/domain/demoPresets.js) and uses it when the
 * storyteller says "Goldilocks" or presses "Try a demo story". This copy only feeds mock mode;
 * tests/demoPresets.test.js checks that the two stay the same.
 */

export const GOLDILOCKS = Object.freeze({
  id: 'goldilocks',
  title: 'Goldilocks and the Three Bears',
  keywords: /goldie?\s?locks?|tatlong\s+oso|three\s+bears/i,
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

export const DEMO_PRESET_ID = GOLDILOCKS.id;

export const getPreset = (id) => PRESETS.find((p) => p.id === id) ?? null;

/** The preset the storyteller talked about, if any. */
export function findPreset(text = '') {
  return PRESETS.find((p) => p.keywords.test(String(text))) ?? null;
}

/** Where a preset's saved page lives in public/ (mock mode only; the server has its own copy). */
export const presetPageUrl = ({ id, page }) => `/demo/${id}/scene-${page}.png`;
