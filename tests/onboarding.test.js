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

test('familyUseCases (HTTP): createFamily & joinFamily post to backend and update stored session', async () => {
  const store = createSessionStore({ storage: null });
  store.set({
    accessToken: 'jwt-onboard',
    refreshToken: 'rt-onboard',
    user: { id: 'u-1', email: 'lola@litale.test', name: 'Lola', familyId: null },
    familyId: null,
    needsOnboarding: true,
  });

  const calls = [];
  const fakeFetch = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', headers: init.headers || {}, body: init.body ? JSON.parse(init.body) : null });
    if (url.endsWith('/api/families') && init.method === 'POST') {
      return jsonResponse(
        {
          family: { id: 'fam-100', name: 'Reyes Family', inviteCode: 'RYS123' },
          member: { id: 'mem-1', familyId: 'fam-100', displayName: 'Lola Rosa', role: 'storyteller' },
        },
        201,
      );
    }
    if (url.endsWith('/api/families/join') && init.method === 'POST') {
      return jsonResponse({
        family: { id: 'fam-200', name: 'Santos Family', inviteCode: 'SNT456' },
        member: { id: 'mem-2', familyId: 'fam-200', displayName: 'Kuya Ben', role: 'guardian' },
      });
    }
    if (url.endsWith('/api/families/stats')) {
      return jsonResponse({ totalStories: 2, completedBooks: 1, totalArtworks: 3, memberCount: 2 });
    }
    return jsonResponse({ error: 'Not found' }, 404);
  };

  const { familyUseCases } = createAppServices({
    env: { VITE_API_MODE: 'http', VITE_API_BASE_URL: 'http://localhost:3000' },
    sessionStore: store,
    fetchImpl: fakeFetch,
  });

  const created = await familyUseCases.createFamily({
    name: '  Reyes Family ',
    displayName: 'Lola Rosa',
    role: 'storyteller',
  });
  assert.equal(created.family.inviteCode, 'RYS123');
  assert.equal(calls[0].headers.Authorization, 'Bearer jwt-onboard');
  assert.equal(store.get().familyId, 'fam-100');
  assert.equal(store.get().needsOnboarding, false);
  assert.equal(store.get().user.name, 'Lola Rosa');

  const joined = await familyUseCases.joinFamily({
    inviteCode: 'snt456',
    displayName: 'Kuya Ben',
    role: 'guardian',
  });
  assert.equal(joined.family.id, 'fam-200');
  assert.equal(calls[1].body.inviteCode, 'SNT456');
  assert.equal(store.get().familyId, 'fam-200');

  const stats = await familyUseCases.getFamilyStats();
  assert.equal(stats.totalStories, 2);
});

test('familyUseCases (mock): signup -> join by LITALE code updates auth session & validates inputs', async () => {
  const { authUseCases, familyUseCases } = createAppServices({ env: { VITE_API_MODE: 'mock' } });

  await assert.rejects(() => familyUseCases.createFamily({ name: '', displayName: 'Lola' }), /name for your family/i);
  await assert.rejects(() => familyUseCases.joinFamily({ inviteCode: '12', displayName: 'Lola' }), /invite code/i);
  await assert.rejects(() => familyUseCases.joinFamily({ inviteCode: 'NOPE99', displayName: 'Lola' }), /No family matches/i);

  const signedUp = await authUseCases.signUp({ email: 'new@litale.local', password: 'password123', name: 'Ate Ana' });
  assert.equal(signedUp.needsOnboarding, true);

  const joined = await familyUseCases.joinFamily({
    inviteCode: 'litale',
    displayName: 'Ate Ana',
    role: 'guardian',
  });
  assert.equal(joined.family.inviteCode, 'LITALE');

  const session = await authUseCases.restoreSession();
  assert.equal(session.status, 'authenticated');
  assert.equal(session.user.familyId, joined.family.id);

  // Add, update, and remove local shared-device profiles
  const added = await familyUseCases.addProfile({
    displayName: 'Ambo',
    role: 'child',
    avatarColor: '#2F6F9F',
  });
  assert.equal(added.displayName, 'Ambo');
  assert.equal(added.avatarColor, '#2F6F9F');

  const updated = await familyUseCases.updateProfile({
    memberId: added.id,
    displayName: 'Kuya Ambo',
    role: 'child',
  });
  assert.equal(updated.displayName, 'Kuya Ambo');

  await familyUseCases.removeProfile({ memberId: added.id });
  const myFam = await familyUseCases.getMyFamily();
  assert.equal(myFam.members.some((m) => m.id === added.id), false);
});
