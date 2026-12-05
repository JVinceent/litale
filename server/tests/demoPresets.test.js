import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { createBackendContainer } from '../src/config/container.js';
import { createApp } from '../src/adapters/inbound/http/createApp.js';
import { findPreset, GOLDILOCKS, presetDraft } from '../src/domain/demoPresets.js';
import { mapSceneRow, toSceneRow } from '../src/adapters/outbound/supabase/supabaseStoryRepository.js';
import { createMemoryFileStorage } from '../src/adapters/outbound/memory/memoryFileStorage.js';

const FAM = '11111111-1111-4111-8111-111111111111';
const M4A = new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20]);

const heard = (text) => ({ calls: 0, async transcribe() { this.calls += 1; return { text, words: [] }; } });
const neverCalled = (name) => ({
  async divide() { throw new Error(`${name} should not be called`); },
  async generate() { throw new Error(`${name} should not be called`); },
  async transcribe() { throw new Error(`${name} should not be called`); },
});

async function setup(overrides = {}, audioBuffer = M4A) {
  const container = createBackendContainer({ env: { STORAGE_MODE: 'memory' }, overrides });
  const recorded = await container.storyService.createStoryFromRecording({
    familyId: FAM,
    audioBuffer,
    mimeType: 'audio/mp4',
    title: "Lola's Tale #3",
  });
  const process = (options) => container.storyService.transcribeAndDivideStory({ familyId: FAM, storyId: recorded.id, ...options });
  return { container, recorded, process };
}

test('findPreset: Goldilocks, "tatlong oso" or "three bears" anywhere in what was said', () => {
  assert.equal(findPreset('Noong unang panahon, may batang si Goldilocks...'), GOLDILOCKS);
  assert.equal(findPreset('Ito ang kwento ng tatlong oso sa gubat.'), GOLDILOCKS);
  assert.equal(findPreset('the THREE BEARS came home'), GOLDILOCKS);
  assert.equal(findPreset('Goldie locks ate the porridge'), GOLDILOCKS);
  assert.equal(findPreset('Umakyat si Lolo sa puno ng niyog.'), null);
  assert.equal(findPreset(''), null);
});

test('presetDraft: 4 scenes in English and Tagalog, marked as preset pages, with no questions for Toto', () => {
  const draft = presetDraft('goldilocks');
  assert.equal(draft.title, 'Goldilocks and the Three Bears');
  assert.equal(draft.scenes.length, 4);
  assert.equal(draft.scenes[0].text, 'Goldilocks found a cozy cottage and tasted three bowls of warm porridge.');
  assert.equal(draft.scenes[3].textTl, 'Umuwi ang tatlong mabait na oso, at nagpaalam si Goldilocks nang may ngiti.');
  draft.scenes.forEach((scene, i) => {
    assert.deepEqual(scene.details.preset, { id: 'goldilocks', page: i + 1 });
    assert.equal(scene.details.textTl, scene.textTl);
  });
  assert.deepEqual(draft.notes, { questions: [], asks: [], unclearWords: [], planned: [], fixes: [], warnings: [] });
  assert.equal(presetDraft('nope'), null);
});

test('process: saying "Goldilocks" skips the story model and gives the premade story', async () => {
  const stt = heard('Ito ang kwento ni Goldilocks at ng tatlong oso.');
  const { process } = await setup({ speechToText: stt, sceneDivider: neverCalled('sceneDivider') });

  const story = await process();

  assert.equal(stt.calls, 1);
  assert.equal(story.title, 'Goldilocks and the Three Bears');
  assert.deepEqual(story.transcript, ['Ito ang kwento ni Goldilocks at ng tatlong oso.']);
  assert.deepEqual(story.scenes.map((s) => s.textTl), GOLDILOCKS.scenes.map((s) => s.tl));
  assert.ok(story.scenes.every((s) => /^[0-9a-f-]{36}$/.test(s.id)), 'every scene gets a fresh id');
  assert.deepEqual(story.storyNotes.asks, []);
});

test('process: the demo button skips speech-to-text too, so it works with every AI model down', async () => {
  const { process } = await setup({ speechToText: neverCalled('speechToText'), sceneDivider: neverCalled('sceneDivider') }, null);

  const story = await process({ preset: 'goldilocks' });

  assert.equal(story.scenes.length, 4);
  assert.deepEqual(story.transcript, GOLDILOCKS.scenes.map((s) => s.tl));
  await assert.rejects(process({ preset: 'cinderella' }), { statusCode: 400 });
});

test('generate: a preset scene gets its saved page, without the image model', async () => {
  const fileStorage = createMemoryFileStorage();
  const { container, process } = await setup({
    fileStorage,
    speechToText: neverCalled('speechToText'),
    sceneDivider: neverCalled('sceneDivider'),
    illustrationGenerator: neverCalled('illustrationGenerator'),
  }, null);
  const { storyService } = container;
  const drafted = await process({ preset: 'goldilocks' });
  await storyService.approveStoryDraft({ familyId: FAM, storyId: drafted.id, scenes: drafted.scenes });
  await storyService.approveStoryCharacters({ familyId: FAM, storyId: drafted.id, characterIds: [] });

  const page = await storyService.generateSceneColoringPage({ familyId: FAM, storyId: drafted.id, sceneId: drafted.scenes[2].id });

  assert.equal(page.status, 'ready_for_review');
  assert.equal(page.model, 'demo-preset');
  const expected = await readFile(new URL('../assets/demo/goldilocks/scene-3.png', import.meta.url));
  const saved = await fileStorage.downloadBytes({ bucket: 'illustrations', path: page.page_path });
  assert.deepEqual(Buffer.from(saved), expected);
});

test('Supabase scenes: Tagalog is kept in details and comes back as textTl (no new column)', () => {
  const row = toSceneRow({ id: 's1', position: 1, text: 'Hello.', textTl: 'Kumusta.', details: { preset: { id: 'goldilocks', page: 1 } } }, 0, 'story-1');
  assert.deepEqual(row.details, { preset: { id: 'goldilocks', page: 1 }, textTl: 'Kumusta.' });
  assert.equal('textTl' in row, false);
  const scene = mapSceneRow({ ...row, time_of_day: null });
  assert.equal(scene.textTl, 'Kumusta.');
  assert.equal(mapSceneRow({ id: 's2', position: 2, text: 'Hi.', details: {} }).textTl, undefined);
});

test('POST /process with { preset } starts the premade story; an unknown preset is a 400', async () => {
  const { container, recorded } = await setup({ speechToText: neverCalled('speechToText') }, null);
  const verifier = { verifyRequest: async () => ({ id: 'u', familyId: FAM }), verifyUserOnly: async () => ({ id: 'u' }) };
  const app = createApp({ ...container, authVerifier: verifier });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const post = (body) =>
    fetch(`http://127.0.0.1:${server.address().port}/api/stories/${recorded.id}/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  try {
    const bad = await post({ preset: 'cinderella' });
    assert.equal(bad.status, 400);
    const ok = await post({ preset: 'goldilocks' });
    assert.equal(ok.status, 200);
    assert.equal((await ok.json()).title, 'Goldilocks and the Three Bears');
  } finally {
    server.close();
  }
});
