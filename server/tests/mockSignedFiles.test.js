import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackendContainer } from '../src/config/container.js';
import { createApp } from '../src/adapters/inbound/http/createApp.js';
import { createMemoryFileStorage } from '../src/adapters/outbound/memory/memoryFileStorage.js';

const listen = (app) =>
  new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
  });

const startApp = async (fileStorage) => {
  const container = createBackendContainer({ env: { STORAGE_MODE: 'memory' }, overrides: { fileStorage } });
  const app = createApp({ ...container, corsOrigin: '*' });
  const server = await listen(app);
  return { server, base: `http://127.0.0.1:${server.address().port}` };
};

const pathOf = (signedUrl) => {
  const url = new URL(signedUrl);
  return `${url.pathname}${url.search}`;
};

test('memory mode serves signed file URLs so pages load in the browser', async () => {
  const fileStorage = createMemoryFileStorage({ baseUrl: 'http://example.test' });
  const bytes = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
  await fileStorage.uploadBytes({ bucket: 'illustrations', path: 'fam/scenes/s1/g1.png', bytes, contentType: 'image/png' });

  const { server, base } = await startApp(fileStorage);
  try {
    const signed = await fileStorage.createSignedUrl({ bucket: 'illustrations', path: 'fam/scenes/s1/g1.png' });
    const ok = await fetch(`${base}${pathOf(signed)}`);
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get('content-type'), 'image/png');
    assert.deepEqual(new Uint8Array(await ok.arrayBuffer()), bytes);

    const expired = await fileStorage.createSignedUrl({
      bucket: 'illustrations',
      path: 'fam/scenes/s1/g1.png',
      expiresInSeconds: -10,
    });
    assert.equal((await fetch(`${base}${pathOf(expired)}`)).status, 403);

    const missing = await fileStorage.createSignedUrl({ bucket: 'illustrations', path: 'fam/none.png' });
    assert.equal((await fetch(`${base}${pathOf(missing)}`)).status, 404);

    assert.equal((await fetch(`${base}/mock-signed/illustrations/fam/scenes/s1/g1.png`)).status, 403);
  } finally {
    server.close();
  }
});

test('signed file route is absent when storage cannot serve signed files (Supabase mode)', async () => {
  const fileStorage = createMemoryFileStorage({ baseUrl: 'http://example.test' });
  delete fileStorage.readSignedFile;
  const { server, base } = await startApp(fileStorage);
  try {
    const res = await fetch(`${base}/mock-signed/illustrations/fam/a.png?exp=9999999999`);
    assert.equal(res.status, 404);
  } finally {
    server.close();
  }
});
