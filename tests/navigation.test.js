import test from 'node:test';
import assert from 'node:assert/strict';
import { hashFor, historyAction, historyState, readEntry } from '../src/domain/navigation.js';

test('each screen has its own address; the landing page has none', () => {
  assert.equal(hashFor('home'), '');
  assert.equal(hashFor('record'), '#/record');
  assert.equal(hashFor('review'), '#/review');
});

test('a new screen is a new history entry; another story on the same screen is not', () => {
  const at = historyState({ step: 'read', storyId: 'a' });
  assert.equal(historyAction(at, { step: 'review', storyId: 'a' }), 'push');
  assert.equal(historyAction(at, { step: 'read', storyId: 'b' }), 'replace');
  assert.equal(historyAction(at, { step: 'read', storyId: 'a' }), null);
});

test('the first screen takes over the entry the browser already has', () => {
  assert.equal(historyAction(null, { step: 'home', storyId: null }), 'replace');
});

test('an entry is read back from history, else from the address, else the landing page', () => {
  assert.deepEqual(readEntry(historyState({ step: 'review', storyId: 'a' }), ''), { step: 'review', storyId: 'a' });
  assert.deepEqual(readEntry(null, '#/read'), { step: 'read', storyId: null });
  assert.deepEqual(readEntry(null, '#/nowhere'), { step: 'home', storyId: null });
  assert.deepEqual(readEntry({ litale: true, step: 'nowhere' }, ''), { step: 'home', storyId: null });
});
