import test from 'node:test';
import assert from 'node:assert/strict';
import { applyChoice, fixWord, openAsks, scenesForAsk, typedPlace } from '../src/domain/totoAsks.js';

const people = [
  { id: 'char_001', label: 'father' },
  { id: 'char_002', label: 'grandfather' },
];
const scene = (position, extra = {}) => ({
  id: `scene-${position}`,
  position,
  text: `Scene ${position} words.`,
  setting: 'a beach',
  objects: [],
  characters: [{ character_id: 'char_001', action: 'waves' }],
  ...extra,
});
const genderAsk = {
  id: 'gender:char_001',
  kind: 'gender',
  text: 'Is the father a man or a woman? (Drawn from the back.)',
  characterIds: ['char_001'],
  choices: [{ label: 'Woman', value: 'female' }, { label: 'Man', value: 'male' }],
};

test('openAsks: look-alikes come first and cannot be skipped; handled asks are left out', () => {
  const scenes = [scene(1, { characters: [{ character_id: 'char_001' }, { character_id: 'char_002' }] })];
  const cast = { char_001: { design: 'male', lifeStage: 'adult' }, char_002: { design: 'male', lifeStage: 'adult' } };
  const asks = openAsks({ asks: [genderAsk, { ...genderAsk, id: 'place:1', kind: 'place' }], scenes, cast, people, handled: new Set(['place:1']) });

  assert.deepEqual(asks.map((a) => a.id), ['lookalike:char_002', 'gender:char_001']);
  assert.equal(asks[0].kind, 'lookalike');
  assert.equal(asks[0].text, 'The father and the grandfather would look the same. How old was the grandfather?');
  assert.deepEqual(asks[0].characterIds, ['char_002']);
  assert.equal(asks[0].skippable, false);
  assert.equal(asks[0].choices.length, 5);
  assert.equal(asks[1].skippable, true);
});

test('openAsks: an old story without asks has nothing for Toto', () => {
  assert.deepEqual(openAsks({ asks: undefined, scenes: [scene(1)], cast: {}, people, handled: new Set() }), []);
});

test('applyChoice: gender and age change the cast; place yes changes nothing', () => {
  const draft = { transcript: ['x'], scenes: [scene(1)] };
  const cast = { char_001: { design: null, lifeStage: 'adult' } };

  const g = applyChoice({ ask: genderAsk, value: 'male', draft, cast });
  assert.deepEqual(g.cast.char_001, { design: 'male', lifeStage: 'adult' });
  assert.equal(g.draft, draft);

  const age = { id: 'age:couple', kind: 'age', characterIds: ['char_001', 'char_002'] };
  const a = applyChoice({ ask: age, value: 'elderly', draft, cast });
  assert.equal(a.cast.char_001.lifeStage, 'elderly');
  assert.equal(a.cast.char_002.lifeStage, 'elderly');

  const p = applyChoice({ ask: { id: 'place:1', kind: 'place', scene: 1 }, value: 'yes', draft, cast });
  assert.equal(p.draft, draft);
  assert.equal(p.cast, cast);
});

test('applyChoice: "no" to guessed things removes them from that scene only', () => {
  const draft = { transcript: ['x'], scenes: [scene(1, { objects: ['net', 'boat'] }), scene(2, { objects: ['net'] })] };
  const ask = { id: 'objects:1', kind: 'objects', scene: 1, things: ['net'] };
  const out = applyChoice({ ask, value: 'no', draft, cast: {} });
  assert.deepEqual(out.draft.scenes.map((s) => s.objects), [['boat'], ['net']]);
  assert.equal(applyChoice({ ask, value: 'yes', draft, cast: {} }).draft, draft);
});

test('fixWord: fixes every copy of a misheard word, keeping a capital letter, never inside other words', () => {
  const draft = {
    transcript: ['Isinama ako ni Tatay sa Gagat.', 'Gagat ang tawag namin. Gagatan ang bayan.'],
    scenes: [
      scene(1, { text: 'Isinama ako ni Tatay sa Gagat.', setting: 'Gagat, Quezon', objects: ['gagat shell'] }),
      scene(2, { text: 'Gagat ang tawag namin.', characters: [{ character_id: 'char_001', action: 'swims in the Gagat' }] }),
    ],
  };
  const out = fixWord(draft, 'Gagat', 'dagat');
  assert.deepEqual(out.transcript, ['Isinama ako ni Tatay sa dagat.', 'Dagat ang tawag namin. Gagatan ang bayan.']);
  assert.equal(out.scenes[0].text, 'Isinama ako ni Tatay sa dagat.');
  assert.equal(out.scenes[0].setting, 'Dagat, Quezon');
  assert.deepEqual(out.scenes[0].objects, ['dagat shell']);
  assert.equal(out.scenes[1].text, 'Dagat ang tawag namin.');
  assert.equal(out.scenes[1].characters[0].action, 'swims in the dagat');

  const yes = applyChoice({ ask: { id: 'word:dagat', kind: 'word', word: 'Gagat', maybe: 'dagat' }, value: 'yes', draft, cast: {} });
  assert.equal(yes.draft.scenes[0].setting, 'Dagat, Quezon');
  assert.equal(applyChoice({ ask: { id: 'word:dagat', kind: 'word', word: 'Gagat', maybe: 'dagat' }, value: 'no', draft, cast: {} }).draft, draft);
});

test('typedPlace: the typed place becomes that scene\'s place only', () => {
  const draft = { transcript: ['x'], scenes: [scene(1), scene(2)] };
  const out = typedPlace(draft, 2, '  sa palengke ');
  assert.deepEqual(out.scenes.map((s) => s.setting), ['a beach', 'sa palengke']);
});

test('scenesForAsk: scenes with the person, or the one scene the ask is about', () => {
  const scenes = [scene(1), scene(2, { characters: [{ character_id: 'char_002' }] }), scene(3)];
  assert.deepEqual(scenesForAsk(genderAsk, scenes).map((s) => s.position), [1, 3]);
  assert.deepEqual(scenesForAsk({ kind: 'objects', scene: 2 }, scenes).map((s) => s.position), [2]);
  assert.deepEqual(scenesForAsk({ kind: 'word' }, scenes).map((s) => s.position), [1, 2, 3]);
});

test('openAsks: man-or-woman and age come before misheard words, places and things (old stories too)', () => {
  const ask = (id, kind) => ({ id, kind, text: id, choices: [] });
  const asks = [ask('word:tatay', 'word'), ask('place:1', 'place'), ask('gender:char_002', 'gender'), ask('age:couple', 'age')];
  const open = openAsks({ asks, scenes: [], cast: {}, people: [], handled: new Set() });
  assert.deepEqual(open.map((a) => a.id), ['gender:char_002', 'age:couple', 'word:tatay', 'place:1']);
});
