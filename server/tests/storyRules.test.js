import test from 'node:test';
import assert from 'node:assert/strict';

import { buildStoryUnderstanding, pickScenes, toLifeStage } from '../src/domain/storyRules.js';

const fact = (value, status = 'said', sentence = 1) => ({ value, status, sentence });
const person = (id, extra = {}) => ({
  id, role: 'person', name: null, kind: 'person', gender: 'unknown', gender_proof: '', then: 'adult', now: 'not_shown',
  couple_with: null, known_look: '', work: '', look: 'short hair', outfit: 'plain shirt and trousers', outfit_status: 'guess', ...extra,
});
const sceneFacts = (scene, extra = {}) => ({
  scene, when: 'memory', people: [], main_action: '', hand_over: null,
  place: fact('beach'), time_of_day: fact('', 'none', 0), weather: fact('', 'none', 0), objects: [], emotions: [], ...extra,
});
const build = ({ sentences, people, scenes, unclear = [], words = [], planned = [] }) => {
  const picked = pickScenes(scenes.map((s, i) => ({ first_sentence: s.first ?? i + 1, kind: 'happened', moment: `scene ${i + 1}` })), sentences.length);
  return buildStoryUnderstanding({
    sentences, scenes: picked.scenes, words, planned, title: 'T',
    understanding: { people, unclear, scenes: scenes.map((s, i) => sceneFacts(i + 1, s.facts)), time_period: null },
  });
};

test('pickScenes: only events that happened, one per starting sentence, at most 4, in story order', () => {
  const { scenes, planned, fixes } = pickScenes([
    { first_sentence: 5, kind: 'happened', moment: 'e' },
    { first_sentence: 1, kind: 'happened', moment: 'a' },
    { first_sentence: 1, kind: 'happened', moment: 'a again' },
    { first_sentence: 2, kind: 'background', moment: 'talk' },
    { first_sentence: 3, kind: 'happened', moment: 'c' },
    { first_sentence: 4, kind: 'happened', moment: 'd' },
    { first_sentence: 6, kind: 'happened', moment: 'f' },
    { first_sentence: 6, kind: 'planned', moment: 'next summer' },
    { first_sentence: 99, kind: 'happened', moment: 'out of range' },
  ], 7);
  assert.deepEqual(scenes.map((s) => [s.n, s.moment, s.start, s.end]), [[1, 'a', 1, 2], [2, 'c', 3, 3], [3, 'd', 4, 4], [4, 'e', 5, 7]]);
  assert.deepEqual(planned, ['next summer']);
  assert.ok(fixes.some((f) => /joined two scenes/.test(f)));
  assert.ok(fixes.some((f) => /kept the first 4 of 5/.test(f)));
});

test('rules: gender needs a word from the story; lolo in a memory is young; couples are grown-ups', () => {
  const story = build({
    sentences: ['Nakilala ko ang dalaga sa simbahan.', 'Si Lolo mo ay binata noon.'],
    people: [
      person('p1', { role: 'young woman', known_look: 'dalaga', then: 'child', couple_with: 'p2' }),
      person('p2', { role: 'grandfather', name: 'Lolo Ben', gender: 'man', gender_proof: 'binata', then: 'elderly' }),
      person('p3', { role: 'priest', gender: 'man', gender_proof: 'pari' }),
    ],
    scenes: [{ facts: { people: [{ id: 'p1', does: 'stands', where: 'at the door', outfit_change: '', status: 'said', sentence: 1 }] } }],
  });
  const [woman, lolo, priest] = story.characters;
  assert.equal(woman.gender, 'woman'); // "dalaga" proves it
  assert.equal(woman.ageThen, 'young_adult'); // a child cannot be in a love story
  assert.equal(lolo.coupleWith, 'char_001'); // the couple link goes both ways
  assert.equal(lolo.ageThen, 'young_adult'); // "lolo" says who he is today, not his age then
  assert.equal(priest.gender, 'unknown'); // "pari" is not in the story
  assert.equal(toLifeStage('young_adult'), 'adult');
  assert.equal(toLifeStage('not_shown'), 'unknown');
});

