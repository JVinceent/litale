import test from 'node:test';
import assert from 'node:assert/strict';
import { describeDraftFailure } from '../src/domain/draftFailure.js';
import { ApiError, createHttpClient } from '../src/adapters/outbound/http/httpClient.js';
import { createHttpStoryPipelineAdapters } from '../src/adapters/outbound/http/httpStoryPipelineAdapter.js';

const apiError = (status, body) => new ApiError(body.error, { status, body });

test('a short story asks for more, shows what was heard and suggests recording again', () => {
  const failure = describeDraftFailure(
    apiError(422, {
      error: 'The story is too short: it needs at least 4 sentences, found 1.',
      code: 'STORY_TOO_SHORT',
      details: { sentenceCount: 1, minSentences: 4, transcript: ['Kumusta ka.'] },
    }),
    'Lola',
  );
  assert.equal(failure.suggest, 'record');
  assert.deepEqual(failure.transcript, ['Kumusta ka.']);
  assert.match(failure.message, /4 sentences/);
  assert.doesNotMatch(`${failure.title} ${failure.message}`, /SceneDivider/);
});

test('silence and empty recordings say nothing was heard', () => {
  for (const body of [
    { error: 'x', code: 'NO_SPEECH' },
    { error: 'x', code: 'STORY_TOO_SHORT', details: { sentenceCount: 0 } },
  ]) {
    const failure = describeDraftFailure(apiError(422, body), 'Lola');
    assert.equal(failure.suggest, 'record');
    assert.match(failure.title, /couldn't hear/i);
    assert.deepEqual(failure.transcript, []);
  }
});

test('server, network and timeout failures suggest trying again, without developer text', () => {
  const timeout = Object.assign(new Error('signal timed out'), { name: 'TimeoutError' });
  for (const err of [apiError(500, { error: 'boom HTTP 500' }), new TypeError('Failed to fetch'), timeout]) {
    const failure = describeDraftFailure(err, 'Lola');
    assert.equal(failure.suggest, 'retry');
    assert.doesNotMatch(failure.message, /boom|fetch|signal/i);
  }
});

test('processing a recording gives up after a time limit', async () => {
  let signal;
  const http = createHttpClient({
    fetchImpl: async (_url, init) => {
      signal = init.signal;
      return new Response(JSON.stringify({ transcriptData: { text: 'x', words: [] } }), {
        headers: { 'content-type': 'application/json' },
      });
    },
  });
  await createHttpStoryPipelineAdapters(http).speechToText.transcribe({ storyId: 's1' });
  assert.ok(signal instanceof AbortSignal);
});

test('describeDraftFailure: over the limit says to wait, with the server’s words', () => {
  const err = Object.assign(new Error('x'), {
    status: 429,
    body: { code: 'RATE_LIMITED', error: "That's a lot at once. Please try again in 12 minutes." },
  });
  assert.deepEqual(describeDraftFailure(err), {
    suggest: 'retry',
    title: "Let's take a short break",
    message: "That's a lot at once. Please try again in 12 minutes. Your recording is saved.",
    transcript: [],
  });
});
