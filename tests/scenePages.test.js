import test from 'node:test';
import assert from 'node:assert/strict';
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
} from '../src/adapters/outbound/fake/doriaFakeAdapters.js';

function makeUseCases(coloringPages) {
  return createStoryUseCases({
    storyRepository: createMockStoryRepository({ delayMs: 0, seedStories: [] }),
    auth: createMockAuthAdapter({ id: 'u1', familyId: 'fam-1', name: 'Lola', voiceId: null }),
    fileStorage: createMockFileStorage(),
    voiceNarrator: createMockVoiceNarrator(),
    coloringPages,
    sceneAssistant: createMockSceneAssistant({ delayMs: 0 }),
    speechToText: createFakeSpeechToText({ delayMs: 0 }),
    sceneDivider: createFakeSceneDivider({ delayMs: 0 }),
    familyCharacters: createFakeFamilyCharacters({ delayMs: 0 }),
    illustrationGenerator: createFakeIllustrationGenerator({ delayMs: 0 }),
    imageCleaner: createFakeImageCleaner({ delayMs: 0 }),
  });
}

test('loadScenePages: fresh links for the pages kept on the story', async () => {
  const calls = [];
  const history = {
    's-1': [
      { generationId: 'g-2', status: 'rejected', pageUrl: 'http://x/g-2.png' },
      { generationId: 'g-1', status: 'accepted', pageUrl: 'http://x/g-1.png?fresh' },
    ],
    's-3': [{ generationId: 'g-9', status: 'accepted', pageUrl: null }],
  };
  const coloringPages = {
    generate: async () => ({}),
    review: async () => ({}),
    list: async ({ storyId, sceneId }) => {
      calls.push(`${storyId}/${sceneId}`);
      if (sceneId === 's-4') throw new Error('offline');
      return history[sceneId] ?? [];
    },
  };
  const story = {
    id: 'story-1',
    scenes: ['s-1', 's-2', 's-3', 's-4'].map((id) => ({ id })),
    coloringPages: {
      's-1': { generationId: 'g-1', sceneId: 's-1', status: 'accepted' },
      's-3': { generationId: 'g-9', sceneId: 's-3', status: 'accepted' },
      's-4': { generationId: 'g-4', sceneId: 's-4', status: 'accepted' },
    },
  };

  const pages = await makeUseCases(coloringPages).loadScenePages({ story });
  assert.deepEqual(pages, { 's-1': 'http://x/g-1.png?fresh' }, 'the kept version, not the newest one');
  assert.deepEqual(
    calls.sort(),
    ['story-1/s-1', 'story-1/s-2', 'story-1/s-3', 'story-1/s-4'],
    'every scene is checked; s-2 has no page and keeps the sample drawing',
  );

  assert.deepEqual(await makeUseCases(coloringPages).loadScenePages({ story: null }), {});
  assert.deepEqual(await makeUseCases(coloringPages).loadScenePages({ story: { id: 'x', scenes: [] } }), {});
});

test('loadScenePages: without a saved choice, the page accepted in Review is used', async () => {
  const coloringPages = {
    generate: async () => ({}),
    review: async () => ({}),
    list: async ({ sceneId }) =>
      sceneId === 's-1'
        ? [
            { generationId: 'g-3', status: 'ready_for_review', pageUrl: 'http://x/g-3.png' },
            { generationId: 'g-2', status: 'accepted', pageUrl: 'http://x/g-2.png' },
          ]
        : [{ generationId: 'g-5', status: 'rejected', pageUrl: 'http://x/g-5.png' }],
  };
  // A book reloaded from the database before the choice was saved: no coloringPages at all.
  const story = { id: 'story-2', scenes: [{ id: 's-1' }, { id: 's-2' }] };
  const pages = await makeUseCases(coloringPages).loadScenePages({ story });
  assert.deepEqual(pages, { 's-1': 'http://x/g-2.png' }, 'only an accepted page, never a rejected or unreviewed one');
});
