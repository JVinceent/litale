import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServices } from '../src/config/container.js';

function jsonResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => payload,
    text: async () => JSON.stringify(payload),
  };
}

test('storyUseCases.narrateScene (HTTP): posts text + language to /api/narrate with Bearer token', async () => {
  const calls = [];
  const fakeFetch = async (url, init = {}) => {
    calls.push({ url, method: init.method, headers: init.headers, body: JSON.parse(init.body) });
    if (url.endsWith('/api/narrate')) {
      return jsonResponse({
        audioUrl: 'data:audio/mpeg;base64,SUQz',
        wordTimings: [{ word: 'Magandang', startMs: 0, endMs: 420 }],
      });
    }
    return jsonResponse({ error: 'Not found' }, 404);
  };

  const { storyUseCases } = createAppServices({
    env: { VITE_API_MODE: 'http', VITE_API_BASE_URL: 'http://localhost:3000' },
    getAuthToken: async () => 'jwt-tts',
    fetchImpl: fakeFetch,
  });

  const res = await storyUseCases.narrateScene({
    storyId: 's-1',
    sceneId: 'sc-1',
    text: 'Magandang umaga!',
    language: 'tl',
  });

  assert.equal(res.audioUrl, 'data:audio/mpeg;base64,SUQz');
  assert.equal(res.wordTimings.length, 1);
  assert.equal(calls[0].headers.Authorization, 'Bearer jwt-tts');
  assert.deepEqual(calls[0].body, { text: 'Magandang umaga!', language: 'tl', voiceId: null });
});
