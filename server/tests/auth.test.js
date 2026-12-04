import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackendContainer } from '../src/config/container.js';
import { createApp } from '../src/adapters/inbound/http/createApp.js';
import { createSupabaseAuthProvider } from '../src/adapters/outbound/supabase/supabaseAuthProvider.js';

async function withServer(fn) {
  const container = createBackendContainer({ env: { STORAGE_MODE: 'memory' } });
  const app = createApp(container);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(base, container);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('Auth HTTP lifecycle: signup -> 403 NO_FAMILY -> create family -> /api/auth/me -> refresh -> logout', async () => {
  await withServer(async (base) => {
    // 1. Rejects invalid email or short password
    const badSignup = await fetch(`${base}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', password: '123' }),
    });
    assert.equal(badSignup.status, 400);

    // 2. Sign up new user -> needsOnboarding: true
    const signupRes = await fetch(`${base}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'maria@example.com', password: 'secret123', name: 'Lola Maria' }),
    });
    assert.equal(signupRes.status, 201);
    const signedUp = await signupRes.json();
    assert.ok(signedUp.accessToken);
    assert.ok(signedUp.refreshToken);
    assert.equal(signedUp.user.email, 'maria@example.com');
    assert.equal(signedUp.needsOnboarding, true);
    assert.equal(signedUp.familyId, null);

    // Duplicate signup returns 409
    const dupRes = await fetch(`${base}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'MARIA@example.com', password: 'secret123' }),
    });
    assert.equal(dupRes.status, 409);

    // 3. Before onboarding, family-scoped /api/auth/me returns 403 NO_FAMILY
    const preOnboardMe = await fetch(`${base}/api/auth/me`, {
      headers: { Authorization: `Bearer ${signedUp.accessToken}` },
    });
    assert.equal(preOnboardMe.status, 403);
    assert.equal((await preOnboardMe.json()).code, 'NO_FAMILY');

    // 4. Create family using JWT -> now /api/auth/me returns 200 with familyId
    const famRes = await fetch(`${base}/api/families`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${signedUp.accessToken}`,
      },
      body: JSON.stringify({ name: 'Maria Family', displayName: 'Lola Maria', role: 'storyteller' }),
    });
    assert.equal(famRes.status, 201);
    const { family } = await famRes.json();

    const postOnboardMe = await fetch(`${base}/api/auth/me`, {
      headers: { Authorization: `Bearer ${signedUp.accessToken}` },
    });
    assert.equal(postOnboardMe.status, 200);
    const me = await postOnboardMe.json();
    assert.equal(me.familyId, family.id);
    assert.equal(me.name, 'Lola Maria');

    // 5. Login with wrong password returns 401; right password returns needsOnboarding: false
    const badLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'maria@example.com', password: 'wrong' }),
    });
    assert.equal(badLogin.status, 401);

    const loginRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'maria@example.com', password: 'secret123' }),
    });
    assert.equal(loginRes.status, 200);
    const loggedIn = await loginRes.json();
    assert.equal(loggedIn.familyId, family.id);
    assert.equal(loggedIn.needsOnboarding, false);

    // 6. Refresh rotates tokens
    const refreshRes = await fetch(`${base}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: loggedIn.refreshToken }),
    });
    assert.equal(refreshRes.status, 200);
    const refreshed = await refreshRes.json();
    assert.ok(refreshed.accessToken);
    assert.notEqual(refreshed.refreshToken, loggedIn.refreshToken);

    // 7. Logout revokes token -> subsequent /api/auth/me returns 401
    const logoutRes = await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${refreshed.accessToken}`,
      },
      body: JSON.stringify({ refreshToken: refreshed.refreshToken }),
    });
    assert.equal(logoutRes.status, 200);

    const afterLogoutMe = await fetch(`${base}/api/auth/me`, {
      headers: { Authorization: `Bearer ${refreshed.accessToken}` },
    });
    assert.equal(afterLogoutMe.status, 401);
  });
});

test('SupabaseAuthProvider: calls GoTrue REST endpoints with apikey and maps responses cleanly', async () => {
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers, body: init.body ? JSON.parse(init.body) : null });
    if (url.endsWith('/auth/v1/signup')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          access_token: 'sb_at_1',
          refresh_token: 'sb_rt_1',
          user: { id: 'u-sb-1', email: 'lola@ph.test', user_metadata: { name: 'Lola' } },
        }),
      };
    }
    if (url.endsWith('/auth/v1/token?grant_type=password')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          access_token: 'sb_at_2',
          refresh_token: 'sb_rt_2',
          user: { id: 'u-sb-1', email: 'lola@ph.test', user_metadata: { name: 'Lola' } },
        }),
      };
    }
    if (url.endsWith('/auth/v1/token?grant_type=refresh_token')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          access_token: 'sb_at_3',
          refresh_token: 'sb_rt_3',
          user: { id: 'u-sb-1', email: 'lola@ph.test', user_metadata: { name: 'Lola' } },
        }),
      };
    }
    if (url.endsWith('/auth/v1/logout')) {
      return { ok: true, status: 204, json: async () => null };
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const provider = createSupabaseAuthProvider({
    url: 'https://demo.supabase.co/',
    apiKey: 'sb-key-test',
    fetchImpl: fakeFetch,
  });

  const up = await provider.signUp({ email: 'lola@ph.test', password: 'password123', name: 'Lola' });
  assert.equal(up.accessToken, 'sb_at_1');
  assert.equal(up.user.name, 'Lola');
  assert.equal(calls[0].headers.apikey, 'sb-key-test');

  const inn = await provider.signIn({ email: 'lola@ph.test', password: 'password123' });
  assert.equal(inn.accessToken, 'sb_at_2');

  const ref = await provider.refreshSession({ refreshToken: 'sb_rt_2' });
  assert.equal(ref.accessToken, 'sb_at_3');

  await provider.signOut({ accessToken: 'sb_at_3' });
  assert.equal(calls[3].headers.Authorization, 'Bearer sb_at_3');
});
