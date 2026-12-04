import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLORING_PAGE_STATUS,
  LIFE_STAGES,
  validateAndPrepareScenes,
} from '../src/domain/entities.js';
import {
  BUCKETS,
  artworkPath,
  assertFamilyOwnsPath,
  characterRefPath,
  recordingPath,
  scenePagePath,
  sceneRawPath,
} from '../src/domain/storagePaths.js';
import { createBackendContainer } from '../src/config/container.js';
import { createApp } from '../src/adapters/inbound/http/createApp.js';

const FAM_A = '11111111-1111-4111-8111-111111111111';
const FAM_B = '22222222-2222-4222-8222-222222222222';
const USER_NEW = '88888888-8888-4888-8888-888888888888';
const USER_MEMBER = '99999999-9999-4999-8999-999999999999';
const STORY_1 = '33333333-3333-4333-8333-333333333333';
const SCENE_1 = '44444444-4444-4444-8444-444444444444';
const CHAR_1 = '55555555-5555-4555-8555-555555555555';
const GEN_1 = '66666666-6666-4666-8666-666666666666';
const ART_1 = '77777777-7777-4777-8777-777777777777';

test('storagePaths: matches agreed private bucket layout & guards cross-family access', () => {
  assert.equal(LIFE_STAGES.includes('middle_aged'), true);
  assert.equal(recordingPath({ familyId: FAM_A, storyId: STORY_1, ext: 'webm' }), `${FAM_A}/${STORY_1}.webm`);
  assert.equal(artworkPath({ familyId: FAM_A, sceneId: SCENE_1, artworkId: ART_1 }), `${FAM_A}/${SCENE_1}/${ART_1}.png`);
  assert.equal(
    characterRefPath({ familyId: FAM_A, characterId: CHAR_1, lifeStage: 'middle_aged', view: 'full_body' }),
    `${FAM_A}/characters/${CHAR_1}/middle_aged_full_body.png`,
  );
  assert.equal(
    sceneRawPath({ familyId: FAM_A, sceneId: SCENE_1, generationId: GEN_1 }),
    `${FAM_A}/scenes/${SCENE_1}/${GEN_1}.raw.jpg`,
  );
  assert.equal(
    scenePagePath({ familyId: FAM_A, sceneId: SCENE_1, generationId: GEN_1 }),
    `${FAM_A}/scenes/${SCENE_1}/${GEN_1}.png`,
  );

  assert.throws(() => characterRefPath({ familyId: FAM_A, characterId: CHAR_1, lifeStage: 'middle-aged', view: 'face' }));
  assert.throws(() => assertFamilyOwnsPath(FAM_B, `${FAM_A}/${STORY_1}.webm`), /Forbidden/);
  assert.throws(() => assertFamilyOwnsPath(FAM_A, `${FAM_A}/../${FAM_B}/secret.png`), /Forbidden/);
});

test('entities: validateAndPrepareScenes allows 1 to 4 scenes and strips sentence_start/end', () => {
  const prepared = validateAndPrepareScenes({
    title: 'Mango Tree',
    scenes: [1, 2, 3, 4].map((pos) => ({
      position: pos,
      sentence_start: pos,
      sentence_end: pos + 1,
      text: `Sentence ${pos}.`,
      visual: `Visual ${pos}`,
      audio_start: pos * 2,
      audio_end: pos * 2 + 1.5,
    })),
  });

  assert.equal(prepared.scenes.length, 4);
  assert.equal('sentence_start' in prepared.scenes[0], false);
  assert.equal('sentence_end' in prepared.scenes[0], false);
  assert.equal(prepared.scenes[0].audio_start, 2);
  assert.ok(prepared.scenes[0].id);

  // A short story keeps its one scene, with the new story-understanding fields.
  const one = validateAndPrepareScenes({
    title: 'Short',
    characters: [{ id: 'char_001', role: 'turtle', kind: 'animal', look: 'short neck', extra: 'dropped' }],
    scenes: [{ position: 1, text: 'Pip swam.', details: { when: 'today', mainAction: 'char_001 swims' } }],
  });
  assert.equal(one.scenes.length, 1);
  assert.deepEqual(one.scenes[0].details, { when: 'today', mainAction: 'char_001 swims' });
  assert.deepEqual(one.characters[0], { id: 'char_001', role: 'turtle', name: null, clothing: null, kind: 'animal', look: 'short neck' });

  const scene = (position) => ({ position, text: `Sentence ${position}.` });
  assert.throws(() => validateAndPrepareScenes({ title: 'Bad', scenes: [] }), /1 to 4 scenes, received 0/);
  assert.throws(() => validateAndPrepareScenes({ title: 'Bad', scenes: [1, 2, 3, 4, 5].map(scene) }), /1 to 4 scenes, received 5/);
});

