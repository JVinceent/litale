import test from 'node:test';
import assert from 'node:assert/strict';

import { createGroqSceneDivider, splitSentences } from '../src/adapters/outbound/doria/groqSceneDivider.js';
import {
  SCENES_SCHEMA, UNDERSTAND_SCHEMA, WORDS_SCHEMA,
} from '../src/adapters/outbound/doria/storyUnderstandingPrompts.js';
import { validateAndPrepareScenes } from '../src/domain/entities.js';
import { fakeFetch, fixture } from './helpers/aiAdapterTestUtils.js';

const whisper = fixture('jeep.whisper-response.json');
const jeep = fixture('jeep.understanding-responses.json');
const reply = (content) => ({ body: { choices: [{ message: { content: JSON.stringify(content) } }] } });

// A two-sentence story with one person, for the short-story cases.
const fact = (value, status = 'said', sentence = 1) => ({ value, status, sentence });
const oneScene = { title: 'Ang Mangga', scenes: [{ first_sentence: 1, kind: 'happened', moment: 'Lola picks a mango' }] };
const oneUnderstanding = {
  people: [{
    id: 'p1', role: 'grandmother', name: null, kind: 'person', gender: 'woman', gender_proof: 'lola',
    then: 'child', now: 'elderly', couple_with: null, known_look: '', work: '', look: 'two short braids',
    outfit: 'plain dress', outfit_status: 'guess',
  }],
  unclear: [],
  scenes: [{
    scene: 1, when: 'memory', people: [{ id: 'p1', does: 'picks a mango', where: 'under the tree', outfit_change: '', status: 'said', sentence: 1 }],
    main_action: 'p1 picks a mango', hand_over: null, place: fact('mango tree'), time_of_day: fact('', 'none', 0),
    weather: fact('', 'none', 0), objects: [{ thing: 'mango', status: 'said' }], emotions: [{ person: 'p1', emotion: 'happy', quote: 'masaya' }],
  }],
  time_period: null,
};

test('SceneDivider: three strict requests turn the jeep story into 4 checked scenes with details and notes', async () => {
  const { sentences, times } = splitSentences(whisper);
  assert.equal(sentences.length, 22);
  assert.equal(times.length, sentences.length);

  const fetchImpl = fakeFetch(reply(jeep.scenes), reply(jeep.understand), reply(jeep.words));
  const divider = createGroqSceneDivider({ apiKey: 'test-key', fetchImpl });
  const result = await divider.divide(whisper);

  assert.equal(result.title, 'Ang Jeep ni Isko');
  assert.deepEqual(result.scenes.map((s) => s.position), [1, 2, 3, 4]);
  assert.deepEqual(result.scenes.map((s) => [s.sentence_start, s.sentence_end]), [[1, 7], [8, 9], [10, 20], [21, 22]]);
  // The storyteller's own words, unchanged, and where each scene sits in the recording.
  assert.equal(result.scenes[1].text, sentences.slice(7, 9).join(' '));
  assert.equal(result.scenes[0].audio_start, times[0].start);
  assert.equal(result.scenes[3].audio_end, times[21].end);

  // Old fields keep their names, so the app still reads them.
  assert.deepEqual(result.characters.map((c) => c.id), ['char_001', 'char_002']);
  for (const scene of result.scenes) {
    for (const key of ['text', 'visual', 'characters', 'setting', 'time', 'objects', 'details']) assert.ok(key in scene, key);
    for (const c of scene.characters) assert.match(c.character_id, /^char_\d{3}$/);
  }
  // New facts: who gives what to whom, and the parent's questions.
  assert.deepEqual(result.scenes[0].details.handOver, { thing: '50 centimos', from: 'char_001', to: 'char_002' });
  assert.ok(result.notes.questions.length > 0 && result.notes.questions.length <= 6);
  assert.equal(validateAndPrepareScenes(result).scenes.length, 4);

  // One request per job, each with its own strict schema and the numbered sentences.
  const bodies = fetchImpl.calls.map((c) => JSON.parse(c.init.body));
  assert.deepEqual(bodies.map((b) => b.response_format.json_schema.name), ['scenes', 'understand', 'words']);
  assert.deepEqual(bodies.map((b) => b.response_format.json_schema.schema), [SCENES_SCHEMA, UNDERSTAND_SCHEMA, WORDS_SCHEMA]);
  for (const b of bodies) {
    assert.equal(b.model, 'openai/gpt-oss-120b');
    assert.equal(b.temperature, 0.2);
    assert.equal(b.max_completion_tokens, 4200);
    assert.equal(b.reasoning_effort, 'medium');
    assert.equal(b.response_format.json_schema.strict, true);
  }
  assert.equal(bodies[0].messages[1].content.split('\n')[0], `[1] ${sentences[0]}`);
});

test('SceneDivider: a short story looks again once, then keeps fewer scenes instead of inventing them', async () => {
  const fetchImpl = fakeFetch(reply(oneScene), reply(oneScene), reply(oneUnderstanding), reply({ words: [] }));
  const divider = createGroqSceneDivider({ apiKey: 'k', fetchImpl });
  const result = await divider.divide({ text: 'Pumitas si Lola ng mangga, masaya siya. Kinain niya ito.' });

  assert.equal(result.scenes.length, 1);
  assert.equal(fetchImpl.calls.length, 4);
  assert.match(JSON.parse(fetchImpl.calls[1].init.body).messages[1].content, /A first reading found 1 scene\(s\): Lola picks a mango/);
  assert.equal(result.scenes[0].audio_start, undefined); // no word timestamps
  assert.deepEqual(result.scenes[0].details.emotions, [{ characterId: 'char_001', emotion: 'happy', quote: 'masaya' }]);
  assert.ok(result.notes.questions.includes('What happened before or after this?'));
});

test('SceneDivider: no event to draw is STORY_TOO_SHORT; 429 waits; bad input is refused', async () => {
  const planned = { title: 'Bukas', scenes: [{ first_sentence: 1, kind: 'planned', moment: 'We will go to the beach' }] };
  const divider = createGroqSceneDivider({ apiKey: 'k', fetchImpl: fakeFetch(reply(planned)) });
  await assert.rejects(divider.divide({ text: 'Bukas pupunta tayo sa dagat.' }), (err) => {
    assert.equal(err.statusCode, 422);
    assert.equal(err.code, 'STORY_TOO_SHORT');
    assert.deepEqual(err.details.planned, ['We will go to the beach']);
    return true;
  });
  await assert.rejects(divider.divide({ text: '   ' }), { code: 'STORY_TOO_SHORT' });

  const waits = [];
  const retrying = createGroqSceneDivider({
    apiKey: 'k',
    wait: async (s) => waits.push(s),
    fetchImpl: fakeFetch({ status: 429, body: {}, headers: { 'retry-after': '2' } }, reply(jeep.scenes), reply(jeep.understand), reply(jeep.words)),
  });
  assert.equal((await retrying.divide(whisper)).scenes.length, 4);
  assert.deepEqual(waits, [2]);

  const broken = createGroqSceneDivider({ apiKey: 'k', fetchImpl: fakeFetch({ status: 400, body: { error: { message: 'json_validate_failed' } } }) });
  await assert.rejects(broken.divide(whisper), /scenes\) failed: HTTP 400 - json_validate_failed/);

  const plain = splitSentences({ text: 'Isa. Dalawa! Tatlo?\n\nApat' });
  assert.deepEqual(plain, { times: null, sentences: ['Isa.', 'Dalawa!', 'Tatlo?', 'Apat'] });
  assert.throws(() => createGroqSceneDivider({}), /API key/);
});
