import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createGroqSceneDivider,
  splitSentences,
  checkStory,
  SCENE_DIVIDER_SCHEMA,
} from '../src/adapters/outbound/doria/groqSceneDivider.js';
import { validateAndPrepareScenes } from '../src/domain/entities.js';
import { fakeFetch, fixture } from './helpers/aiAdapterTestUtils.js';

const whisper = fixture('jeep.whisper-response.json');
const divided = fixture('jeep.scene-divider-result.json');
const answer = { body: { choices: [{ message: { content: divided.content } }] } };

test('SceneDivider: sentences, strict schema request, 4 checked scenes with characters and audio times', async () => {
  const { sentences, times } = splitSentences(whisper);
  assert.deepEqual(sentences, divided.sentences);
  assert.equal(times.length, sentences.length);

  const fetchImpl = fakeFetch(answer);
  const divider = createGroqSceneDivider({ apiKey: 'test-key', fetchImpl });
  const result = await divider.divide(whisper);

  assert.equal(result.scenes.length, 4);
  assert.deepEqual(result.scenes.map((s) => s.position), [1, 2, 3, 4]);
  assert.deepEqual(result.scenes.map(({ audio_start, audio_end }) => ({ audio_start, audio_end })), divided.audio);
  assert.ok(result.characters.length > 0);
  for (const scene of result.scenes) {
    for (const key of ['text', 'visual', 'characters', 'setting', 'objects']) assert.ok(key in scene, key);
  }
  // The result passes the core scene validator unchanged.
  assert.equal(validateAndPrepareScenes(result).scenes.length, 4);

  const body = JSON.parse(fetchImpl.calls[0].init.body);
  assert.equal(body.model, 'openai/gpt-oss-120b');
  assert.equal(body.max_completion_tokens, 5000);
  assert.equal(body.response_format.json_schema.strict, true);
  assert.deepEqual(body.response_format.json_schema.schema, SCENE_DIVIDER_SCHEMA);
  assert.equal(body.messages[1].content.split('\n')[0], `[1] ${divided.sentences[0]}`);
});

test('SceneDivider: rejects bad answers, waits on 429, and splits text without timestamps', async () => {
  const bad = JSON.parse(divided.content);
  bad.scenes = bad.scenes.slice(0, 3);
  const divider = createGroqSceneDivider({
    apiKey: 'k',
    fetchImpl: fakeFetch({ body: { choices: [{ message: { content: JSON.stringify(bad) } }] } }),
  });
  await assert.rejects(divider.divide(whisper), /exactly 4 scenes/);

  const waits = [];
  const retrying = createGroqSceneDivider({
    apiKey: 'k',
    wait: async (s) => waits.push(s),
    fetchImpl: fakeFetch({ status: 429, body: {}, headers: { 'retry-after': '2' } }, answer),
  });
  assert.equal((await retrying.divide(whisper)).scenes.length, 4);
  assert.deepEqual(waits, [2]);

  const plain = splitSentences({ text: 'Isa. Dalawa! Tatlo?\n\nApat' });
  assert.deepEqual(plain, { times: null, sentences: ['Isa.', 'Dalawa!', 'Tatlo?', 'Apat'] });
  assert.ok(checkStory(null, 4).some((c) => !c.pass));
  await assert.rejects(divider.divide({ text: 'Isa. Dalawa.' }), /at least 4 sentences/);
  assert.throws(() => createGroqSceneDivider({}), /API key/);
});
