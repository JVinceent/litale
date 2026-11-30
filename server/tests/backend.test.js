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

test('entities: validateAndPrepareScenes enforces 4 scenes and strips sentence_start/end', () => {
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

  assert.throws(() => validateAndPrepareScenes({ title: 'Bad', scenes: [] }), /exactly 4 scenes/);
});

test('storyService: pure-bytes Doria pipeline, approval guard, non-overwrite regen, and failure record', async () => {
  const { storyService } = createBackendContainer({ env: { STORAGE_MODE: 'memory' } });

  // 1. Upload recording (stores private path, returns short-lived signed URL)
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

  // 2. Transcribe + divide (core downloads bytes → calls Doria pure adapters)
  const drafted = await storyService.transcribeAndDivideStory({ familyId: FAM_A, storyId: recorded.id });
  assert.equal(drafted.scenes.length, 4);
  const firstSceneId = drafted.scenes[0].id;

  // 3. Coloring page blocked until story AND characters approved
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

  // 4. Generate twice → two distinct generationIds (never overwrites!)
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
  assert.equal(page1.raw_path, `${FAM_A}/scenes/${firstSceneId}/${page1.generationId}.raw.jpg`);
  assert.equal(page1.page_path, `${FAM_A}/scenes/${firstSceneId}/${page1.generationId}.png`);
  assert.match(page1.pageUrl, /mock-signed\/illustrations\//);
  assert.notEqual(page1.generationId, page2.generationId);

  const history = await storyService.listSceneColoringPages({
    familyId: FAM_A,
    storyId: drafted.id,
    sceneId: firstSceneId,
  });
  assert.equal(history.length, 2);

  // 5. Failed generation stores status=failed with null paths + error_message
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

test('HTTP adapter: Express routes match frontend contract & isolate families', async () => {
  const { storyService, authVerifier } = createBackendContainer({ env: { STORAGE_MODE: 'memory' } });
  const app = createApp({ storyService, authVerifier });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;

    const health = await fetch(`${base}/health`).then((r) => r.json());
    assert.equal(health.status, 'ok');

    const me = await fetch(`${base}/api/auth/me`, { headers: { 'x-dev-family-id': FAM_A } }).then((r) => r.json());
    assert.equal(me.familyId, FAM_A);

    // Multipart POST /api/stories
    const form = new FormData();
    form.append('audio', new Blob(['hello-audio'], { type: 'audio/webm' }), 'rec.webm');
    form.append('durationSeconds', '25');
    form.append('title', "Lola's Tale #1");
    form.append('narratorName', 'Lola');

    const createRes = await fetch(`${base}/api/stories`, {
      method: 'POST',
      headers: { 'x-dev-family-id': FAM_A },
      body: form,
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.familyId, FAM_A);
    assert.match(created.audioUrl, /mock-signed\/recordings\//);

    // Family A sees the story; Family B does not
    const listA = await fetch(`${base}/api/stories`, { headers: { 'x-dev-family-id': FAM_A } }).then((r) => r.json());
    const listB = await fetch(`${base}/api/stories`, { headers: { 'x-dev-family-id': FAM_B } }).then((r) => r.json());
    assert.equal(listA.length, 1);
    assert.equal(listB.length, 0);

    // Signed URL endpoint enforces family ownership
    const key = encodeURIComponent(`${BUCKETS.RECORDINGS}/${created.audio_path}`);
    const ownSigned = await fetch(`${base}/api/files/${key}`, { headers: { 'x-dev-family-id': FAM_A } });
    assert.equal(ownSigned.status, 200);
    const foreignSigned = await fetch(`${base}/api/files/${key}`, { headers: { 'x-dev-family-id': FAM_B } });
    assert.equal(foreignSigned.status, 403);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