test('rules: feelings need their quote in that scene; facts without proof become guesses; rain carries on', () => {
  const story = build({
    sentences: ['Umulan ng malakas.', 'Ngumiti si Ana.', 'Binigay niya ang payong.'],
    people: [person('p1', { role: 'girl', known_look: '' }), person('p2', { role: 'boy' })],
    scenes: [
      { facts: { weather: fact('heavy rain', 'said', 1) } },
      {
        first: 2,
        facts: {
          people: [{ id: 'p1', does: 'gives an umbrella to p2', where: 'by the gate', outfit_change: '', status: 'said', sentence: 3 }],
          hand_over: { thing: 'umbrella', from: 'p1', to: 'p2' },
          place: fact('gate', 'said', 0), // a sentence number that does not exist
          emotions: [{ person: 'p1', emotion: 'happy', quote: 'Ngumiti' }, { person: 'p2', emotion: 'sad', quote: 'umiyak' }],
        },
      },
    ],
  });
  const second = story.scenes[1];
  assert.deepEqual(second.details.emotions, [{ characterId: 'char_001', emotion: 'happy', quote: 'Ngumiti' }]);
  assert.equal(second.details.place.status, 'guess');
  assert.deepEqual(second.details.weather, { value: 'heavy rain', status: 'guess', sentence: 1 });
  assert.deepEqual(second.objects, ['umbrella']); // the thing given is always drawn
  assert.equal(second.characters[0].action, 'gives an umbrella to char_002');
  assert.equal(second.setting, 'gate');
  assert.ok(story.notes.fixes.some((f) => /dropped "sad"/.test(f)));
});

test('rules: questions for the parent are short, not repeated, and at most 6', () => {
  const story = build({
    sentences: ['Si Tatae ay mangingisda.', 'Tumawa si Tatae.'],
    people: [person('p1', { role: 'father' }), person('p2', { role: 'apo listener' })],
    unclear: [
      { sentence: 1, word: 'Tatae', maybe: 'Tatay', changes_picture: true },
      { sentence: 2, word: 'Tatae ', maybe: 'Tatay', changes_picture: true },
    ],
    scenes: [{ facts: { place: fact('', 'none', 0), objects: [{ thing: 'net', status: 'guess' }] } }],
    planned: ['go to Batangas next summer'],
  });
  const q = story.notes.questions;
  assert.equal(q.filter((x) => /Tatay/.test(x)).length, 1);
  assert.ok(q.includes('Is the father a man or a woman? (Drawn from the back.)'));
  assert.ok(q.includes('Scene 1: where did this happen?'));
  assert.ok(q.length <= 6);
  assert.equal(story.scenes[0].setting, 'not said in the story');
  assert.ok(story.notes.fixes.some((f) => /listener/.test(f)));
});

test('rules: Toto asks only picture questions, with answer choices, at most 5', () => {
  const story = build({
    sentences: ['Si Tatae ay mangingisda.', 'Tumawa si Tatae.'],
    people: [person('p1', { role: 'father' }), person('p2', { role: 'child', then: 'child' })],
    unclear: [
      { sentence: 1, word: 'Tatae', maybe: 'Tatay', changes_picture: true },
      { sentence: 2, word: 'Tumawa', maybe: 'Tumalon', changes_picture: false },
    ],
    scenes: [{ facts: { place: fact('', 'none', 0), objects: [{ thing: 'net', status: 'guess' }] } }],
    planned: ['go to Batangas next summer'],
  });
  const { asks, questions } = story.notes;
  assert.ok(asks.length <= 5);
  // Man or woman comes before misheard words: it changes who is drawn.
  assert.deepEqual(asks.map((a) => a.kind), ['gender', 'gender', 'word', 'place', 'objects']);
  assert.deepEqual(
    { kind: asks[2].kind, text: asks[2].text, word: asks[2].word, maybe: asks[2].maybe },
    { kind: 'word', text: 'I heard "Tatae". Did you mean "Tatay"?', word: 'Tatae', maybe: 'Tatay' },
  );
  assert.deepEqual(asks[2].choices.map((c) => c.value), ['yes', 'no']);
  assert.ok(!asks.some((a) => a.word === 'Tumawa'), 'a word that does not change the picture is not asked');
  assert.ok(!asks.some((a) => /happened yet|before or after/.test(a.text)));

  const father = asks.find((a) => a.id === 'gender:char_001');
  assert.deepEqual(father.characterIds, ['char_001']);
  assert.deepEqual(father.choices, [{ label: 'Woman', value: 'female' }, { label: 'Man', value: 'male' }]);
  const child = asks.find((a) => a.id === 'gender:char_002');
  assert.deepEqual(child.choices.map((c) => c.label), ['Girl', 'Boy']);

  assert.ok(questions.includes('I heard "Tatae". Did you mean "Tatay"?'));
});

