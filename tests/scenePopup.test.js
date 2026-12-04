import test from 'node:test';
import assert from 'node:assert/strict';
import { canGenerateColoringPages } from '../src/domain/story.js';
import { createStoryUseCases } from '../src/application/storyUseCases.js';
import { createMockStoryRepository } from '../src/adapters/outbound/mock/mockStoryRepository.js';
import { createMockAuthAdapter } from '../src/adapters/outbound/mock/mockAuthAdapter.js';
import { createMockFileStorage } from '../src/adapters/outbound/mock/mockFileStorage.js';
import { createMockVoiceNarrator } from '../src/adapters/outbound/mock/mockVoiceNarrator.js';
import { createMockColoringPages } from '../src/adapters/outbound/mock/mockColoringPages.js';
import { createMockSceneAssistant } from '../src/adapters/outbound/mock/mockSceneAssistant.js';
import { createHttpStoryPipelineAdapters } from '../src/adapters/outbound/http/httpStoryPipelineAdapter.js';
import {
  createFakeFamilyCharacters,
  createFakeIllustrationGenerator,
  createFakeImageCleaner,
  createFakeSceneDivider,
  createFakeSpeechToText,
} from '../src/adapters/outbound/fake/doriaFakeAdapters.js';
import { createAppServices } from '../src/config/container.js';

const scene = {
  id: 'scene-2',
  position: 2,
  text: 'Sumakay kami ng jeep.',
  visual: 'Two people in a jeepney.',
  characters: [{ character_id: 'char_002', life_stage: 'elderly', action: 'sits in the jeepney' }],
  setting: 'inside a jeepney',
  time: null,
  objects: [],
};

function makeUseCases(overrides = {}) {
  return createStoryUseCases({
    storyRepository: createMockStoryRepository({ delayMs: 0, seedStories: [] }),
    auth: createMockAuthAdapter({ id: 'u1', familyId: 'fam-1', name: 'Lola', voiceId: null }),
    fileStorage: createMockFileStorage(),
    voiceNarrator: createMockVoiceNarrator(),
    coloringPages: createMockColoringPages({ delayMs: 0 }),
    sceneAssistant: createMockSceneAssistant({ delayMs: 0 }),
    speechToText: createFakeSpeechToText({ delayMs: 0 }),
    sceneDivider: createFakeSceneDivider({ delayMs: 0 }),
    familyCharacters: createFakeFamilyCharacters({ delayMs: 0 }),
    illustrationGenerator: createFakeIllustrationGenerator({ delayMs: 0 }),
    imageCleaner: createFakeImageCleaner({ delayMs: 0 }),
    ...overrides,
  });
}

test('reviseScene: asks the scene assistant and never changes the reading words', async () => {
  const useCases = makeUseCases();
  const story = { id: 'story-1', scenes: [scene] };

  const proposal = await useCases.reviseScene({ story, scene, request: 'Lolo is driving' });
  assert.equal(proposal.id, 'scene-2');
  assert.equal(proposal.text, scene.text);
  assert.match(proposal.visual, /Lolo is driving/);

  await assert.rejects(() => useCases.reviseScene({ story, scene, request: '   ' }), /what should change/i);
  await assert.rejects(() => useCases.reviseScene({ story: null, scene, request: 'x' }), /story/i);
});

test('prepareForPictures: saves the draft and approves story and characters in one go', async () => {
  const useCases = makeUseCases();
  const recorded = await useCases.recordStory({ familyId: 'fam-1', durationSeconds: 10, narratorName: 'Lola' });
  assert.equal(canGenerateColoringPages(recorded), false);

  const draft = { transcript: ['Sumakay kami ng jeep.'], transcriptData: null, scenes: [scene] };
  const ready = await useCases.prepareForPictures({ story: recorded, familyId: 'fam-1', draft, narratorName: 'Lola' });
  assert.equal(canGenerateColoringPages(ready), true);
  assert.equal(ready.scenes[0].setting, 'inside a jeepney', 'edited picture details are saved');

  // Already approved: it only saves the latest draft.
  const edited = { ...draft, scenes: [{ ...scene, setting: 'on a busy street' }] };
  const again = await useCases.prepareForPictures({ story: ready, familyId: 'fam-1', draft: edited, narratorName: 'Lola' });
  assert.equal(again.scenes[0].setting, 'on a busy street');
  assert.equal(canGenerateColoringPages(again), true);
});

test('generateDraft keeps the story people from the backend', async () => {
  const backendStory = {
    id: 'story-9',
    title: 'Jeep',
    transcript: ['Sumakay kami ng jeep.'],
    word_timings: [],
    storyCharacters: [{ id: 'char_002', role: 'grandfather', name: 'Isko' }],
    storyNotes: { questions: ['Did you say "Kinilig" instead of "Hinilig"?'] },
    scenes: [scene],
  };
  const pipeline = createHttpStoryPipelineAdapters({ postJson: async () => backendStory });
  const useCases = makeUseCases({ speechToText: pipeline.speechToText, sceneDivider: pipeline.sceneDivider });

  const draft = await useCases.generateDraft({ storyId: 'story-9', narratorName: 'Lola' });
  assert.deepEqual(draft.storyCharacters, backendStory.storyCharacters);
  assert.deepEqual(draft.storyNotes, backendStory.storyNotes, 'the questions for the parent come along');

  const offline = await makeUseCases().generateDraft({ storyId: null, narratorName: 'Lola' });
  assert.deepEqual(offline.storyCharacters, []);
  assert.ok(offline.storyNotes.questions.length > 0, 'mock mode shows sample questions');
});

test('http mode: Ask posts the draft scene and the request to the revise route', async () => {
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, method: init.method, body: JSON.parse(init.body) });
    return {
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ ...scene, setting: 'driver seat of a jeepney' }),
    };
  };
  const { storyUseCases } = createAppServices({
    env: { VITE_API_MODE: 'http', VITE_API_BASE_URL: 'http://localhost:3000' },
    fetchImpl: fakeFetch,
  });

  const proposal = await storyUseCases.reviseScene({ story: { id: 'story-1' }, scene, request: 'Lolo is driving' });
  assert.equal(proposal.setting, 'driver seat of a jeepney');
  assert.deepEqual(calls, [
    {
      url: 'http://localhost:3000/api/stories/story-1/scenes/scene-2/revise',
      method: 'POST',
      body: { scene, request: 'Lolo is driving' },
    },
  ]);
});
