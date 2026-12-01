import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STORY_STATUS,
  applyApprovedCharacters,
  applyApprovedDraft,
  applyColoringPage,
  applyIllustrations,
  buildStoryTitle,
  canGenerateColoringPages,
  transcriptToParagraphs,
  upsertStoryInList,
  validateScenes,
} from '../src/domain/story.js';
import { assertPort } from '../src/domain/ports.js';
import { createStoryUseCases } from '../src/application/storyUseCases.js';
import { createMockStoryRepository } from '../src/adapters/outbound/mock/mockStoryRepository.js';
import { createMockAuthAdapter } from '../src/adapters/outbound/mock/mockAuthAdapter.js';
import { createMockFileStorage } from '../src/adapters/outbound/mock/mockFileStorage.js';
import { createMockVoiceNarrator } from '../src/adapters/outbound/mock/mockVoiceNarrator.js';
import {
  createFakeFamilyCharacters,
  createFakeIllustrationGenerator,
  createFakeImageCleaner,
  createFakeSceneDivider,
  createFakeSpeechToText,
} from '../src/adapters/outbound/fake/doriaFakeAdapters.js';
import { createAppServices } from '../src/config/container.js';

function makeFastFakeUseCases() {
  return createStoryUseCases({
    storyRepository: createMockStoryRepository({ delayMs: 0 }),
    auth: createMockAuthAdapter({ id: 'u1', familyId: 'fam-1', name: 'Lola', voiceId: 'v1' }),
    fileStorage: createMockFileStorage(),
    voiceNarrator: createMockVoiceNarrator(),
    speechToText: createFakeSpeechToText({ delayMs: 0 }),
    sceneDivider: createFakeSceneDivider({ delayMs: 0 }),
    familyCharacters: createFakeFamilyCharacters({ delayMs: 0 }),
    illustrationGenerator: createFakeIllustrationGenerator({ delayMs: 0 }),
    imageCleaner: createFakeImageCleaner({ delayMs: 0 }),
  });
}

test('domain: title, validation, transcript parsing, and approval workflow guard', () => {
  assert.equal(
    buildStoryTitle({ narratorName: 'Lola', promptLabel: 'A childhood game', existingCount: 2 }),
    "Lola's Tale: A childhood game",
  );
  assert.equal(
    buildStoryTitle({ narratorName: 'Lolo', promptLabel: null, existingCount: 2 }),
    "Lolo's Tale #3",
  );

  assert.equal(validateScenes([]).valid, false);
  assert.equal(validateScenes([{ id: 's1', title: 'One', text: '   ' }]).valid, false);
  const ok = validateScenes([{ id: 's1', title: 'One', text: '  Hello sun!  ' }]);
  assert.equal(ok.valid, true);
  assert.equal(ok.scenes[0].text, 'Hello sun!');

  assert.deepEqual(transcriptToParagraphs({ text: 'First.\n\nSecond.', words: [] }), ['First.', 'Second.']);

  const recorded = { id: '1', familyId: 'fam-1', status: STORY_STATUS.RECORDED };
  assert.equal(canGenerateColoringPages(recorded), false);

  const reviewed = applyApprovedDraft(recorded, { transcript: ['hi'], scenes: ok.scenes });
  assert.equal(reviewed.status, STORY_STATUS.REVIEWED);
  assert.equal(canGenerateColoringPages(reviewed), false); // characters not approved yet

  const approvedBoth = applyApprovedCharacters(reviewed, { characterIds: ['char-lola'] });
  assert.equal(approvedBoth.status, STORY_STATUS.CHARACTERS_APPROVED);
  assert.equal(canGenerateColoringPages(approvedBoth), true);

  const withPage = applyColoringPage(approvedBoth, { sceneId: 's1', imageUrl: 'fake://p.png', width: 1024, height: 1024 });
  assert.equal(withPage.coloringPages.s1.width, 1024);

  const illustrated = applyIllustrations(withPage, { scenes: ok.scenes, illustrations: { s1: { caption: 'Yay' } } });
  assert.equal(illustrated.status, STORY_STATUS.ILLUSTRATED);

  const list = upsertStoryInList([{ id: 'old' }], illustrated);
  assert.equal(list[0].id, '1');
});

