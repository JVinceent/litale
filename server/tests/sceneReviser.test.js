import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRevision, createGroqSceneReviser } from '../src/adapters/outbound/doria/groqSceneReviser.js';

const storyCharacters = [
  { id: 'char_001', role: 'storyteller as a young woman', name: null, clothing: null },
  { id: 'char_002', role: 'husband', name: 'Isko', clothing: null },
];

const scene = {
  id: 'scene-2',
  position: 2,
  text: 'Sumakay kami ng jeep papuntang Quiapo.',
  visual: 'A young woman and a man sit inside a jeepney.',
  characters: [
    { character_id: 'char_001', life_stage: 'adult', action: 'sits inside the jeepney' },
    { character_id: 'char_002', life_stage: 'adult', action: 'sits next to char_001' },
  ],
  setting: 'inside a jeepney',
  time: null,
  objects: ['coins'],
};

const revised = {
  visual: 'A man drives a jeepney while a young woman sits in the front seat.',
  characters: [
    { character_id: 'char_001', life_stage: 'adult', action: 'sits in the front seat next to char_002' },
    { character_id: 'char_002', life_stage: 'adult', action: 'drives the jeepney, hands on the wheel' },
  ],
  setting: 'inside a jeepney, seen from the front',
  time: null,
  objects: ['steering wheel'],
};

const groqReply = (content, status = 200, headers = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: new Headers(headers),
  json: async () => ({ choices: [{ message: { content: JSON.stringify(content) } }] }),
  text: async () => JSON.stringify({ error: { message: 'rate limited' } }),
});

test('sceneReviser: sends the scene and the request, returns the revised picture details', async () => {
  const calls = [];
  const reviser = createGroqSceneReviser({
    apiKey: 'test-key',
    fetchImpl: async (url, init) => {
      calls.push({ url, body: JSON.parse(init.body), auth: init.headers.Authorization });
      return groqReply(revised);
    },
  });

  const out = await reviser.revise({ scene, storyCharacters, request: 'Lolo should be driving the jeep' });
  assert.deepEqual(out, revised);

  assert.equal(calls.length, 1);
  assert.equal(calls[0].auth, 'Bearer test-key');
  assert.equal(calls[0].body.model, 'openai/gpt-oss-120b');
  assert.equal(calls[0].body.response_format.type, 'json_schema');
  const user = JSON.parse(calls[0].body.messages[1].content);
  assert.equal(user.request, 'Lolo should be driving the jeep');
  assert.equal(user.scene.setting, 'inside a jeepney');
  assert.deepEqual(user.people.map((p) => p.id), ['char_001', 'char_002']);
});

test('sceneReviser: waits and retries on HTTP 429', async () => {
  let n = 0;
  const waits = [];
  const reviser = createGroqSceneReviser({
    apiKey: 'k',
    wait: async (s) => waits.push(s),
    fetchImpl: async () => (++n === 1 ? groqReply(null, 429, { 'retry-after': '2' }) : groqReply(revised)),
  });
  await reviser.revise({ scene, storyCharacters, request: 'make it night' });
  assert.equal(n, 2);
  assert.deepEqual(waits, [2]);
});

test('sceneReviser: refuses answers that fail the checks', async () => {
  const bad = { ...revised, characters: [{ character_id: 'char_009', life_stage: 'adult', action: 'waves' }] };
  const reviser = createGroqSceneReviser({ apiKey: 'k', fetchImpl: async () => groqReply(bad) });
  await assert.rejects(() => reviser.revise({ scene, storyCharacters, request: 'x' }), /known people/);

  assert.deepEqual(checkRevision(revised, storyCharacters), []);
  assert.deepEqual(checkRevision(null, storyCharacters), ['valid JSON']);
  const stranger = {
    ...revised,
    characters: [{ character_id: 'char_001', life_stage: 'adult', action: 'hugs char_002' }],
  };
  assert.deepEqual(checkRevision(stranger, storyCharacters), ['actions mention only people in the scene']);
  const oldAge = { ...revised, characters: [{ character_id: 'char_001', life_stage: 'ancient', action: 'waves' }] };
  assert.deepEqual(checkRevision(oldAge, storyCharacters), ['life stages are valid']);
});

test('sceneReviser: needs an API key and a request', async () => {
  assert.throws(() => createGroqSceneReviser({}), /API key/);
  const reviser = createGroqSceneReviser({ apiKey: 'k', fetchImpl: async () => groqReply(revised) });
  await assert.rejects(() => reviser.revise({ scene, storyCharacters, request: '  ' }), /request/);
});
