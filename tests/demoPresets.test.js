import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { GOLDILOCKS, findPreset, getPreset, presetPageUrl } from '../src/constants/demoPresets.js';
import { GOLDILOCKS as SERVER_GOLDILOCKS } from '../server/src/domain/demoPresets.js';
import { createFakeSceneDivider, createFakeSpeechToText } from '../src/adapters/outbound/fake/fakeAiAdapters.js';
import { createMockColoringPages } from '../src/adapters/outbound/mock/mockColoringPages.js';
import { createHttpStoryPipelineAdapters } from '../src/adapters/outbound/http/httpStoryPipelineAdapter.js';

test('the mock-mode Goldilocks is the same story the server tells', () => {
  assert.equal(GOLDILOCKS.id, SERVER_GOLDILOCKS.id);
  assert.equal(GOLDILOCKS.title, SERVER_GOLDILOCKS.title);
  assert.equal(String(GOLDILOCKS.keywords), String(SERVER_GOLDILOCKS.keywords));
  assert.deepEqual(GOLDILOCKS.scenes, SERVER_GOLDILOCKS.scenes);
  assert.equal(getPreset('goldilocks'), GOLDILOCKS);
  assert.equal(getPreset('cinderella'), null);
  assert.equal(findPreset('kwento ng tatlong oso'), GOLDILOCKS);
});

test('mock mode: "Try a demo story" gives the 4 Goldilocks scenes with no questions for Toto', async () => {
  const stt = createFakeSpeechToText({ delayMs: 0 });
  const divider = createFakeSceneDivider({ delayMs: 0 });

  const heard = await stt.transcribe({ preset: 'goldilocks' });
  assert.equal(heard.text, GOLDILOCKS.scenes.map((s) => s.tl).join('\n\n'));

  const draft = await divider.divideIntoScenes({ transcript: heard, preset: 'goldilocks' });
  assert.equal(draft.title, 'Goldilocks and the Three Bears');
  assert.deepEqual(draft.scenes.map((s) => s.text), GOLDILOCKS.scenes.map((s) => s.en));
  assert.deepEqual(draft.scenes.map((s) => s.textTl), GOLDILOCKS.scenes.map((s) => s.tl));
  draft.scenes.forEach((s, i) => assert.deepEqual(s.details.preset, { id: 'goldilocks', page: i + 1 }));
  assert.deepEqual(draft.storyNotes.asks, []);
  assert.deepEqual(draft.storyNotes.questions, []);

  // Saying "Goldilocks" in a recording gives the same story.
  const spoken = await divider.divideIntoScenes({ transcript: { text: 'Ito ang kwento ni Goldilocks.' } });
  assert.equal(spoken.title, GOLDILOCKS.title);
  // Any other story is unchanged.
  const other = await divider.divideIntoScenes({ transcript: { text: 'Umakyat si Lola sa puno.' } });
  assert.notEqual(other.title, GOLDILOCKS.title);
});

test('mock mode: a demo scene gets its saved page; other scenes keep the placeholder', async () => {
  const pages = createMockColoringPages({ delayMs: 0 });
  const demo = await pages.generate({ storyId: 's1', sceneId: 'goldilocks-2', preset: { id: 'goldilocks', page: 2 } });
  assert.equal(demo.pageUrl, '/demo/goldilocks/scene-2.png');
  assert.equal(demo.model, 'demo-preset');
  const plain = await pages.generate({ storyId: 's1', sceneId: 'other' });
  assert.match(plain.pageUrl, /^data:image\/svg\+xml/);
  for (let page = 1; page <= 4; page += 1) {
    const url = presetPageUrl({ id: 'goldilocks', page });
    assert.ok(existsSync(fileURLToPath(new URL(`../public${url}`, import.meta.url))), `${url} exists in public/`);
  }
});

test('http: the demo button sends { preset } to /process; a recording sends nothing', async () => {
  const bodies = [];
  const httpClient = {
    async postJson(path, body) {
      bodies.push({ path, body });
      return { title: GOLDILOCKS.title, transcript: ['a'], scenes: [] };
    },
  };
  const { speechToText } = createHttpStoryPipelineAdapters(httpClient);
  await speechToText.transcribe({ storyId: 'abc', preset: 'goldilocks' });
  await speechToText.transcribe({ storyId: 'def' });
  assert.deepEqual(bodies, [
    { path: '/api/stories/abc/process', body: { preset: 'goldilocks' } },
    { path: '/api/stories/def/process', body: {} },
  ]);
});
