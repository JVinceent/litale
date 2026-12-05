import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyApprovedCharacters,
  applyApprovedDraft,
  castToList,
  findLookAlike,
  guessDesign,
  listStoryPeople,
  sceneCastProblem,
} from '../src/domain/story.js';
import { createStoryUseCases } from '../src/application/storyUseCases.js';
import { createMockStoryRepository } from '../src/adapters/outbound/mock/mockStoryRepository.js';
import { createMockAuthAdapter } from '../src/adapters/outbound/mock/mockAuthAdapter.js';
import { createMockFileStorage } from '../src/adapters/outbound/mock/mockFileStorage.js';
import { createMockVoiceNarrator } from '../src/adapters/outbound/mock/mockVoiceNarrator.js';
import { createMockColoringPages } from '../src/adapters/outbound/mock/mockColoringPages.js';
import { createMockSceneAssistant } from '../src/adapters/outbound/mock/mockSceneAssistant.js';
import {
  createFakeFamilyCharacters,
  createFakeIllustrationGenerator,
  createFakeImageCleaner,
  createFakeSceneDivider,
  createFakeSpeechToText,
} from '../src/adapters/outbound/fake/fakeAiAdapters.js';
import { createAppServices } from '../src/config/container.js';

// A story as the backend returns it after /process (two people, structured scenes).
const processedStory = () => ({
  id: 'story-1',
  familyId: 'fam-1',
  status: 'recorded',
  storyCharacters: [
    { id: 'char_001', role: 'storyteller (girl)', name: null },
    { id: 'char_002', role: 'grandfather', name: 'Isko' },
    { id: 'char_003', role: 'neighbor', name: null }, // never appears in a scene
  ],
  scenes: [1, 2, 3, 4].map((position) => ({
    id: `scene-${position}`,
    position,
    text: `Scene ${position} words.`,
    setting: 'a jeepney',
    characters:
      position === 1
        ? [{ character_id: 'char_002', life_stage: 'unknown', action: 'drives' }]
        : [
            { character_id: 'char_001', life_stage: 'child', action: 'waves' },
            { character_id: 'char_002', life_stage: 'elderly', action: 'smiles' },
          ],
  })),
});

const approved = (story) =>
  applyApprovedCharacters(applyApprovedDraft(story, { transcript: ['x'], scenes: story.scenes }), { characterIds: [] });

function makeUseCases(coloringPages = createMockColoringPages({ delayMs: 0 })) {
  return createStoryUseCases({
    storyRepository: createMockStoryRepository({ delayMs: 0 }),
    auth: createMockAuthAdapter({ id: 'u1', familyId: 'fam-1', name: 'Lola', voiceId: null }),
    fileStorage: createMockFileStorage(),
    voiceNarrator: createMockVoiceNarrator(),
    speechToText: createFakeSpeechToText({ delayMs: 0 }),
    sceneDivider: createFakeSceneDivider({ delayMs: 0 }),
    familyCharacters: createFakeFamilyCharacters({ delayMs: 0 }),
    illustrationGenerator: createFakeIllustrationGenerator({ delayMs: 0 }),
    imageCleaner: createFakeImageCleaner({ delayMs: 0 }),
    coloringPages,
    sceneAssistant: createMockSceneAssistant({ delayMs: 0 }),
  });
}

test('domain: who is who — people in the scenes, guesses, and cast checks', () => {
  assert.equal(guessDesign('grandmother'), 'female');
  assert.equal(guessDesign('Lolo'), 'male');
  assert.equal(guessDesign('storyteller (girl)'), 'female');
  assert.equal(guessDesign('woman'), 'female');
  assert.equal(guessDesign('neighbor'), null);
  assert.equal(guessDesign(null), null);

  const people = listStoryPeople(processedStory());
  assert.deepEqual(
    people.map((p) => [p.id, p.label, p.suggestedDesign, p.suggestedLifeStage]),
    [
      ['char_002', 'Isko (grandfather)', 'male', 'elderly'],
      ['char_001', 'storyteller (girl)', 'female', 'child'],
    ],
  );
  assert.deepEqual(listStoryPeople({ scenes: [{ id: 's', text: 'no people' }] }), []);
  assert.deepEqual(listStoryPeople(null), []);

  const scene = processedStory().scenes[1];
  const people2 = listStoryPeople(processedStory());
  // Nobody chosen yet is not a problem: those people are drawn from the back.
  assert.equal(sceneCastProblem(scene, {}, people2), null);
  assert.equal(
    sceneCastProblem(scene, { char_001: { design: null, lifeStage: 'adult' }, char_002: { design: null, lifeStage: 'adult' } }, people2),
    null,
    'two people of unknown gender cannot look like twins',
  );
  assert.deepEqual(
    findLookAlike(scene, { char_001: { design: 'male', lifeStage: 'elderly' }, char_002: { design: 'male', lifeStage: 'elderly' } }, people2),
    { firstId: 'char_001', secondId: 'char_002' },
  );
  assert.equal(
    sceneCastProblem(scene, { char_001: { design: 'female', lifeStage: 'child' }, char_002: { design: 'male', lifeStage: 'elderly' } }, people2),
    null,
  );
  assert.match(
    sceneCastProblem(scene, { char_001: { design: 'male', lifeStage: 'elderly' }, char_002: { design: 'male', lifeStage: 'elderly' } }, people2),
    /look the same/,
  );
  assert.equal(sceneCastProblem({ id: 'old', text: 'no details' }, {}, []), null);

  assert.deepEqual(castToList({ char_002: { design: 'male', lifeStage: 'elderly' }, char_009: { design: null, lifeStage: 'adult' } }), [
    { storyCharacterId: 'char_002', design: 'male', lifeStage: 'elderly' },
    { storyCharacterId: 'char_009', design: null, lifeStage: 'adult' },
  ]);
});

