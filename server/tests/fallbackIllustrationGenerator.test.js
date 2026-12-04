import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';

import { createFallbackIllustrationGenerator } from '../src/adapters/outbound/doria/fallbackIllustrationGenerator.js';
import { createCloudflareIllustrationGenerator, imageInfo } from '../src/adapters/outbound/doria/cloudflareIllustrationGenerator.js';
import { createOpenAiIllustrationGenerator } from '../src/adapters/outbound/doria/openaiIllustrationGenerator.js';
import { createBackendContainer } from '../src/config/container.js';
import { fakeFetch } from './helpers/aiAdapterTestUtils.js';

// A real 1024x683 PNG, the size of a style page.
const stylePage = async () =>
  new Uint8Array(await sharp({ create: { width: 1024, height: 683, channels: 3, background: '#ffffff' } }).png().toBuffer());
const quiet = () => {};

test('fallback: the main model draws the page when it works', async () => {
  const backupCalls = [];
  const generator = createFallbackIllustrationGenerator({
    primary: { generate: async () => ({ bytes: new Uint8Array([1]), model: 'gpt-image-2.6-sunburst', seed: 0, width: 1024, height: 768 }) },
    fallback: { generate: async (...args) => { backupCalls.push(args); return {}; } },
    onFallback: quiet,
  });
  const page = await generator.generate('Draw.', [await stylePage()]);
  assert.equal(page.model, 'gpt-image-2.6-sunburst');
  assert.equal(backupCalls.length, 0);
});

test('fallback: when the main model fails, FLUX draws with the same prompt and smaller style pages', async () => {
  const reasons = [];
  const fluxFetch = fakeFetch({ body: { result: { image: Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64') } } });
  const generator = createFallbackIllustrationGenerator({
    primary: createOpenAiIllustrationGenerator({
      apiKey: 'k',
      fetchImpl: fakeFetch({ status: 400, body: { error: { message: 'Billing hard limit has been reached.' } } }),
    }),
    fallback: createCloudflareIllustrationGenerator({ accountId: 'a', token: 't', fetchImpl: fluxFetch, seed: 7 }),
    onFallback: (err) => reasons.push(err.message),
  });
  const pages = await Promise.all(Array.from({ length: 5 }, stylePage));

  const page = await generator.generate('Draw this moment.', pages);

  assert.equal(page.model, '@cf/black-forest-labs/flux-2-klein-4b (backup)');
  assert.match(page.fallbackReason, /Billing hard limit/);
  assert.equal(reasons.length, 1);
  const form = fluxFetch.calls[0].init.body;
  assert.equal(form.get('prompt'), 'Draw this moment.');
  // At most 4 references, each smaller than 512x512, keeping the page shape.
  assert.equal(form.get('input_image_4'), null);
  for (let i = 0; i < 4; i += 1) {
    const info = imageInfo(new Uint8Array(await form.get(`input_image_${i}`).arrayBuffer()));
    assert.deepEqual([info.width, info.height], [511, 341]);
  }
});

test('fallback: when both models fail, the error names both', async () => {
  const generator = createFallbackIllustrationGenerator({
    primary: { generate: async () => { throw new Error('OpenAI is down.'); } },
    fallback: { generate: async () => { throw new Error('Cloudflare timed out.'); } },
    onFallback: quiet,
  });
  await assert.rejects(generator.generate('Draw.', []), /Main: OpenAI is down\. Backup: Cloudflare timed out\./);
  assert.throws(() => createFallbackIllustrationGenerator({ primary: {} }), /primary and a fallback/);
});

test('container: FLUX is the backup only when both OpenAI and Cloudflare keys are set', () => {
  const both = { STORAGE_MODE: 'memory', OPENAI_API_KEY: 'k', CLOUDFLARE_ACCOUNT_ID: 'a', CLOUDFLARE_API_TOKEN: 't' };
  const pictures = (env) => createBackendContainer({ env }).config.pictures;
  assert.equal(pictures(both), 'gpt-image, flux backup');
  assert.equal(pictures({ ...both, CLOUDFLARE_API_TOKEN: '' }), 'gpt-image');
  assert.equal(pictures({ ...both, OPENAI_API_KEY: '' }), 'flux');
  assert.equal(pictures({ STORAGE_MODE: 'memory' }), 'fake');
});
