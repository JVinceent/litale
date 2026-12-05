import test from 'node:test';
import assert from 'node:assert/strict';
import { takeToSave } from '../src/utils/recordingTake.js';

test('takeToSave: the first save stops the recorder and takes its audio', async () => {
  let stops = 0;
  const audio = { size: 3 };
  const take = await takeToSave({
    unsaved: null,
    finish: async () => {
      stops += 1;
      return { durationSeconds: 4, audioBlob: audio };
    },
  });
  assert.equal(stops, 1);
  assert.deepEqual(take, { durationSeconds: 4, audioBlob: audio });
});

test('takeToSave: after a failed save, trying again sends the same audio without stopping again', async () => {
  const kept = { durationSeconds: 2, audioBlob: { size: 9 } };
  let stops = 0;
  const take = await takeToSave({
    unsaved: kept,
    finish: async () => {
      stops += 1;
      return { durationSeconds: 0, audioBlob: null };
    },
  });
  assert.equal(stops, 0);
  assert.equal(take, kept);
});
