import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { createBackendContainer } from '../src/config/container.js';
import { createMemoryFileStorage } from '../src/adapters/outbound/memory/memoryFileStorage.js';
import { BUCKETS, characterRefPath } from '../src/domain/storagePaths.js';
import { createGroqSpeechToText } from '../src/adapters/outbound/doria/groqSpeechToText.js';
import { createGroqSceneDivider } from '../src/adapters/outbound/doria/groqSceneDivider.js';
import { createCloudflareIllustrationGenerator } from '../src/adapters/outbound/doria/cloudflareIllustrationGenerator.js';
import { buildScenePrompt, PAGE_STYLE } from '../src/adapters/outbound/doria/scenePromptBuilder.js';
import { fakeFetch, fixture, pngHeader } from './helpers/aiAdapterTestUtils.js';

const FAM = '11111111-1111-4111-8111-111111111111';
const STORYTELLER = '33333333-3333-4333-8333-333333333333';
const ISKO = '44444444-4444-4444-8444-444444444444';
const whisper = fixture('jeep.whisper-response.json');
const jeep = fixture('jeep.understanding-responses.json');
const reply = (content) => ({ body: { choices: [{ message: { content: JSON.stringify(content) } }] } });
const JACKET = 2; // scene 3: Isko gives the storyteller his jacket
const M4A = new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20]);

