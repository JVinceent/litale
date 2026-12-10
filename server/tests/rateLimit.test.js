import test from 'node:test';
import assert from 'node:assert/strict';

import { createBackendContainer } from '../src/config/container.js';
import { createApp } from '../src/adapters/inbound/http/createApp.js';
import { createRateLimits, RATE_RULES } from '../src/adapters/inbound/http/rateLimit.js';

const MINUTE = 60_000;

// Runs one request through a limiter and reports what it did.
function hit(limiter, { ip = '1.1.1.1', familyId = null, headers = {} } = {}) {
  const req = { headers, socket: { remoteAddress: ip }, user: familyId ? { familyId } : undefined };
  const result = { passed: false, status: null, body: null, retryAfter: null };
  const res = {
    set: (name, value) => {
      if (name === 'Retry-After') result.retryAfter = value;
      return res;
    },
    status: (code) => {
      result.status = code;
      return res;
    },
    json: (body) => {
      result.body = body;
      return res;
    },
  };
  limiter(req, res, () => {
    result.passed = true;
  });
  return result;
}

const rules = { two: { limit: 2, windowMs: 10 * MINUTE, by: 'ip' }, fam: { limit: 1, windowMs: MINUTE, by: 'family' } };

test('rate limit: allows up to the limit, then says how long to wait', () => {
  let now = 0;
  const limits = createRateLimits({ rules, now: () => now });
  const two = limits('two');
  assert.equal(hit(two).passed, true);
  assert.equal(hit(two).passed, true);

  now = 1 * MINUTE;
  const blocked = hit(two);
  assert.equal(blocked.passed, false);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.retryAfter, '540');
  assert.deepEqual(blocked.body, {
    error: "That's a lot at once. Please try again in 9 minutes.",
    code: 'RATE_LIMITED',
    details: { retryAfterSeconds: 540 },
  });

  now = 10 * MINUTE;
  assert.equal(hit(two).passed, true, 'a new window starts');
});

test('rate limit: each address and each family has its own count', () => {
  const limits = createRateLimits({ rules, now: () => 0 });
  const two = limits('two');
  hit(two);
  hit(two);
  assert.equal(hit(two).passed, false);
  assert.equal(hit(two, { ip: '2.2.2.2' }).passed, true);

  const fam = limits('fam');
  assert.equal(hit(fam, { familyId: 'a' }).passed, true);
  assert.equal(hit(fam, { familyId: 'a', ip: '9.9.9.9' }).passed, false, 'same family from elsewhere');
  assert.equal(hit(fam, { familyId: 'b' }).passed, true);
});

test('rate limit: behind Render the visitor address comes from Cloudflare, not the proxy', () => {
  const limits = createRateLimits({ rules, now: () => 0 });
  const two = limits('two');
  const visitor = (address) => ({ ip: '10.0.0.1', headers: { 'cf-connecting-ip': address } });
  hit(two, visitor('5.5.5.5'));
  hit(two, visitor('5.5.5.5'));
  assert.equal(hit(two, visitor('5.5.5.5')).passed, false);
  assert.equal(hit(two, visitor('6.6.6.6')).passed, true, 'another visitor through the same proxy');
});

test('rate limit: the agreed limits', () => {
  const summary = Object.fromEntries(
    Object.entries(RATE_RULES).map(([name, r]) => [name, `${r.limit}/${r.windowMs / MINUTE}m ${r.by}`]),
  );
  assert.deepEqual(summary, {
    general: '300/5m ip',
    login: '10/15m ip',
    signup: '5/60m ip',
    join: '10/60m ip',
    draft: '10/60m family',
    picture: '30/60m family',
    revise: '60/60m family',
    narrate: '60/60m family',
    upload: '30/60m family',
  });
});

async function withServer(options, fn) {
  const container = createBackendContainer({ env: { STORAGE_MODE: 'memory' } });
  const app = createApp({ ...container, ...options });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  try {
    await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const post = (url) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });

test('app: sign-in is limited without any setup', async () => {
  await withServer({}, async (base) => {
    for (let i = 0; i < RATE_RULES.login.limit; i += 1) assert.notEqual((await post(`${base}/api/auth/login`)).status, 429);
    const blocked = await post(`${base}/api/auth/login`);
    assert.equal(blocked.status, 429);
    assert.equal((await blocked.json()).code, 'RATE_LIMITED');
  });
});

test('app: every costly route has its own limit, whatever the spelling of the path', async () => {
  const one = Object.fromEntries(Object.entries(RATE_RULES).map(([name, r]) => [name, { ...r, limit: name === 'general' ? 1000 : 1 }]));
  await withServer({ rateLimits: createRateLimits({ rules: one }) }, async (base) => {
    const routes = [
      '/api/auth/signup',
      '/api/families/join',
      '/api/stories/x/process',
      '/api/stories/x/scenes/y/coloring-pages',
      '/api/stories/x/scenes/y/revise',
      '/api/narrate',
      '/api/files',
    ];
    for (const route of routes) {
      assert.notEqual((await post(base + route)).status, 429, `first ${route}`);
      assert.equal((await post(`${base}${route.toUpperCase().replace('/X/', '/x/')}/`)).status, 429, `second ${route}`);
    }
    // New recordings and artworks share the upload limit that /api/files just used up.
    assert.equal((await post(`${base}/api/stories`)).status, 429);
    assert.equal((await post(`${base}/api/stories/x/scenes/y/artworks`)).status, 429);
  });
});

test('app: the general limit covers the API but never the health check', async () => {
  const tight = { ...RATE_RULES, general: { ...RATE_RULES.general, limit: 1 } };
  await withServer({ rateLimits: createRateLimits({ rules: tight }) }, async (base) => {
    assert.equal((await fetch(`${base}/api/auth/me`)).status === 429, false);
    const blocked = await fetch(`${base}/api/auth/me`, { headers: { Origin: 'http://localhost:5173' } });
    assert.equal(blocked.status, 429);
    assert.ok(blocked.headers.get('access-control-allow-origin'), 'the browser can read the refusal');
    for (let i = 0; i < 3; i += 1) assert.equal((await fetch(`${base}/health`)).status, 200);
  });
});
