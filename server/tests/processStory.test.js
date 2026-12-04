import test from 'node:test';
import assert from 'node:assert/strict';

import { createBackendContainer } from '../src/config/container.js';
import { createApp } from '../src/adapters/inbound/http/createApp.js';
import { createGroqSceneDivider } from '../src/adapters/outbound/doria/groqSceneDivider.js';
import { createGroqSpeechToText } from '../src/adapters/outbound/doria/groqSpeechToText.js';
import { fakeFetch } from './helpers/aiAdapterTestUtils.js';

const FAM = '11111111-1111-4111-8111-111111111111';
const M4A = new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20]);

const heard = (text) => ({ async transcribe() { return { text, words: [] }; } });

// The real divider with a stand-in fetch: no network.
const divider = (...responses) =>
  createGroqSceneDivider({ apiKey: 'k', fetchImpl: fakeFetch(...responses), wait: async () => {} });

// The model finds only a plan, nothing that already happened, so there is nothing to draw yet.
const onlyAPlan = {
  body: {
    choices: [{
      message: {
        content: JSON.stringify({ title: 'Bukas', scenes: [{ first_sentence: 1, kind: 'planned', moment: 'We will go to the sea' }] }),
      },
    }],
  },
};

async function setup(overrides, audioBuffer = M4A) {
  const container = createBackendContainer({ env: { STORAGE_MODE: 'memory' }, overrides });
  const recorded = await container.storyService.createStoryFromRecording({
    familyId: FAM,
    audioBuffer,
    mimeType: 'audio/mp4',
    title: 'Short Tale',
  });
  const process = () => container.storyService.transcribeAndDivideStory({ familyId: FAM, storyId: recorded.id });
  const stored = () => container.storyService.getStory({ familyId: FAM, storyId: recorded.id });
  return { container, recorded, process, stored };
}

test('process: a story with nothing to draw yet is a 422 with what was heard, and the transcript is kept', async () => {
  const { process, stored } = await setup({
    speechToText: heard('Bukas pupunta tayo sa dagat.'),
    sceneDivider: divider(onlyAPlan),
  });

  await assert.rejects(process(), (err) => {
    assert.equal(err.statusCode, 422);
    assert.equal(err.code, 'STORY_TOO_SHORT');
    assert.deepEqual(err.details, {
      sentenceCount: 1,
      minSentences: 1,
      planned: ['We will go to the sea'],
      transcript: ['Bukas pupunta tayo sa dagat.'],
    });
    return true;
  });

  const story = await stored();
  assert.deepEqual(story.transcript, ['Bukas pupunta tayo sa dagat.']);
  assert.equal(story.status, 'recorded');
  assert.equal(story.scenes, undefined);
});

test('process: a story saved without audio is a 422 NO_SPEECH', async () => {
  const { process } = await setup(
    { speechToText: createGroqSpeechToText({ apiKey: 'k', fetchImpl: fakeFetch({ body: {} }) }) },
    null,
  );

  await assert.rejects(process(), { statusCode: 422, code: 'NO_SPEECH' });
});

test('process: an AI service failure is a 502 with plain words, and is logged', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const { process, stored } = await setup({
    speechToText: heard('Isa. Dalawa. Tatlo. Apat.'),
    sceneDivider: divider({ status: 500, body: { error: { message: 'upstream exploded' } } }),
  });

  await assert.rejects(process(), (err) => {
    assert.equal(err.statusCode, 502);
    assert.equal(err.code, 'AI_UNAVAILABLE');
    assert.doesNotMatch(err.message, /upstream exploded|HTTP/);
    assert.deepEqual(err.details, { transcript: ['Isa. Dalawa. Tatlo. Apat.'] });
    return true;
  });
  assert.match(String(log.mock.calls[0].arguments[1]?.message), /upstream exploded/);
  assert.deepEqual((await stored()).transcript, ['Isa. Dalawa. Tatlo. Apat.']);
});

test('POST /process: the error response carries code and details', async () => {
  const { container, recorded } = await setup({
    speechToText: heard('Bukas pupunta tayo sa dagat.'),
    sceneDivider: divider(onlyAPlan),
  });
  const verifier = { verifyRequest: async () => ({ id: 'u', familyId: FAM }), verifyUserOnly: async () => ({ id: 'u' }) };
  const app = createApp({ ...container, authVerifier: verifier });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/stories/${recorded.id}/process`, {
      method: 'POST',
    });
    assert.equal(res.status, 422);
    const body = await res.json();
    assert.equal(body.code, 'STORY_TOO_SHORT');
    assert.deepEqual(body.details.transcript, ['Bukas pupunta tayo sa dagat.']);
    assert.match(body.error, /no event that can be drawn/);
  } finally {
    server.close();
  }
});
