import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';

import { createBackendContainer } from '../src/config/container.js';
import { imageInfo } from '../src/adapters/outbound/doria/cloudflareIllustrationGenerator.js';
import { createOpenAiIllustrationGenerator } from '../src/adapters/outbound/doria/openaiIllustrationGenerator.js';
import { createAssetStylePages } from '../src/adapters/outbound/doria/assetStylePages.js';
import { createGroqSceneDivider } from '../src/adapters/outbound/doria/groqSceneDivider.js';
import { createGroqSpeechToText } from '../src/adapters/outbound/doria/groqSpeechToText.js';
import { buildStoryWordsPrompt } from '../src/adapters/outbound/doria/storyWordsPromptBuilder.js';
import { fakeFetch, fixture, pngHeader } from './helpers/aiAdapterTestUtils.js';

const FAM = '11111111-1111-4111-8111-111111111111';
const M4A = new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20]);
const jeep = fixture('jeep.understanding-responses.json');
const reply = (content) => ({ body: { choices: [{ message: { content: JSON.stringify(content) } }] } });

// A 1536x1024 drawing, the size the model returns.
const drawing = async () =>
  (await sharp({ create: { width: 1536, height: 1024, channels: 3, background: '#ffffff' } })
    .composite([{ input: { create: { width: 300, height: 300, channels: 3, background: '#000000' } }, left: 600, top: 350 }])
    .png().toBuffer()).toString('base64');

test('GPT Image 2.6: one paid request with the style pages, returned as a 1024x768 JPEG page', async () => {
  const fetchImpl = fakeFetch({ body: { data: [{ b64_json: await drawing() }] } });
  const generator = createOpenAiIllustrationGenerator({ apiKey: 'test-key', fetchImpl });
  const refs = [pngHeader(1024, 683), pngHeader(1024, 683)];

  const page = await generator.generate('  Draw a turtle.  ', refs);

  assert.deepEqual({ model: page.model, seed: page.seed, width: page.width, height: page.height },
    { model: 'gpt-image-2.6-sunburst', seed: 0, width: 1024, height: 768 });
  const info = imageInfo(page.bytes);
  assert.deepEqual([info.type, info.width, info.height], ['image/jpeg', 1024, 768]);

  const { url, init } = fetchImpl.calls[0];
  assert.equal(url, 'https://api.openai.com/v1/images/edits');
  assert.equal(init.headers.Authorization, 'Bearer test-key');
  const form = init.body;
  assert.equal(form.get('model'), 'gpt-image-2.6-sunburst');
  assert.equal(form.get('prompt'), 'Draw a turtle.');
  assert.equal(form.getAll('image[]').length, 2);
  assert.deepEqual([form.get('size'), form.get('quality'), form.get('n')], ['1536x1024', 'medium', '1']);
});

test('GPT Image 2.6: a failed request is not retried, and bad input is refused before paying', async () => {
  const fetchImpl = fakeFetch({ status: 400, body: { error: { message: 'Billing hard limit has been reached.' } } });
  const generator = createOpenAiIllustrationGenerator({ apiKey: 'k', fetchImpl });
  await assert.rejects(generator.generate('Draw.', [pngHeader(10, 10)]), /HTTP 400 - Billing hard limit has been reached\./);
  assert.equal(fetchImpl.calls.length, 1);

  await assert.rejects(generator.generate('Draw.', []), /at least one reference image/);
  await assert.rejects(generator.generate('Draw.', Array.from({ length: 17 }, () => pngHeader(10, 10))), /at most 16/);
  await assert.rejects(generator.generate('Draw.', [new Uint8Array([1, 2, 3])]), /PNG or JPEG/);
  await assert.rejects(generator.generate(' ', [pngHeader(10, 10)]), /needs a prompt/);
  assert.equal(fetchImpl.calls.length, 1);
  assert.throws(() => createOpenAiIllustrationGenerator({}), /API key/);
});

test('style pages: three pages for people and three for animals, shipped with the server', async () => {
  const pages = createAssetStylePages();
  for (const set of ['people', 'animals']) {
    const loaded = await pages.load(set);
    assert.equal(loaded.length, 3);
    for (const bytes of loaded) assert.equal(imageInfo(bytes).width, 1024);
  }
  await assert.rejects(pages.load('robots'), /Unknown style set/);
});

test('coloring page with OPENAI_API_KEY: the story words prompt and the style pages go to GPT Image 2.6', async () => {
  const imageFetch = fakeFetch({ body: { data: [{ b64_json: await drawing() }] } });
  const { storyService } = createBackendContainer({
    env: { STORAGE_MODE: 'memory', OPENAI_API_KEY: 'k' },
    overrides: {
      speechToText: createGroqSpeechToText({ apiKey: 'k', fetchImpl: fakeFetch({ body: fixture('jeep.whisper-response.json') }) }),
      sceneDivider: createGroqSceneDivider({ apiKey: 'k', fetchImpl: fakeFetch(reply(jeep.scenes), reply(jeep.understand), reply(jeep.words)) }),
      illustrationGenerator: createOpenAiIllustrationGenerator({ apiKey: 'k', fetchImpl: imageFetch }),
    },
  });
  const recorded = await storyService.createStoryFromRecording({ familyId: FAM, audioBuffer: M4A, mimeType: 'audio/mp4', title: 'Untitled Tale' });
  const drafted = await storyService.transcribeAndDivideStory({ familyId: FAM, storyId: recorded.id });
  await storyService.approveStoryDraft({ familyId: FAM, storyId: drafted.id, scenes: drafted.scenes });
  await storyService.approveStoryCharacters({ familyId: FAM, storyId: drafted.id, characterIds: [] });
  const scene = drafted.scenes[2]; // the jacket

  // No cast: ages and man or woman come from story understanding.
  const page = await storyService.generateSceneColoringPage({ familyId: FAM, storyId: drafted.id, sceneId: scene.id });

  assert.equal(page.status, 'ready_for_review');
  assert.deepEqual([page.width, page.height, page.model], [1024, 768, 'gpt-image-2.6-sunburst']);
  const form = imageFetch.calls[0].init.body;
  assert.equal(form.get('prompt'), buildStoryWordsPrompt(scene, drafted.storyCharacters, {}).prompt);
  const sent = await Promise.all(form.getAll('image[]').map(async (b) => Buffer.from(await b.arrayBuffer())));
  const dir = new URL('../assets/style/people/', import.meta.url);
  const files = (await readdir(dir)).sort();
  assert.deepEqual(sent, await Promise.all(files.map((f) => readFile(new URL(f, dir)))));
  assert.deepEqual(page.characters, [
    { characterId: 'story:char_002', life_stage: 'adult' },
    { characterId: 'story:char_001', life_stage: 'young_adult' },
  ]);
});
