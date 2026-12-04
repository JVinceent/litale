import test from 'node:test';
import assert from 'node:assert/strict';
import { restartTale, restartWarning } from '../src/utils/restartTale.js';

test('restartWarning: names the time that would be lost', () => {
  const request = restartWarning(83);
  assert.equal(request.title, 'Start over?');
  assert.match(request.message, /01:23/);
  assert.match(request.message, /will be lost/);
  assert.equal(request.confirmLabel, 'Start over');
  assert.equal(request.cancelLabel, 'Keep recording');
  assert.equal(request.tone, 'danger');
});

test('restartTale: asks first, and keeps the recording when the parent says no', async () => {
  const asked = [];
  let started = 0;
  const result = await restartTale({
    elapsedSeconds: 12,
    confirm: async (request) => {
      asked.push(request);
      return false;
    },
    start: async () => {
      started += 1;
      return { ok: true };
    },
  });
  assert.equal(asked.length, 1);
  assert.match(asked[0].message, /00:12/);
  assert.equal(started, 0);
  assert.equal(result, null);
});

test('restartTale: starts again only after the parent confirms', async () => {
  let started = 0;
  const result = await restartTale({
    elapsedSeconds: 5,
    confirm: async () => true,
    start: async () => {
      started += 1;
      return { fallbackReason: null };
    },
  });
  assert.equal(started, 1);
  assert.deepEqual(result, { fallbackReason: null });
});
