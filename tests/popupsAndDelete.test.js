import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServices } from '../src/config/container.js';
import { enqueueToast } from '../src/domain/popups.js';

function jsonResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => payload,
    text: async () => JSON.stringify(payload),
  };
}

test('storyUseCases.deleteStory (HTTP): sends DELETE /api/stories/:id with Bearer token', async () => {
  const calls = [];
  const fakeFetch = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', headers: init.headers || {} });
    if (url.endsWith('/api/stories/story-42') && init.method === 'DELETE') {
      return jsonResponse({ deleted: true, id: 'story-42' });
    }
    return jsonResponse({ error: 'Not found' }, 404);
  };

  const { storyUseCases } = createAppServices({
    env: { VITE_API_MODE: 'http', VITE_API_BASE_URL: 'http://localhost:3000' },
    getAuthToken: async () => 'jwt-del-1',
    fetchImpl: fakeFetch,
  });

  const res = await storyUseCases.deleteStory({ storyId: 'story-42' });
  assert.deepEqual(res, { deleted: true, id: 'story-42' });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, 'DELETE');
  assert.equal(calls[0].headers.Authorization, 'Bearer jwt-del-1');
});

test('storyUseCases.deleteStory (mock): removes story from Family Story Tree', async () => {
  const { storyUseCases } = createAppServices({ env: { VITE_API_MODE: 'mock' } });
  const before = await storyUseCases.loadStoryTree();
  assert.ok(before.length >= 1);

  const targetId = before[0].id;
  await storyUseCases.deleteStory({ storyId: targetId });

  const after = await storyUseCases.loadStoryTree();
  assert.equal(after.some((s) => s.id === targetId), false);
  assert.equal(after.length, before.length - 1);
});

test('popups: enqueueToast deduplicates identical alerts and caps stack length', () => {
  let list = [];
  list = enqueueToast(list, { id: '1', type: 'error', message: 'Network down' }, 3);
  list = enqueueToast(list, { id: '2', type: 'error', message: 'Network down' }, 3);
  assert.equal(list.length, 1);
  assert.equal(list[0].id, '2');

  list = enqueueToast(list, { id: '3', type: 'success', message: 'Saved' }, 3);
  list = enqueueToast(list, { id: '4', type: 'info', message: 'Signed out' }, 3);
  list = enqueueToast(list, { id: '5', type: 'warning', message: 'Mic blocked' }, 3);
  assert.equal(list.length, 3);
  assert.deepEqual(list.map((t) => t.id), ['3', '4', '5']);
});
