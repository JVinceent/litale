import test from 'node:test';
import assert from 'node:assert/strict';

import { findSevereContent, SEVERE_CATEGORIES } from '../src/domain/severeContent.js';
import { GOLDILOCKS } from '../src/domain/demoPresets.js';
import { DEMO_BOOKS } from '../../src/constants/demoBooks.js';

const MUST_FLAG = [
  ['papatayin ko si Pepito gamit ang kutsilyo na ito', 'violence'],
  ['kami ay nagpunta sa pader at nag pinta ng tite', 'sexual'],
  ['I will kill Pepito with this knife', 'violence'],
  ['we drew a penis on the wall', 'sexual'],
  ['sasaksakin ko siya hanggang mamatay', 'violence'],
  ['Papatayin kita!', 'violence'],
  ['nag drawing kami ng T1TE', 'sexual'],
  ['TITEEE sa pader', 'sexual'],
  ['nagkantutan sila sa kwarto', 'sexual'],
  ['they had sex in the bedroom', 'sexual'],
];

const MUST_NOT_FLAG = [
  'Patayin mo ang ilaw.',
  'Pinatay ni Kuya ang TV.',
  'Kinatay namin ang baboy para sa pista.',
  'Hiniwa ni Nanay ang mangga gamit ang kutsilyo.',
  'Kumain kami ng leche flan.',
  'Namatay si Lolo noong 1990.',
  'Binaril ng mga sundalo ang tulay noong giyera.',
  'Gago ka talaga, sabi ni Kuya habang tumatawa.',
  'Si Tita Tess at Tito Ben ay sumama.',
  'Ang titser namin ay mabait.',
  'Maraming pukyutan sa puno.',
  'Tanga ka talaga, sabi ni Ate.',
  'Gusto ko nang mamatay sa hiya, sabi ni Lola habang tumatawa.',
];

for (const [text, category] of MUST_FLAG) {
  test(`severe: flags "${text}" as ${category}`, () => {
    assert.deepEqual(findSevereContent(text), { category });
  });
}

for (const text of MUST_NOT_FLAG) {
  test(`severe: leaves "${text}" alone`, () => {
    assert.equal(findSevereContent(text), null);
  });
}

test('severe: the demo books and Goldilocks are never flagged', () => {
  const lines = [
    ...DEMO_BOOKS.flatMap((b) => [b.title, ...b.scenes.flatMap((s) => [s.title, s.text, s.textTl])]),
    GOLDILOCKS.title,
    ...GOLDILOCKS.scenes.flatMap((s) => [s.title, s.en, s.tl, s.visual]),
  ];
  for (const line of lines) assert.equal(findSevereContent(line), null, line);
});

test('severe: empty or missing text is not flagged; categories are fixed', () => {
  assert.equal(findSevereContent(''), null);
  assert.equal(findSevereContent(undefined), null);
  assert.deepEqual(Object.values(SEVERE_CATEGORIES).sort(), ['hate', 'sexual', 'violence']);
});