test('rules: Toto asks the couple age, the place and guessed things with choices', () => {
  const story = build({
    sentences: ['Ikinasal sina Tatay at Nanay.'],
    people: [
      person('p1', { role: 'father', gender: 'man', gender_proof: 'Tatay', couple_with: 'p2' }),
      person('p2', { role: 'mother', gender: 'woman', gender_proof: 'Nanay' }),
    ],
    scenes: [{ facts: { place: fact('church', 'guess', 1), objects: [{ thing: 'flowers', status: 'guess' }] } }],
  });
  const { asks } = story.notes;
  const age = asks.find((a) => a.kind === 'age');
  assert.deepEqual(age.characterIds, ['char_001', 'char_002']);
  assert.deepEqual(age.choices.map((c) => c.value), ['child', 'teen', 'adult', 'middle_aged', 'elderly']);
  const place = asks.find((a) => a.kind === 'place');
  assert.deepEqual([place.id, place.scene, place.choices.map((c) => c.value)], ['place:1', 1, ['yes']]);
  const things = asks.find((a) => a.kind === 'objects');
  assert.deepEqual([things.scene, things.things, things.choices.map((c) => c.value)], [1, ['flowers'], ['yes', 'no']]);
});

test('rules: a person listed twice in one scene is one person doing both things', () => {
  const story = build({
    sentences: ['Inilagay ni Tatay ang sombrero sa ulo ko.', 'Binigay niya kay Nanay ang isda.'],
    people: [person('p1', { role: 'child', then: 'child' }), person('p2', { role: 'father' }), person('p3', { role: 'mother', couple_with: 'p2' })],
    scenes: [{
      facts: {
        people: [
          { id: 'p2', does: 'puts hat on p1', where: 'on the boat', outfit_change: '', status: 'said', sentence: 1 },
          { id: 'p2', does: 'gives fish to p3', where: 'at the shore', outfit_change: '', status: 'said', sentence: 2 },
          { id: 'p3', does: 'receives fish', where: 'at the shore', outfit_change: '', status: 'said', sentence: 2 },
        ],
      },
    }],
  });
  assert.deepEqual(story.scenes[0].characters.map((c) => [c.character_id, c.action]), [
    ['char_002', 'puts hat on char_001 and gives fish to char_003'],
    ['char_003', 'receives fish'],
  ]);
  const q = story.notes.questions;
  assert.ok(q.includes('Is the child a boy or a girl?'), 'children are asked about as a boy or a girl');
  assert.ok(q.includes('How old were the father and the mother at that time? (We drew them as grown-ups.)'));
});

test('rules: with many questions, every man-or-woman question is kept before misheard words', () => {
  const story = build({
    sentences: ['Si Tatae at si Ambu ay naglaro kasama ang kaibigan.'],
    people: [
      person('p1', { role: 'friend' }),
      person('p2', { role: 'neighbor' }),
      person('p3', { role: 'cousin', then: 'child' }),
    ],
    unclear: [
      { sentence: 1, word: 'Tatae', maybe: 'Tatay', changes_picture: true },
      { sentence: 1, word: 'Ambu', maybe: 'Ambo', changes_picture: true },
    ],
    scenes: [{ facts: { place: fact('', 'none', 0), objects: [] } }],
  });
  const { asks, questions } = story.notes;
  assert.deepEqual(asks.map((a) => a.id), ['gender:char_001', 'gender:char_002', 'gender:char_003', 'word:tatay', 'word:ambo']);
  assert.match(questions[0], /man or a woman/);
});
