import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackendContainer } from '../src/config/container.js';
import { createApp } from '../src/adapters/inbound/http/createApp.js';

const FAM = '11111111-1111-4111-8111-111111111111';

const storyCharacters = [
  { id: 'char_001', role: 'grandmother', name: null, clothing: null },
  { id: 'char_002', role: 'grandfather', name: 'Isko', clothing: null },
];
const sceneAt = (position) => ({
  id: `scene-${position}`,
  position,
  text: `Sentence ${position}.`,
  visual: `Visual ${position}`,
  characters: [{ character_id: 'char_002', life_stage: 'elderly', action: 'sits in a jeepney' }],
  setting: 'inside a jeepney',
  time: null,
  objects: [],
});

async function setup(sceneReviser) {
  const calls = [];
  const reviser = sceneReviser ?? {
    async revise(input) {
      calls.push(input);
      return {
        visual: 'An old man drives a jeepney.',
        characters: [{ character_id: 'char_002', life_stage: 'elderly', action: 'drives the jeepney' }],
        setting: 'inside a jeepney, seen from the front',
        time: 'morning',
        objects: ['steering wheel'],
      };
    },
  };
  const container = createBackendContainer({ env: { STORAGE_MODE: 'memory' }, overrides: { sceneReviser: reviser } });
  const { storyService } = container;
  const created = await storyService.createStoryFromRecording({ familyId: FAM, title: 'Jeep' });
  await storyService.saveStory({
    familyId: FAM,
    storyId: created.id,
    patch: { storyCharacters, scenes: [1, 2, 3, 4].map(sceneAt) },
  });
  return { container, storyService, storyId: created.id, calls };
}

test('reviseScene: applies the request to the draft scene and does not save it', async () => {
  const { storyService, storyId, calls } = await setup();
  const draft = { ...sceneAt(2), text: 'Edited words, not saved yet.' };

  const proposal = await storyService.reviseScene({
    familyId: FAM,
    storyId,
    sceneId: 'scene-2',
    scene: draft,
    request: '  Lolo should be driving  ',
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].request, 'Lolo should be driving');
  assert.equal(calls[0].scene.text, 'Edited words, not saved yet.');
  assert.deepEqual(calls[0].storyCharacters, storyCharacters);

  assert.equal(proposal.id, 'scene-2');
  assert.equal(proposal.position, 2);
  assert.equal(proposal.text, 'Edited words, not saved yet.', 'the reading words never change');
  assert.equal(proposal.characters[0].action, 'drives the jeepney');
  assert.equal(proposal.setting, 'inside a jeepney, seen from the front');
  assert.equal(proposal.time, 'morning');

  const stored = await storyService.getStory({ familyId: FAM, storyId });
  assert.equal(stored.scenes[1].characters[0].action, 'sits in a jeepney', 'nothing is saved');
});

test('reviseScene: rejects bad requests, unknown scenes and scenes without picture details', async () => {
  const { storyService, storyId } = await setup();
  const ask = (input) => storyService.reviseScene({ familyId: FAM, storyId, sceneId: 'scene-1', scene: sceneAt(1), ...input });

  await assert.rejects(() => ask({ request: '   ' }), (err) => err.statusCode === 400);
  await assert.rejects(() => ask({ request: 'x'.repeat(301) }), (err) => err.statusCode === 400);
  await assert.rejects(() => ask({ sceneId: 'nope', request: 'make it night' }), (err) => err.statusCode === 404);
  await assert.rejects(
    () => ask({ scene: { id: 'scene-1', text: 'Words only.' }, request: 'make it night' }),
    (err) => err.statusCode === 400 && /picture details/.test(err.message),
  );
});

test('reviseScene: a failing AI call becomes a 502 with a friendly message', async () => {
  const { storyService, storyId } = await setup({
    async revise() {
      throw new Error('Scene revision failed: HTTP 500 - upstream');
    },
  });
  await assert.rejects(
    () => storyService.reviseScene({ familyId: FAM, storyId, sceneId: 'scene-1', scene: sceneAt(1), request: 'night' }),
    (err) => err.statusCode === 502 && /try again/i.test(err.message),
  );
});

test('POST /api/stories/:id/scenes/:sceneId/revise returns the proposal', async () => {
  const { container, storyId } = await setup();
  const app = createApp({ ...container });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  try {
    const url = `http://127.0.0.1:${server.address().port}/api/stories/${storyId}/scenes/scene-3/revise`;
    const post = (body) =>
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-dev-family-id': FAM },
        body: JSON.stringify(body),
      });

    const ok = await post({ scene: sceneAt(3), request: 'Lolo is driving' });
    assert.equal(ok.status, 200);
    assert.equal((await ok.json()).characters[0].action, 'drives the jeepney');

    assert.equal((await post({ scene: sceneAt(3), request: '' })).status, 400);
  } finally {
    server.close();
  }
});

test('without a Groq key the fake reviser keeps the scene and notes the request', async () => {
  const container = createBackendContainer({ env: { STORAGE_MODE: 'memory' } });
  const { storyService } = container;
  const created = await storyService.createStoryFromRecording({ familyId: FAM, title: 'Jeep' });
  await storyService.saveStory({ familyId: FAM, storyId: created.id, patch: { storyCharacters, scenes: [1, 2, 3, 4].map(sceneAt) } });
  const proposal = await storyService.reviseScene({
    familyId: FAM,
    storyId: created.id,
    sceneId: 'scene-1',
    scene: sceneAt(1),
    request: 'make it night',
  });
  assert.equal(proposal.setting, 'inside a jeepney');
  assert.match(proposal.visual, /make it night/);
});