test('ports: assertPort rejects incomplete adapters', () => {
  assert.throws(() => assertPort('storyRepository', { listStories: () => [] }), /createStoryFromRecording/);
  assert.throws(() => assertPort('familyCharacters', { listFamilyCharacters: () => [] }), /extractFromStory/);
  assert.throws(() => assertPort('imageCleaner', {}), /cleanToColoringPage/);
});

test('use cases: Doria 5 fake ports + approval rule + single-scene regeneration', async () => {
  const useCases = makeFastFakeUseCases();
  const user = await useCases.getCurrentStoryteller();
  assert.equal(user.familyId, 'fam-1');

  const recorded = await useCases.recordStory({
    familyId: user.familyId,
    audioBlob: null,
    durationSeconds: 42,
    promptId: 'favorite-food',
    promptLabel: 'A favorite food',
    narratorName: user.name,
    existingCount: 0,
  });

  // Draft uses SpeechToText → SceneDivider (4 scenes, positions 1–4, draft shapes)
  const draft = await useCases.generateDraft({
    familyId: user.familyId,
    storyId: recorded.id,
    audioUrl: recorded.audioUrl,
    narratorName: user.name,
  });
  assert.equal(typeof draft.transcriptData.text, 'string');
  assert.ok(draft.transcriptData.words.length > 0);
  assert.equal(draft.scenes.length, 4);
  assert.deepEqual(
    draft.scenes.map((s) => s.position),
    [1, 2, 3, 4],
  );
  assert.equal(typeof draft.scenes[0].visual, 'string');

  // Coloring page blocked before story approval
  await assert.rejects(
    () => useCases.generateSceneColoringPage({ story: recorded, sceneId: 'sun' }),
    /story and its characters are approved/i,
  );

  const reviewed = await useCases.approveDraft({
    story: recorded,
    familyId: user.familyId,
    transcript: draft.transcript,
    transcriptData: draft.transcriptData,
    scenes: draft.scenes,
    narratorName: user.name,
  });

  // Coloring page STILL blocked before character approval
  await assert.rejects(
    () => useCases.generateSceneColoringPage({ story: reviewed, sceneId: 'sun' }),
    /story and its characters are approved/i,
  );

  // Extract + approve characters via FamilyCharacters port
  const extracted = await useCases.extractStoryCharacters({
    familyId: user.familyId,
    storyId: reviewed.id,
    scenes: reviewed.scenes,
  });
  assert.ok(extracted.length >= 1);

  const readyForColoring = await useCases.approveCharacters({
    story: reviewed,
    characterIds: extracted.map((c) => c.matchedCharacterId).filter(Boolean),
  });

  // Now single-scene generation succeeds (1024x1024, new generationId per regen, never overwrites history)
  const withSunV1 = await useCases.generateSceneColoringPage({ story: readyForColoring, sceneId: 'sun' });
  assert.equal(withSunV1.coloringPages.sun.width, 1024);
  assert.equal(withSunV1.coloringPages.sun.status, 'ready_for_review');
  assert.ok(withSunV1.coloringPages.sun.generationId);
  assert.equal(withSunV1.coloringPageHistory.sun.length, 1);

  const withSunV2 = await useCases.generateSceneColoringPage({ story: withSunV1, sceneId: 'sun' });
  assert.notEqual(withSunV2.coloringPages.sun.generationId, withSunV1.coloringPages.sun.generationId);
  assert.notEqual(withSunV2.coloringPages.sun.page_path, withSunV1.coloringPages.sun.page_path);
  assert.equal(withSunV2.coloringPageHistory.sun.length, 2);
});

