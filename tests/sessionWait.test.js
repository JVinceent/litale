import test from 'node:test';
import assert from 'node:assert/strict';

import { SESSION_WAIT, sessionWaitStage } from '../src/domain/sessionWait.js';

test('sessionWait: a quick check just says it is checking', () => {
  assert.deepEqual(sessionWaitStage(0), { title: 'Checking your session…', message: null, showRetry: false });
  assert.equal(sessionWaitStage(SESSION_WAIT.WAKING_MS - 1).title, 'Checking your session…');
});

test('sessionWait: after 5 seconds it explains the server is waking up', () => {
  assert.deepEqual(sessionWaitStage(SESSION_WAIT.WAKING_MS), {
    title: 'Waking up Litale…',
    message: 'The first visit can take up to a minute. Toto is getting ready!',
    showRetry: false,
  });
  assert.equal(SESSION_WAIT.WAKING_MS, 5000);
});

test('sessionWait: after a minute it offers to try again', () => {
  assert.deepEqual(sessionWaitStage(SESSION_WAIT.RETRY_MS), {
    title: 'Still waking up…',
    message: 'This is taking longer than usual. You can keep waiting or try again.',
    showRetry: true,
  });
  assert.equal(SESSION_WAIT.RETRY_MS, 60000);
});

test('sessionWait: bad input counts as just started', () => {
  assert.equal(sessionWaitStage(undefined).title, 'Checking your session…');
  assert.equal(sessionWaitStage(-50).showRetry, false);
});