test('storyService: pure-bytes Doria pipeline, approval guard, non-overwrite regen, and failure record', async () => {
  const { storyService } = createBackendContainer({ env: { STORAGE_MODE: 'memory' } });

  const audioBytes = new TextEncoder().encode('fake-webm-audio');
  const recorded = await storyService.createStoryFromRecording({
    familyId: FAM_A,
    audioBuffer: audioBytes,
    mimeType: 'audio/webm',
    durationSeconds: 30,
    narratorName: 'Lola',
    title: 'Lola Tale',
  });
  assert.equal(recorded.audio_path, `${FAM_A}/${recorded.id}.webm`);
  assert.match(recorded.audioUrl, /mock-signed\/recordings\//);

  const drafted = await storyService.transcribeAndDivideStory({ familyId: FAM_A, storyId: recorded.id });
  assert.equal(drafted.scenes.length, 4);
  const firstSceneId = drafted.scenes[0].id;

  await assert.rejects(
    () => storyService.generateSceneColoringPage({ familyId: FAM_A, storyId: drafted.id, sceneId: firstSceneId }),
    /story approval and character approval/i,
  );

  const storyApproved = await storyService.approveStoryDraft({
    familyId: FAM_A,
    storyId: drafted.id,
    scenes: drafted.scenes,
  });
  await assert.rejects(
    () => storyService.generateSceneColoringPage({ familyId: FAM_A, storyId: storyApproved.id, sceneId: firstSceneId }),
    /story approval and character approval/i,
  );

  await storyService.approveStoryCharacters({
    familyId: FAM_A,
    storyId: storyApproved.id,
    characterIds: [CHAR_1],
  });

  const page1 = await storyService.generateSceneColoringPage({
    familyId: FAM_A,
    storyId: drafted.id,
    sceneId: firstSceneId,
    characters: [{ characterId: CHAR_1, life_stage: 'elderly' }],
  });
  const page2 = await storyService.generateSceneColoringPage({
    familyId: FAM_A,
    storyId: drafted.id,
    sceneId: firstSceneId,
    characters: [{ characterId: CHAR_1, life_stage: 'elderly' }],
  });

  assert.equal(page1.status, COLORING_PAGE_STATUS.READY_FOR_REVIEW);
  assert.notEqual(page1.generationId, page2.generationId);

  const accepted = await storyService.reviewColoringPage({
    familyId: FAM_A,
    storyId: drafted.id,
    sceneId: firstSceneId,
    generationId: page1.generationId,
    status: 'accepted',
  });
  assert.equal(accepted.status, COLORING_PAGE_STATUS.ACCEPTED);

  // Failed generation stores status=failed with null paths + error_message
  const failingContainer = createBackendContainer({
    env: { STORAGE_MODE: 'memory' },
    overrides: {
      illustrationGenerator: {
        async generate() {
          throw new Error('Workers AI timeout');
        },
      },
    },
  });
  const s = await failingContainer.storyService.createStoryFromRecording({
    familyId: FAM_A,
    durationSeconds: 10,
    title: 'Fail Test',
  });
  const d = await failingContainer.storyService.transcribeAndDivideStory({ familyId: FAM_A, storyId: s.id });
  await failingContainer.storyService.approveStoryDraft({ familyId: FAM_A, storyId: d.id, scenes: d.scenes });
  await failingContainer.storyService.approveStoryCharacters({ familyId: FAM_A, storyId: d.id, characterIds: [] });

  const failedPage = await failingContainer.storyService.generateSceneColoringPage({
    familyId: FAM_A,
    storyId: d.id,
    sceneId: d.scenes[0].id,
  });
  assert.equal(failedPage.status, COLORING_PAGE_STATUS.FAILED);
  assert.equal(failedPage.raw_path, null);
  assert.equal(failedPage.page_path, null);
  assert.match(failedPage.error_message, /Workers AI timeout/);
});

test('HTTP adapter: full backend API (families, stories, workflow, coloring pages, artworks, isolation)', async () => {
  const { storyService, familyService, authVerifier } = createBackendContainer({ env: { STORAGE_MODE: 'memory' } });
  const app = createApp({ storyService, familyService, authVerifier });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;

    // 1. Health + Family onboarding (POST /api/families → GET /api/families/me → add member)
    const health = await fetch(`${base}/health`).then((r) => r.json());
    assert.equal(health.status, 'ok');

    const createFamRes = await fetch(`${base}/api/families`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-dev-user-id': USER_NEW },
      body: JSON.stringify({ name: 'Perez Family', displayName: 'Lola Rosa', role: 'storyteller' }),
    });
    assert.equal(createFamRes.status, 201);
    const { family } = await createFamRes.json();
    assert.equal(family.name, 'Perez Family');

    const myFam = await fetch(`${base}/api/families/me`, {
      headers: { 'x-dev-user-id': USER_NEW },
    }).then((r) => r.json());
    assert.equal(myFam.family.id, family.id);
    assert.equal(myFam.members.length, 1);

    const addMemRes = await fetch(`${base}/api/families/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-dev-user-id': USER_NEW },
      body: JSON.stringify({ userId: USER_MEMBER, displayName: 'Ambo', role: 'child' }),
    });
    assert.equal(addMemRes.status, 201);

    // 2. Story creation + GET /api/stories/:id + POST /process
    const form = new FormData();
    form.append('audio', new Blob(['hello-audio'], { type: 'audio/webm' }), 'rec.webm');
    form.append('durationSeconds', '25');
    form.append('title', "Lola Rosa's Tale #1");
    form.append('narratorName', 'Lola Rosa');

    const createStoryRes = await fetch(`${base}/api/stories`, {
      method: 'POST',
      headers: { 'x-dev-user-id': USER_NEW },
      body: form,
    });
    assert.equal(createStoryRes.status, 201);
    const created = await createStoryRes.json();
    assert.equal(created.familyId, family.id);

    const fetched = await fetch(`${base}/api/stories/${created.id}`, {
      headers: { 'x-dev-user-id': USER_NEW },
    }).then((r) => r.json());
    assert.equal(fetched.id, created.id);

    const processed = await fetch(`${base}/api/stories/${created.id}/process`, {
      method: 'POST',
      headers: { 'x-dev-user-id': USER_NEW },
    }).then((r) => r.json());
    assert.equal(processed.scenes.length, 4);
    const sceneId = processed.scenes[0].id;

    // 3. Coloring page blocked (409) until story + characters approved
    const blockedRes = await fetch(`${base}/api/stories/${created.id}/scenes/${sceneId}/coloring-pages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-dev-user-id': USER_NEW },
      body: JSON.stringify({ characters: [] }),
    });
    assert.equal(blockedRes.status, 409);

    const appStoryRes = await fetch(`${base}/api/stories/${created.id}/approve-story`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-dev-user-id': USER_NEW },
      body: JSON.stringify({ scenes: processed.scenes }),
    });
    assert.equal(appStoryRes.status, 200);

    const appCharRes = await fetch(`${base}/api/stories/${created.id}/approve-characters`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-dev-user-id': USER_NEW },
      body: JSON.stringify({ characterIds: [CHAR_1] }),
    });
    assert.equal(appCharRes.status, 200);

    // 4. Generate + review coloring page
    const genRes = await fetch(`${base}/api/stories/${created.id}/scenes/${sceneId}/coloring-pages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-dev-user-id': USER_NEW },
      body: JSON.stringify({ characters: [{ characterId: CHAR_1, life_stage: 'elderly' }] }),
    });
    assert.equal(genRes.status, 201);
    const page = await genRes.json();
    assert.equal(page.status, 'ready_for_review');
    assert.match(page.pageUrl, /mock-signed\/illustrations\//);

    const patchRes = await fetch(
      `${base}/api/stories/${created.id}/scenes/${sceneId}/coloring-pages/${page.generationId}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-dev-user-id': USER_NEW },
        body: JSON.stringify({ status: 'accepted' }),
      },
    );
    assert.equal(patchRes.status, 200);
    assert.equal((await patchRes.json()).status, 'accepted');

    const badPatchRes = await fetch(
      `${base}/api/stories/${created.id}/scenes/${sceneId}/coloring-pages/${page.generationId}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-dev-user-id': USER_NEW },
        body: JSON.stringify({ status: 'bogus' }),
      },
    );
    assert.equal(badPatchRes.status, 400);

    // 5. Artwork upload + list + signed URL
    const artForm = new FormData();
    artForm.append('file', new Blob(['fake-png'], { type: 'image/png' }), 'drawing.png');
    const artRes = await fetch(`${base}/api/stories/${created.id}/scenes/${sceneId}/artworks`, {
      method: 'POST',
      headers: { 'x-dev-user-id': USER_NEW },
      body: artForm,
    });
    assert.equal(artRes.status, 201);
    const artwork = await artRes.json();
    assert.match(artwork.artwork_path, new RegExp(`^${family.id}/${sceneId}/.+\\.png$`));
    assert.match(artwork.artworkUrl, /mock-signed\/artworks\//);

    const artList = await fetch(`${base}/api/stories/${created.id}/scenes/${sceneId}/artworks`, {
      headers: { 'x-dev-user-id': USER_NEW },
    }).then((r) => r.json());
    assert.equal(artList.length, 1);

    // 6. Cross-family isolation
    const foreignStory = await fetch(`${base}/api/stories/${created.id}`, {
      headers: { 'x-dev-family-id': FAM_B },
    });
    assert.equal(foreignStory.status, 404);

    const key = encodeURIComponent(`${BUCKETS.RECORDINGS}/${created.audio_path}`);
    const foreignSigned = await fetch(`${base}/api/files/${key}`, { headers: { 'x-dev-family-id': FAM_B } });
    assert.equal(foreignSigned.status, 403);

    // 7. Malformed JSON returns 400 instead of 500
    const badJsonRes = await fetch(`${base}/api/families`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-dev-user-id': USER_NEW },
      body: '{"broken":',
    });
    assert.equal(badJsonRes.status, 400);
    assert.match((await badJsonRes.json()).error, /Invalid JSON/i);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
