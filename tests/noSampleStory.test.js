import test from 'node:test';
import assert from 'node:assert/strict';

import { missingStory } from '../src/domain/stepGate.js';
import { scenePagesKey, scenePagesView } from '../src/domain/scenePagesView.js';
import { getSceneArt } from '../src/components/illustrate/sceneArt.js';
import { createHttpStoryPipelineAdapters } from '../src/adapters/outbound/http/httpStoryPipelineAdapter.js';

const REAL_ID = '3f0c1d2e-1111-4222-8333-444455556666';

test('missingStory: Review and Illustrate ask for a story first', () => {
  assert.equal(missingStory({ step: 'review', story: null }), 'record');
  assert.equal(missingStory({ step: 'illustrate', story: null }), 'record');
  assert.equal(missingStory({ step: 'illustrate', story: { id: 's' } }), 'review');
  assert.equal(missingStory({ step: 'illustrate', story: { id: 's', scenes: [] } }), 'review');
});

test('missingStory: a just recorded story still opens Review, and other steps are never blocked', () => {
  assert.equal(missingStory({ step: 'review', story: { id: 's' } }), null);
  assert.equal(missingStory({ step: 'illustrate', story: { id: 's', scenes: [{ id: 'a' }] } }), null);
  for (const step of ['home', 'record', 'read']) assert.equal(missingStory({ step, story: null }), null);
});

test('getSceneArt: a real scene with no picture is a blank page, not the mango tree', () => {
  const art = getSceneArt(REAL_ID, 0);
  assert.equal(art.blank, true);
  assert.deepEqual([art.regions, art.decor], [[], []]);
  assert.equal(getSceneArt(REAL_ID, 0, {}).blank, true);
});

test('getSceneArt: sample scenes and already colored scenes keep their drawing', () => {
  assert.ok(getSceneArt('sun', 0).regions.length > 0);
  assert.ok(getSceneArt(REAL_ID, 0, { crown: '#A8D98A' }).regions.length > 0, 'a child’s coloring never vanishes');
});

test('scenePagesView: loading from the first moment until this story’s pages arrive', () => {
  const story = { id: 's1', coloringPages: { a: { generationId: 'g1' } } };
  const key = scenePagesKey(story);
  assert.deepEqual(scenePagesView({ key: null, pages: {} }, key), { pages: {}, isLoading: true });
  const other = scenePagesKey({ id: 's0', coloringPages: { z: { generationId: 'g0' } } });
  assert.deepEqual(scenePagesView({ key: other, pages: { z: 'old.png' } }, key), { pages: {}, isLoading: true });
  assert.deepEqual(scenePagesView({ key, pages: { a: 'a.png' } }, key), { pages: { a: 'a.png' }, isLoading: false });
});

test('scenePagesView: a story with no kept pages has nothing to wait for', () => {
  for (const story of [null, { id: 's' }, { id: 's', coloringPages: {} }]) {
    assert.deepEqual(scenePagesView({ key: null, pages: {} }, scenePagesKey(story)), { pages: {}, isLoading: false });
  }
});

test('http pipeline: without a recorded story it refuses instead of making up a sample', async () => {
  const { speechToText, sceneDivider } = createHttpStoryPipelineAdapters({
    postJson: async () => assert.fail('no request expected'),
  });
  await assert.rejects(speechToText.transcribe({ storyId: null }), /Record a story first/);
  await assert.rejects(sceneDivider.divideIntoScenes({ storyId: 's1', transcript: 'x' }), /Record a story first/);
});
