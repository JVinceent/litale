import test from 'node:test';
import assert from 'node:assert/strict';

import { buildScenePrompt, PAGE_STYLE } from '../src/adapters/outbound/doria/scenePromptBuilder.js';
import { fixture } from './helpers/aiAdapterTestUtils.js';

const reviewed = fixture('jeep.reviewed-scenes.json');

test('ScenePromptBuilder: reproduces the approved prompts for the reviewed jeep scenes', () => {
  reviewed.scenes.forEach((scene, i) => {
    const { prompt, references, notes } = buildScenePrompt(scene, reviewed.characters, reviewed.cast);
    assert.equal(prompt, reviewed.expected[i].prompt, `scene ${i + 1} prompt`);
    assert.deepEqual(references.map(({ design, lifeStage }) => ({ design, lifeStage })), reviewed.expected[i].references);
    assert.ok(references.every((r) => r.view === 'face' && /^char_\d{3}$/.test(r.characterId)));
    assert.ok(Array.isArray(notes));
  });
});

test('ScenePromptBuilder: people without a reference image are described in words only', () => {
  const scene = reviewed.scenes.find((s) => s.characters.length === 2);
  const [first, second] = scene.characters.map((c) => c.character_id);
  const without = (...ids) =>
    Object.fromEntries(Object.entries(reviewed.cast).map(([id, c]) => [id, ids.includes(id) ? { ...c, reference: false } : c]));

  const none = buildScenePrompt(scene, reviewed.characters, without(first, second));
  assert.ok(none.prompt.startsWith(PAGE_STYLE));
  assert.match(none.prompt, /Exactly 2 people\./);
  assert.doesNotMatch(none.prompt, /reference images|image 0/);
  assert.deepEqual(none.references, []);
  assert.deepEqual(none.characters.map((c) => c.characterId), [first, second], 'everyone is still recorded');

  const one = buildScenePrompt(scene, reviewed.characters, without(first));
  assert.deepEqual(one.references.map((r) => r.characterId), [second]);
  assert.match(one.prompt, /image 0 is the/);
  assert.doesNotMatch(one.prompt, /image 1/);
});

test('ScenePromptBuilder: uses the chosen age, flags model ages, and refuses unsafe casts', () => {
  const scene = reviewed.scenes[3];
  const elderly = {
    char_001: { design: 'female', lifeStage: 'elderly' },
    char_002: { design: 'male', lifeStage: 'elderly' },
  };
  const { prompt, notes } = buildScenePrompt(scene, reviewed.characters, elderly);
  assert.match(prompt, /elderly woman has hair in a bun/);
  assert.ok(notes.some((n) => n.includes('the model suggested')));

  assert.throws(() => buildScenePrompt(scene, reviewed.characters, { char_001: elderly.char_001 }), /choose a design/);
  const twins = {
    char_001: { design: 'male', lifeStage: 'adult' },
    char_002: { design: 'male', lifeStage: 'adult' },
  };
  assert.throws(() => buildScenePrompt(scene, reviewed.characters, twins), /look identical/);
  const crowd = {
    ...scene,
    characters: Array.from({ length: 5 }, (_, i) => ({ character_id: `char_00${i + 1}`, life_stage: 'unknown', action: 'stands' })),
  };
  assert.throws(() => buildScenePrompt(crowd, reviewed.characters, {}), /at most 4 references/);
  const colorful = { ...scene, objects: ['bright colorful jeepney'] };
  assert.doesNotMatch(buildScenePrompt(colorful, reviewed.characters, reviewed.cast).prompt, /colorful|bright/);
});
