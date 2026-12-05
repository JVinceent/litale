import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { DEMO_BOOKS, withDemoBooks } from '../src/constants/demoBooks.js';
import { isDemoStory } from '../src/domain/story.js';
import { createStoryUseCases } from '../src/application/storyUseCases.js';
import { createMockStoryRepository } from '../src/adapters/outbound/mock/mockStoryRepository.js';
import { createMockAuthAdapter } from '../src/adapters/outbound/mock/mockAuthAdapter.js';
import { createMockFileStorage } from '../src/adapters/outbound/mock/mockFileStorage.js';
import { createMockVoiceNarrator } from '../src/adapters/outbound/mock/mockVoiceNarrator.js';
import { createMockSceneAssistant } from '../src/adapters/outbound/mock/mockSceneAssistant.js';
import {
  createFakeFamilyCharacters,
  createFakeIllustrationGenerator,
  createFakeImageCleaner,
  createFakeSceneDivider,
  createFakeSpeechToText,
} from '../src/adapters/outbound/fake/fakeAiAdapters.js';

const publicFile = (url) => fileURLToPath(new URL(`../public${url}`, import.meta.url));

function makeUseCases({ seedStories = [], coloringPages } = {}) {
  return createStoryUseCases({
    storyRepository: createMockStoryRepository({ delayMs: 0, seedStories }),
    auth: createMockAuthAdapter({ id: 'u1', familyId: 'fam-1', name: 'Lola', voiceId: null }),
    fileStorage: createMockFileStorage(),
    voiceNarrator: createMockVoiceNarrator(),
    coloringPages: coloringPages ?? { list: async () => { throw new Error('should not be called'); }, generate: async () => ({}), review: async () => ({}) },
    sceneAssistant: createMockSceneAssistant({ delayMs: 0 }),
    speechToText: createFakeSpeechToText({ delayMs: 0 }),
    sceneDivider: createFakeSceneDivider({ delayMs: 0 }),
    familyCharacters: createFakeFamilyCharacters({ delayMs: 0 }),
    illustrationGenerator: createFakeIllustrationGenerator({ delayMs: 0 }),
    imageCleaner: createFakeImageCleaner({ delayMs: 0 }),
  });
}

test('demo books: 5 books, each with 4 scenes in English and Tagalog and a page picture for every scene', () => {
  assert.deepEqual(DEMO_BOOKS.map((b) => b.title), [
    'Ang Pagong at ang Matsing',
    'The Tortoise and the Hare',
    'Alamat ng Pinya',
    'The Three Little Pigs',
    'Alamat ng Bahaghari',
  ]);
  for (const book of DEMO_BOOKS) {
    assert.ok(isDemoStory(book), book.id);
    assert.match(book.id, /^demo-/);
    assert.equal(book.scenes.length, 4, book.title);
    const ids = new Set(book.scenes.map((s) => s.id));
    assert.equal(ids.size, 4, `${book.title} scene ids are unique`);
    for (const scene of book.scenes) {
      assert.ok(scene.title && scene.text && scene.textTl, `${book.title} ${scene.id} has a title, English and Tagalog`);
      const url = book.demoPages[scene.id];
      assert.match(url, /^\/demo-books\/[a-z-]+\/scene-[1-4]\.png$/);
      assert.ok(existsSync(publicFile(url)), `${url} exists in public/`);
    }
  }
  assert.equal(DEMO_BOOKS[0].scenes[0].text, 'Pagong and Matsing found a big banana tree floating in the river.');
  assert.equal(DEMO_BOOKS[4].scenes[3].textTl, 'Isang makulay na bahaghari ang lumitaw sa langit at nagbigay-saya sa lahat.');
});

test('withDemoBooks: family books first, demo books after, and no demo twice', () => {
  const family = [{ id: 'story-1', title: 'Mine', scenes: [] }, { ...DEMO_BOOKS[1] }];
  const shelf = withDemoBooks(family);
  assert.deepEqual(shelf.map((b) => b.id), ['story-1', ...DEMO_BOOKS.map((b) => b.id)]);
  assert.deepEqual(withDemoBooks().map((b) => b.id), DEMO_BOOKS.map((b) => b.id));
  assert.equal(isDemoStory({ id: 'story-1' }), false);
  assert.equal(isDemoStory(null), false);
});

test('loadStoryTree: the family books, newest first, then the demo books', async () => {
  const useCases = makeUseCases({
    seedStories: [
      { id: 'old', familyId: 'local-family', title: 'Old', createdAt: '2026-01-01T00:00:00.000Z', scenes: [] },
      { id: 'new', familyId: 'local-family', title: 'New', createdAt: '2026-06-01T00:00:00.000Z', scenes: [] },
    ],
  });
  const shelf = await useCases.loadStoryTree();
  assert.deepEqual(shelf.map((b) => b.id), ['new', 'old', ...DEMO_BOOKS.map((b) => b.id)]);
});

test('loadScenePages: a demo book uses its saved pictures and never asks the backend', async () => {
  const useCases = makeUseCases();
  const book = DEMO_BOOKS[2];
  assert.deepEqual(await useCases.loadScenePages({ story: book }), book.demoPages);
});