test('use cases: make, accept and save scene pictures (mock coloring pages)', async () => {
  const useCases = makeUseCases();
  const cast = { char_001: { design: 'female', lifeStage: 'child' }, char_002: { design: 'male', lifeStage: 'elderly' } };

  await assert.rejects(
    () => useCases.makeScenePicture({ story: processedStory(), sceneId: 'scene-2', cast }),
    /approved/i,
  );

  const story = approved(processedStory());
  const unchosen = await useCases.makeScenePicture({ story, sceneId: 'scene-3', cast: {} });
  assert.equal(unchosen.status, 'ready_for_review', 'people not chosen yet are drawn from the back');
  await assert.rejects(() => useCases.makeScenePicture({ story, sceneId: 'nope', cast }), /not found/);

  const first = await useCases.makeScenePicture({ story, sceneId: 'scene-2', cast });
  assert.equal(first.sceneId, 'scene-2');
  assert.equal(first.status, 'ready_for_review');
  assert.match(first.pageUrl, /^data:image\/svg\+xml/);
  assert.equal(first.width, 1024);
  assert.equal(first.height, 768);

  const second = await useCases.makeScenePicture({ story, sceneId: 'scene-2', cast });
  assert.notEqual(second.generationId, first.generationId);

  const accepted = await useCases.reviewScenePicture({ story, sceneId: 'scene-2', generationId: second.generationId, status: 'accepted' });
  assert.equal(accepted.status, 'accepted');
  const history = await useCases.listScenePictures({ story, sceneId: 'scene-2' });
  assert.deepEqual(history.map((p) => p.generationId), [second.generationId, first.generationId]);

  const saved = await useCases.savePictures({ story, pages: { 'scene-2': accepted } });
  assert.equal(saved.coloringPages['scene-2'].generationId, second.generationId);
  assert.equal('pageUrl' in saved.coloringPages['scene-2'], false, 'signed URLs are not stored');
});

test('http mode: coloring pages go to the backend routes with the cast', async () => {
  const calls = [];
  const page = { generationId: 'gen-1', sceneId: 'scene-2', status: 'ready_for_review', pageUrl: 'http://x/p.png' };
  const fakeFetch = async (url, init) => {
    calls.push({ url, method: init.method, body: init.body ? JSON.parse(init.body) : null });
    const json = (payload, status = 200) => ({
      ok: true,
      status,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => payload,
    });
    if (init.method === 'POST') return json(page, 201);
    if (init.method === 'PATCH') return json({ ...page, status: 'accepted' });
    return json([page]);
  };

  const { storyUseCases } = createAppServices({
    env: { VITE_API_MODE: 'http', VITE_API_BASE_URL: 'http://localhost:3000' },
    fetchImpl: fakeFetch,
  });
  const story = approved(processedStory());
  const cast = { char_001: { design: 'female', lifeStage: 'child' }, char_002: { design: 'male', lifeStage: 'elderly' } };

  await storyUseCases.makeScenePicture({ story, sceneId: 'scene-2', cast });
  await storyUseCases.listScenePictures({ story, sceneId: 'scene-2' });
  await storyUseCases.reviewScenePicture({ story, sceneId: 'scene-2', generationId: 'gen-1', status: 'accepted' });

  const base = 'http://localhost:3000/api/stories/story-1/scenes/scene-2/coloring-pages';
  assert.deepEqual(calls, [
    {
      url: base,
      method: 'POST',
      body: {
        cast: [
          { storyCharacterId: 'char_001', design: 'female', lifeStage: 'child' },
          { storyCharacterId: 'char_002', design: 'male', lifeStage: 'elderly' },
        ],
      },
    },
    { url: base, method: 'GET', body: null },
    { url: `${base}/gen-1`, method: 'PATCH', body: { status: 'accepted' } },
  ]);
});

test('Who is who: animals and plants need no design; the story\'s own words suggest woman or man', () => {
  const story = {
    storyCharacters: [
      { id: 'char_001', role: 'turtle', kind: 'animal' },
      { id: 'char_002', role: 'fisherman', kind: 'person', gender: 'woman' },
    ],
    scenes: [
      {
        position: 1,
        characters: [
          { character_id: 'char_001', life_stage: 'unknown', action: 'swims', kind: 'animal' },
          { character_id: 'char_002', life_stage: 'adult', action: 'waves', kind: 'person' },
        ],
      },
    ],
  };
  const people = listStoryPeople(story);
  assert.deepEqual(people.map((p) => p.id), ['char_002']);
  assert.equal(people[0].suggestedDesign, 'female', '"woman" from the story wins over the role');

  // Nothing blocks the picture: an unchosen person is drawn from the back, the turtle from the words.
  assert.equal(sceneCastProblem(story.scenes[0], {}, people), null);
  assert.equal(sceneCastProblem(story.scenes[0], { char_002: { design: 'female', lifeStage: 'adult' } }, people), null);
  const onlyTurtle = { position: 2, characters: [story.scenes[0].characters[0]] };
  assert.equal(sceneCastProblem(onlyTurtle, {}, people), null);
});

test('isBackupPage: only pages the backup model drew after the main model failed', async () => {
  const { isBackupPage } = await import('../src/domain/story.js');
  assert.equal(isBackupPage({ model: '@cf/black-forest-labs/flux-2-klein-4b (backup)' }), true);
  assert.equal(isBackupPage({ model: '@cf/black-forest-labs/flux-2-klein-4b' }), false, 'FLUX-only mode is not a backup');
  assert.equal(isBackupPage({ model: 'gpt-image-2.6-sunburst' }), false);
  assert.equal(isBackupPage(null), false);
});
