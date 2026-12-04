import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServices } from '../src/config/container.js';
import { createSessionStore } from '../src/adapters/outbound/browser/sessionStore.js';

function jsonResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => payload,
    text: async () => JSON.stringify(payload),
  };
}

test('authUseCases (HTTP): signIn persists token, sends Bearer on subsequent calls, refreshes on 401, and clears on signOut', async () => {
  const store = createSessionStore({ storage: null });
  const calls = [];
  let validToken = 'token-1';

  const fakeFetch = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', headers: init.headers || {} });

    if (url.endsWith('/api/auth/login') && init.method === 'POST') {
      return jsonResponse({
        accessToken: 'token-1',
        refreshToken: 'refresh-1',
        user: { id: 'u-1', email: 'lola@litale.test', name: 'Lola Rosa' },
        familyId: 'fam-1',
        needsOnboarding: false,
      });
    }
    if (url.endsWith('/api/auth/refresh') && init.method === 'POST') {
      validToken = 'token-2';
      return jsonResponse({
        accessToken: 'token-2',
        refreshToken: 'refresh-2',
        user: { id: 'u-1', email: 'lola@litale.test', name: 'Lola Rosa' },
        familyId: 'fam-1',
        needsOnboarding: false,
      });
    }
    if (url.endsWith('/api/auth/logout') && init.method === 'POST') {
      return jsonResponse({ signedOut: true });
    }
    if (url.endsWith('/api/auth/me')) {
      if (init.headers?.Authorization !== `Bearer ${validToken}`) {
        return jsonResponse({ error: 'Expired', code: 'UNAUTHORIZED' }, 401);
      }
      return jsonResponse({ id: 'u-1', email: 'lola@litale.test', familyId: 'fam-1', name: 'Lola Rosa', voiceId: null });
    }
    return jsonResponse({ error: 'Not found' }, 404);
  };

  const { authUseCases } = createAppServices({
    env: { VITE_API_MODE: 'http', VITE_API_BASE_URL: 'http://localhost:3000' },
    sessionStore: store,
    fetchImpl: fakeFetch,
  });

  // Unauthenticated before login
  const before = await authUseCases.restoreSession();
  assert.equal(before.status, 'unauthenticated');

  // Sign in stores tokens
  const signedIn = await authUseCases.signIn({ email: 'lola@litale.test', password: 'password123' });
  assert.equal(signedIn.user.name, 'Lola Rosa');
  assert.equal(store.get().accessToken, 'token-1');

  // Restore session succeeds with stored Bearer token
  const active = await authUseCases.restoreSession();
  assert.equal(active.status, 'authenticated');
  assert.equal(active.hasStoredSession, true);

  // Expire token-1 -> restoreSession automatically refreshes using refresh-1
  validToken = 'expired-now';
  const afterRefresh = await authUseCases.restoreSession();
  assert.equal(afterRefresh.status, 'authenticated');
  assert.equal(store.get().accessToken, 'token-2');

  // Sign out clears stored tokens
  await authUseCases.signOut();
  assert.equal(store.get(), null);
});

test('authUseCases (HTTP): surfaces needs_onboarding when /api/auth/me returns 403 NO_FAMILY', async () => {
  const store = createSessionStore({ storage: null });
  store.set({
    accessToken: 'token-new',
    refreshToken: 'refresh-new',
    user: { id: 'u-new', email: 'new@litale.test', name: 'New User', familyId: null, voiceId: null },
    familyId: null,
    needsOnboarding: true,
  });

  const fakeFetch = async (url) => {
    if (url.endsWith('/api/auth/me')) {
      return jsonResponse({ error: 'No family yet', code: 'NO_FAMILY' }, 403);
    }
    return jsonResponse({ error: 'Not found' }, 404);
  };

  const { authUseCases } = createAppServices({
    env: { VITE_API_MODE: 'http', VITE_API_BASE_URL: 'http://localhost:3000' },
    sessionStore: store,
    fetchImpl: fakeFetch,
  });

  const session = await authUseCases.restoreSession();
  assert.equal(session.status, 'needs_onboarding');
  assert.equal(session.user.name, 'New User');
});

test('authUseCases: client-side validation rejects invalid email and short password', async () => {
  const { authUseCases } = createAppServices({ env: { VITE_API_MODE: 'mock' } });
  await assert.rejects(() => authUseCases.signIn({ email: 'bad', password: 'abc' }), /valid email/i);
  await assert.rejects(() => authUseCases.signUp({ email: 'a@b.com', password: '123' }), /at least 6/i);
});
