import test from 'node:test';
import assert from 'node:assert/strict';

import { captionSceneId, flaggedFrom, flaggedSceneId, remindOnOpen, shouldWarnCaption, unsafeCopy } from '../src/domain/contentSafety.js';
import { ApiError } from '../src/adapters/outbound/http/httpClient.js';

test('flaggedFrom: reads the server 422, a plain error with the same code, and nothing else', () => {
  const api = new ApiError('This part has words…', {
    status: 422,
    body: { error: 'x', code: 'CONTENT_FLAGGED', details: { category: 'sexual', where: 'scene:2' } },
  });
  assert.deepEqual(flaggedFrom(api), { category: 'sexual', where: 'scene:2' });

  const plain = Object.assign(new Error('x'), { code: 'CONTENT_FLAGGED', details: { category: 'violence', where: 'title' } });
  assert.deepEqual(flaggedFrom(plain), { category: 'violence', where: 'title' });

  assert.equal(flaggedFrom(new ApiError('nope', { status: 502, body: { code: 'AI_UNAVAILABLE' } })), null);
  assert.equal(flaggedFrom(new Error('Failed to fetch')), null);
  assert.equal(flaggedFrom(null), null);
});

test('unsafeCopy: kind words for parents, by where the words are', () => {
  assert.deepEqual(unsafeCopy({ where: 'scene:2' }), {
    title: "Let's keep it kind",
    message: "Scene 2 has words that aren't okay for young readers. Please change that part so we can make the pictures.",
    confirmLabel: 'Edit the story',
  });
  assert.match(unsafeCopy({ where: 'title' }).message, /^The title has words/);
  assert.match(unsafeCopy({ where: 'other' }).message, /^The story has words/);
  assert.deepEqual(unsafeCopy({ where: 'request' }), {
    title: "Let's keep it kind",
    message: "Your request to Toto has words that aren't okay for young readers. Please ask in a different way.",
    confirmLabel: 'Okay',
  });
});

test('unsafeCopy: simpler words for kids', () => {
  const kid = { title: "Let's use kind words", message: 'Try different words for your story.', confirmLabel: 'Okay' };
  assert.deepEqual(unsafeCopy({ where: 'caption:s1', audience: 'kid' }), kid);
  assert.deepEqual(unsafeCopy({ where: 'caption:s1' }), kid, 'a caption is always a kid');
});

test('flaggedSceneId: the scene a flag points at, by position', () => {
  const scenes = [{ id: 'a', position: 1 }, { id: 'b', position: 2 }, { id: 'c' }];
  assert.equal(flaggedSceneId({ safety: { flagged: true, where: 'scene:2' }, scenes }), 'b');
  assert.equal(flaggedSceneId({ safety: { flagged: true, where: 'scene:3' }, scenes }), 'c', 'falls back to the order');
  assert.equal(flaggedSceneId({ safety: { flagged: true, where: 'transcript' }, scenes }), null);
  assert.equal(flaggedSceneId({ safety: null, scenes }), null);
  assert.equal(flaggedSceneId({ safety: { flagged: true, where: 'scene:9' }, scenes }), null);
});

test('shouldWarnCaption: once per caption text, again when the kid types something new', () => {
  const warned = new Set();
  assert.equal(shouldWarnCaption(warned, 's1', 'bad words'), true);
  assert.equal(shouldWarnCaption(warned, 's1', 'bad words'), false);
  assert.equal(shouldWarnCaption(warned, 's1', 'other bad words'), true);
  assert.equal(shouldWarnCaption(warned, 's2', 'bad words'), true, 'another scene is a new caption');
});

test('flaggedFrom: passes on the saved story the server sends with a caption refusal', () => {
  const story = { id: 's1', illustrations: { a: { caption: '' } } };
  const api = new ApiError('x', {
    status: 422,
    body: { code: 'CONTENT_FLAGGED', details: { category: 'sexual', where: 'caption:a', story } },
  });
  assert.deepEqual(flaggedFrom(api), { category: 'sexual', where: 'caption:a', story });
});

test('unsafeCopy: words only in the recording are a note, not a stop', () => {
  assert.deepEqual(unsafeCopy({ where: 'transcript' }), {
    title: "Let's keep it kind",
    message: "Some words in the recording aren't okay for young readers. They won't be in the pictures.",
    confirmLabel: 'Okay',
  });
});

test('captionSceneId: the scene of a caption flag, and null for any other flag', () => {
  assert.equal(captionSceneId({ where: 'caption:s1' }), 's1');
  assert.equal(captionSceneId({ where: 'scene:2' }), null);
  assert.equal(captionSceneId({ where: 'title' }), null);
  assert.equal(captionSceneId(null), null);
});

test('remindOnOpen: a part that still needs a change reminds on open; a recording-only note does not', () => {
  assert.equal(remindOnOpen({ flagged: true, where: 'scene:2' }), true);
  assert.equal(remindOnOpen({ flagged: true, where: 'title' }), true);
  assert.equal(remindOnOpen({ flagged: true, where: 'transcript' }), false);
  assert.equal(remindOnOpen(null), false);
});
