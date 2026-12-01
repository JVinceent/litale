import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createCloudflareIllustrationGenerator,
  imageInfo,
} from '../src/adapters/outbound/doria/cloudflareIllustrationGenerator.js';
import { fakeFetch, pngHeader } from './helpers/aiAdapterTestUtils.js';

test('IllustrationGenerator: multipart request with references, returns { bytes, model, seed }', async () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  const fetchImpl = fakeFetch({ body: { result: { image: jpeg.toString('base64') } } });
  const generator = createCloudflareIllustrationGenerator({ accountId: 'acct', token: 'test-token', seed: 7, fetchImpl });

  const result = await generator.generate('A page.', [pngHeader(374, 449), pngHeader(355, 427)]);

  assert.deepEqual([...result.bytes], [...jpeg]);
  assert.equal(result.model, '@cf/black-forest-labs/flux-2-klein-4b');
  assert.equal(result.seed, 7);
  assert.equal(result.width, 1024);
  assert.equal(result.height, 768);

  const { url, init } = fetchImpl.calls[0];
  assert.equal(url, 'https://api.cloudflare.com/client/v4/accounts/acct/ai/run/@cf/black-forest-labs/flux-2-klein-4b');
  assert.equal(init.headers.Authorization, 'Bearer test-token');
  assert.equal(init.body.get('prompt'), 'A page.');
  assert.equal(init.body.get('width'), '1024');
  assert.equal(init.body.get('height'), '768');
  assert.equal(init.body.get('seed'), '7');
  assert.equal(init.body.get('input_image_0').type, 'image/png');
  assert.equal(init.body.get('input_image_1').name, 'reference-1.png');
  assert.equal(init.body.get('input_image_2'), null);
});

test('IllustrationGenerator: new seed per call, reference limits, error messages', async () => {
  const ok = { body: { result: { image: 'AA==' } } };
  const generator = createCloudflareIllustrationGenerator({ accountId: 'a', token: 't', fetchImpl: fakeFetch(ok) });
  const seeds = new Set();
  for (let i = 0; i < 5; i++) seeds.add((await generator.generate('p')).seed);
  assert.ok(seeds.size > 1, 'regenerating should not repeat the same seed');

  const five = Array.from({ length: 5 }, () => pngHeader(10, 10));
  await assert.rejects(generator.generate('p', five), /at most 4/);
  await assert.rejects(generator.generate('p', [pngHeader(586, 400)]), /smaller than 512x512/);
  await assert.rejects(generator.generate('p', [new Uint8Array([1, 2, 3])]), /PNG or JPEG/);
  await assert.rejects(generator.generate(''), /needs a prompt/);
  assert.deepEqual(imageInfo(pngHeader(374, 449)), { type: 'image/png', ext: 'png', width: 374, height: 449 });

  const failing = createCloudflareIllustrationGenerator({
    accountId: 'a',
    token: 't',
    fetchImpl: fakeFetch({ status: 408, body: { errors: [{ message: 'AiError: Request timeout' }] } }),
  });
  await assert.rejects(failing.generate('p'), /HTTP 408 - AiError: Request timeout/);
  assert.throws(() => createCloudflareIllustrationGenerator({}), /account ID and API token/);
});