test('composition root in HTTP mode: owned ports call REST, Doria ports stay fake', async () => {
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers, body: init.body });

    const json = (payload, status = 200) => ({
      ok: status >= 200 && status < 300,
      status,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => payload,
      text: async () => JSON.stringify(payload),
    });

    if (url.endsWith('/api/auth/me')) {
      return json({ id: 'u-99', familyId: 'fam-99', name: 'Lola Maria', voiceId: 'voice-42' });
    }
    if (url.includes('/api/stories') && init.method === 'GET') return json([]);
    if (url.endsWith('/api/stories') && init.method === 'POST') {
      return json(
        {
          id: 'story-99',
          familyId: 'fam-99',
          title: "Lola Maria's Tale #1",
          narratorName: 'Lola Maria',
          status: 'recorded',
          createdAt: '2026-11-30T00:00:00.000Z',
        },
        201,
      );
    }
    if (url.endsWith('/api/stories/story-99') && init.method === 'PUT') {
      return json(JSON.parse(init.body));
    }
    if (url.endsWith('/api/files') && init.method === 'POST') {
      return json({ key: 'fam-99/story-99/recording/1.webm', url: 'https://storage.example/1.webm' }, 201);
    }
    return json({ error: 'Unexpected endpoint' }, 404);
  };

  const { storyUseCases } = createAppServices({
    env: { VITE_API_MODE: 'http', VITE_API_BASE_URL: 'http://localhost:3000' },
    getAuthToken: async () => 'jwt-token-123',
    fetchImpl: fakeFetch,
    overrides: {
      speechToText: createFakeSpeechToText({ delayMs: 0 }),
      sceneDivider: createFakeSceneDivider({ delayMs: 0 }),
    },
  });

  const user = await storyUseCases.getCurrentStoryteller();
  assert.equal(user.familyId, 'fam-99');

  const blob = new Blob(['fake-audio'], { type: 'audio/webm' });
  const story = await storyUseCases.recordStory({
    familyId: user.familyId,
    audioBlob: blob,
    durationSeconds: 15,
    narratorName: user.name,
    existingCount: 0,
  });
  assert.equal(story.id, 'story-99');

  // Calling generateDraft uses Doria fake adapters — zero HTTP requests made
  const httpCountBeforeDraft = calls.length;
  const draft = await storyUseCases.generateDraft({
    familyId: user.familyId,
    storyId: story.id,
    audioUrl: 'https://storage.example/1.webm',
    narratorName: user.name,
  });
  assert.equal(calls.length, httpCountBeforeDraft);
  assert.equal(draft.scenes.length, 4);

  const uploaded = await storyUseCases.uploadFile({
    familyId: user.familyId,
    storyId: story.id,
    kind: 'recording',
    file: blob,
  });
  assert.equal(uploaded.url, 'https://storage.example/1.webm');

  assert.equal(calls.every((c) => c.headers.Authorization === 'Bearer jwt-token-123'), true);
});

test('composition root in HTTP mode: Step 2 calls POST /process and POST /approve-story', async () => {
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, method: init.method });
    const json = (payload, status = 200) => ({
      ok: true,
      status,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => payload,
      text: async () => JSON.stringify(payload),
    });

    if (url.endsWith('/api/stories/s-1/process')) {
      return json({
        id: 's-1',
        title: 'Mango Tree',
        transcript: ['Paragraph one.', 'Paragraph two.'],
        word_timings: [{ word: 'Paragraph', start: 0, end: 0.4 }],
        scenes: [1, 2, 3, 4].map((pos) => ({ id: `sc-${pos}`, position: pos, title: `Scene ${pos}`, text: `Line ${pos}.` })),
      });
    }
    if (url.endsWith('/api/stories/s-1/approve-story')) {
      const body = JSON.parse(init.body);
      return json({ id: 's-1', title: body.title, scenes: body.scenes, status: 'reviewed', storyApproved: true });
    }
    return json({});
  };

  const { storyUseCases } = createAppServices({
    env: { VITE_API_MODE: 'http', VITE_API_BASE_URL: 'http://localhost:3000' },
    fetchImpl: fakeFetch,
  });

  const draft = await storyUseCases.generateDraft({ storyId: 's-1', narratorName: 'Lola' });
  assert.equal(draft.scenes.length, 4);
  assert.equal(calls.filter((c) => c.url.endsWith('/process')).length, 1);

  const approved = await storyUseCases.approveDraft({
    story: { id: 's-1', title: 'Mango Tree', status: 'recorded' },
    transcript: draft.transcript,
    scenes: draft.scenes,
  });
  assert.equal(approved.storyApproved, true);
  assert.equal(calls.some((c) => c.url.endsWith('/approve-story')), true);
});