// Real AI adapters with stand-in fetch functions, on the memory backend. No network.
async function setup(env = {}) {
  const fileStorage = createMemoryFileStorage({ baseUrl: 'http://localhost:3000' });
  const imageFetch = fakeFetch({ body: { result: { image: Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64') } } });
  const { storyService } = createBackendContainer({
    env: { STORAGE_MODE: 'memory', ...env },
    overrides: {
      fileStorage,
      speechToText: createGroqSpeechToText({ apiKey: 'k', fetchImpl: fakeFetch({ body: whisper }) }),
      sceneDivider: createGroqSceneDivider({
        apiKey: 'k',
        fetchImpl: fakeFetch(reply(jeep.scenes), reply(jeep.understand), reply(jeep.words)),
      }),
      illustrationGenerator: createCloudflareIllustrationGenerator({ accountId: 'a', token: 't', fetchImpl: imageFetch }),
    },
  });

  const recorded = await storyService.createStoryFromRecording({
    familyId: FAM,
    audioBuffer: M4A,
    mimeType: 'audio/mp4',
    title: 'Untitled Tale',
  });
  const drafted = await storyService.transcribeAndDivideStory({ familyId: FAM, storyId: recorded.id });
  return { storyService, fileStorage, imageFetch, drafted };
}

test('scene details: story characters and per-scene details are kept through review', async () => {
  const { storyService, drafted } = await setup();
  const understood = jeep.understand.scenes[JACKET];

  assert.deepEqual(drafted.storyCharacters.map((c) => c.id), ['char_001', 'char_002']);
  assert.equal(drafted.storyCharacters[1].name, 'Isko');
  const scene = drafted.scenes[JACKET];
  assert.equal(scene.setting, understood.place.value);
  assert.ok(scene.objects.includes('jacket'));
  assert.deepEqual(scene.characters.map((c) => c.character_id), ['char_002', 'char_001']);
  assert.deepEqual(scene.details.handOver, { thing: 'jacket', from: 'char_002', to: 'char_001' });
  assert.equal('sentence_start' in scene, false);
  // The parent's questions are saved with the story.
  assert.ok(drafted.storyNotes.questions.length > 0);

  // The reviewer corrects an action and a character's role before approving.
  const corrected = drafted.scenes.map((s, i) =>
    i === JACKET ? { ...s, characters: s.characters.map((c) => ({ ...c, action: `${c.action} in the rain` })) } : s,
  );
  const approved = await storyService.approveStoryDraft({
    familyId: FAM,
    storyId: drafted.id,
    scenes: corrected,
    characters: drafted.storyCharacters.map((c) => (c.id === 'char_001' ? { ...c, role: 'storyteller' } : c)),
  });
  assert.match(approved.scenes[JACKET].characters[0].action, /in the rain$/);
  assert.deepEqual(approved.scenes[JACKET].details.handOver, scene.details.handOver);
  assert.equal(approved.storyCharacters.find((c) => c.id === 'char_001').role, 'storyteller');
});

test('coloring page: prompt and reference images come from scene data and the cast', async () => {
  const { storyService, fileStorage, imageFetch, drafted } = await setup();
  await storyService.approveStoryDraft({ familyId: FAM, storyId: drafted.id, scenes: drafted.scenes });
  await storyService.approveStoryCharacters({ familyId: FAM, storyId: drafted.id, characterIds: [STORYTELLER, ISKO] });

  const faces = { [STORYTELLER]: pngHeader(374, 449), [ISKO]: pngHeader(355, 427) };
  for (const [characterId, bytes] of Object.entries(faces)) {
    await fileStorage.uploadBytes({
      bucket: BUCKETS.ILLUSTRATIONS,
      path: characterRefPath({ familyId: FAM, characterId, lifeStage: 'adult', view: 'face' }),
      bytes,
      contentType: 'image/png',
    });
  }
  const cast = [
    { storyCharacterId: 'char_001', characterId: STORYTELLER, design: 'female', lifeStage: 'adult' },
    { storyCharacterId: 'char_002', characterId: ISKO, design: 'male', lifeStage: 'adult' },
  ];
  const scene = drafted.scenes[JACKET];

  const page = await storyService.generateSceneColoringPage({ familyId: FAM, storyId: drafted.id, sceneId: scene.id, cast });

  assert.equal(page.status, 'ready_for_review');
  assert.equal(page.width, 1024);
  assert.equal(page.height, 768);
  assert.equal(page.model, '@cf/black-forest-labs/flux-2-klein-4b');

  const castByStoryId = Object.fromEntries(cast.map((c) => [c.storyCharacterId, c]));
  const expected = buildScenePrompt(scene, drafted.storyCharacters, castByStoryId);
  const form = imageFetch.calls[0].init.body;
  assert.equal(form.get('prompt'), expected.prompt);
  assert.ok(form.get('prompt').startsWith(PAGE_STYLE));

  // References are sent in the order the prompt names them ("image 0", "image 1").
  const order = expected.references.map((r) => castByStoryId[r.characterId].characterId);
  for (const [i, characterId] of order.entries()) {
    const sent = new Uint8Array(await form.get(`input_image_${i}`).arrayBuffer());
    assert.deepEqual([...sent], [...faces[characterId]]);
  }
  assert.deepEqual(page.characters, order.map((characterId) => ({ characterId, life_stage: 'adult' })));
});

test('coloring page: built-in faces are not sent unless they are switched on', async () => {
  const { storyService, imageFetch, drafted } = await setup();
  await storyService.approveStoryDraft({ familyId: FAM, storyId: drafted.id, scenes: drafted.scenes });
  await storyService.approveStoryCharacters({ familyId: FAM, storyId: drafted.id, characterIds: [] });
  const cast = [
    { storyCharacterId: 'char_001', design: 'female', lifeStage: 'adult' },
    { storyCharacterId: 'char_002', design: 'male', lifeStage: 'elderly' },
  ];

  const page = await storyService.generateSceneColoringPage({ familyId: FAM, storyId: drafted.id, sceneId: drafted.scenes[JACKET].id, cast });

  const form = imageFetch.calls[0].init.body;
  assert.ok(form.get('prompt').startsWith(PAGE_STYLE));
  assert.doesNotMatch(form.get('prompt'), /reference images/);
  assert.equal(form.get('input_image_0'), null);
  assert.equal(page.characters.length, 2, 'the page still records who is in it');
});

test('coloring page: a cast without characterId uses the built-in faces when switched on', async () => {
  const { storyService, imageFetch, drafted } = await setup({ SEND_BUILTIN_FACES: 'true' });
  await storyService.approveStoryDraft({ familyId: FAM, storyId: drafted.id, scenes: drafted.scenes });
  await storyService.approveStoryCharacters({ familyId: FAM, storyId: drafted.id, characterIds: [] });
  const cast = [
    { storyCharacterId: 'char_001', design: 'female', lifeStage: 'adult' },
    { storyCharacterId: 'char_002', design: 'male', lifeStage: 'elderly' },
  ];
  const scene = drafted.scenes[JACKET];

  const page = await storyService.generateSceneColoringPage({ familyId: FAM, storyId: drafted.id, sceneId: scene.id, cast });

  const castByStoryId = Object.fromEntries(cast.map((c) => [c.storyCharacterId, c]));
  const expected = buildScenePrompt(scene, drafted.storyCharacters, castByStoryId);
  const form = imageFetch.calls[0].init.body;
  assert.equal(form.get('prompt'), expected.prompt);
  for (const [i, ref] of expected.references.entries()) {
    const sent = new Uint8Array(await form.get(`input_image_${i}`).arrayBuffer());
    const face = await readFile(new URL(`../assets/characters/${ref.design}/${ref.lifeStage}_face.png`, import.meta.url));
    assert.deepEqual(Buffer.from(sent), face);
  }
  assert.deepEqual(
    page.characters,
    expected.references.map((r) => ({ characterId: `builtin:${r.design}`, life_stage: r.lifeStage })),
  );
});

test('coloring page: missing cast or legacy reference paths are rejected with 400', async () => {
  const { storyService, drafted } = await setup();
  await storyService.approveStoryDraft({ familyId: FAM, storyId: drafted.id, scenes: drafted.scenes });
  await storyService.approveStoryCharacters({ familyId: FAM, storyId: drafted.id, characterIds: [ISKO] });
  const sceneId = drafted.scenes[JACKET].id;

  await assert.rejects(
    storyService.generateSceneColoringPage({ familyId: FAM, storyId: drafted.id, sceneId }),
    (err) => err.statusCode === 400 && /choose a design/.test(err.message),
  );
  await assert.rejects(
    storyService.generateSceneColoringPage({
      familyId: FAM,
      storyId: drafted.id,
      sceneId,
      referencePaths: [`${FAM}/characters/${ISKO}/adult_face.png`],
    }),
    (err) => err.statusCode === 400 && /referencePaths/.test(err.message),
  );
  await assert.rejects(
    storyService.generateSceneColoringPage({ familyId: FAM, storyId: drafted.id, sceneId, cast: [{ design: 'male' }] }),
    (err) => err.statusCode === 400 && /cast/.test(err.message),
  );
});
