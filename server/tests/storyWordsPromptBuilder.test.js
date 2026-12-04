import test from 'node:test';
import assert from 'node:assert/strict';

import { createGroqSceneDivider } from '../src/adapters/outbound/doria/groqSceneDivider.js';
import {
  buildStoryWordsPrompt, COPY_STYLE, STORY_PAGE_STYLE,
} from '../src/adapters/outbound/doria/storyWordsPromptBuilder.js';
import { validateAndPrepareScenes } from '../src/domain/entities.js';
import { fakeFetch, fixture } from './helpers/aiAdapterTestUtils.js';

const jeep = fixture('jeep.understanding-responses.json');
const reply = (content) => ({ body: { choices: [{ message: { content: JSON.stringify(content) } }] } });

async function jeepStory() {
  const divider = createGroqSceneDivider({
    apiKey: 'k',
    fetchImpl: fakeFetch(reply(jeep.scenes), reply(jeep.understand), reply(jeep.words)),
  });
  return validateAndPrepareScenes(await divider.divide(fixture('jeep.whisper-response.json')));
}
const factsOf = (prompt) => prompt.split(' Facts: ')[1];

test('C prompt: style, the storyteller\'s own words, then the checked facts', async () => {
  const { characters, scenes } = await jeepStory();
  const jacket = scenes[2];
  const built = buildStoryWordsPrompt(jacket, characters, {});

  assert.ok(built.prompt.startsWith(`${COPY_STYLE} ${STORY_PAGE_STYLE} Draw this moment from a grandparent's story: "${jacket.text}"`));
  assert.match(built.prompt, /Draw only what happens in this moment, nothing planned for the future\./);
  const facts = factsOf(built.prompt);
  assert.match(facts, /^Exactly 2 people: the man, the young woman\. Nobody else\./);
  assert.match(facts, /Each character appears only once\. Show only the main action: /);
  assert.match(facts, /"I", "me", "my", "ako" and "ko" in the story mean the young woman\./);
  assert.match(facts, /The man is about 30 years old, has short neat hair, wears /);
  assert.match(facts, /Grown-ups have adult bodies and adult faces/);
  assert.match(facts, /The man gives the jacket to the young woman\./);
  assert.match(facts, /No text, letters, numbers or watermarks\.$/);
  // Names and ids become the same plain labels everywhere in the facts.
  assert.doesNotMatch(facts, /Isko|char_\d|\bp\d\b/);

  assert.equal(built.styleSet, 'people');
  assert.deepEqual(built.references, []);
  assert.deepEqual(built.characters.map((c) => c.characterId), ['char_002', 'char_001']);
});

test('C prompt: the family\'s cast wins for age and man or woman', async () => {
  const { characters, scenes } = await jeepStory();
  const built = buildStoryWordsPrompt(scenes[2], characters, { char_001: { design: 'female', lifeStage: 'elderly' } });
  assert.match(factsOf(built.prompt), /^Exactly 2 people: the man, the elderly woman\./);
  assert.match(built.prompt, /The elderly woman is about 70 years old/);
  assert.equal(built.characters[1].lifeStage, 'elderly');
});

test('C prompt: animals use the animal style pages; unknown grown-ups are drawn from the back', () => {
  const turtle = { id: 'char_001', role: 'turtle', kind: 'animal', look: 'short neck' };
  const pip = {
    position: 2,
    text: 'When a sudden breeze ruffled the water, he tucked in his head, waited for calm, and kept paddling.',
    characters: [{ character_id: 'char_001', life_stage: 'unknown', action: 'tucks his head and paddles', where: 'in the water' }],
    setting: 'pond',
    details: { when: 'memory', mainAction: 'char_001 tucks head and paddles', weather: { value: 'breeze', status: 'said', sentence: 3 }, place: { value: 'pond', status: 'said', sentence: 1 } },
  };
  const built = buildStoryWordsPrompt(pip, [turtle], {});
  assert.equal(built.styleSet, 'animals');
  const facts = factsOf(built.prompt);
  assert.match(facts, /^Only these characters: the turtle\. No people\./);
  assert.match(facts, /Show only the main action: the turtle tucks head and paddles\./);
  assert.match(facts, /The storyteller is not in this picture\./);
  assert.match(facts, /Weather: breeze\. Place: pond\./);
  assert.doesNotMatch(facts, /wears|Grown-ups/);

  const stranger = { id: 'char_001', role: 'fisherman', kind: 'person', gender: 'unknown', ageThen: 'adult', look: 'short hair' };
  const beach = { position: 1, text: 'May mangingisda.', characters: [{ character_id: 'char_001', life_stage: 'adult', action: 'fishes' }], details: { when: 'memory' } };
  assert.match(buildStoryWordsPrompt(beach, [stranger], {}).prompt, /Exactly 1 person: the person seen from the back\./);
  assert.throws(() => buildStoryWordsPrompt({ position: 3, text: ' ' }, [], {}), /story words are empty/);
});

test('C prompt: a person listed twice is drawn once, doing both things', () => {
  const people = [
    { id: 'char_002', role: 'father', kind: 'person', gender: 'man', ageThen: 'adult' },
    { id: 'char_003', role: 'mother', kind: 'person', gender: 'woman', ageThen: 'adult' },
  ];
  const scene = {
    position: 4,
    text: 'Binigay ni Tatay ang isda kay Nanay.',
    characters: [
      { character_id: 'char_002', life_stage: 'adult', action: 'puts hat on the child' },
      { character_id: 'char_002', life_stage: 'adult', action: 'gives fish to char_003' },
      { character_id: 'char_003', life_stage: 'adult', action: 'smiles' },
    ],
    details: { when: 'memory' },
  };
  const facts = factsOf(buildStoryWordsPrompt(scene, people, {}).prompt);
  assert.match(facts, /^Exactly 2 people: the man, the woman\. Nobody else\./);
  assert.match(facts, /The man puts hat on the child and gives fish to the woman\./);
  assert.doesNotMatch(facts, /another man/);
});
