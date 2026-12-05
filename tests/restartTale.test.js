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
  let resets = 0;
  const restarted = await restartTale({
    elapsedSeconds: 12,
    confirm: async (request) => {
      asked.push(request);
      return false;
    },
    reset: () => {
      resets += 1;
    },
  });
  assert.equal(asked.length, 1);
  assert.match(asked[0].message, /00:12/);
  assert.equal(resets, 0);
  assert.equal(restarted, false);
});

test('restartTale: after the parent confirms, clears the recording without starting a new one', async () => {
  let resets = 0;
  const restarted = await restartTale({
    elapsedSeconds: 5,
    confirm: async () => true,
    reset: () => {
      resets += 1;
    },
  });
  assert.equal(resets, 1);
  assert.equal(restarted, true);
});
