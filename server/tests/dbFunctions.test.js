import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackendContainer } from '../src/config/container.js';
import { createApp } from '../src/adapters/inbound/http/createApp.js';
import { createSupabaseFamilyRepository } from '../src/adapters/outbound/supabase/supabaseFamilyRepository.js';
import { createSupabaseStoryRepository } from '../src/adapters/outbound/supabase/supabaseStoryRepository.js';
import { createFakeSupabase } from './helpers/fakeSupabase.js';

const USER_OWNER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_JOINER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const USER_OTHER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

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

test('Phase 1 HTTP CRUD: invite codes, join by code, family rename, member edit/delete, stats, story delete', async () => {
  await withServer(async (base) => {
    // 1. Create family -> returns 6-char inviteCode
    const createRes = await fetch(`${base}/api/families`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-dev-user-id': USER_OWNER },
      body: JSON.stringify({ name: 'Santos Family', displayName: 'Lola Maria', role: 'storyteller' }),
    });
    assert.equal(createRes.status, 201);
    const { family, member: ownerMember } = await createRes.json();
    assert.match(family.inviteCode, /^[A-Z0-9]{6}$/);

    // 2. Join family by inviteCode (case-insensitive)
    const badJoin = await fetch(`${base}/api/families/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-dev-user-id': USER_JOINER },
      body: JSON.stringify({ inviteCode: 'NOPE99', displayName: 'Kuya Ben', role: 'guardian' }),
    });
    assert.equal(badJoin.status, 404);

    const joinRes = await fetch(`${base}/api/families/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-dev-user-id': USER_JOINER },
      body: JSON.stringify({
        inviteCode: family.inviteCode.toLowerCase(),
        displayName: 'Kuya Ben',
        role: 'guardian',
      }),
    });
    assert.equal(joinRes.status, 200);
    const joined = await joinRes.json();
    assert.equal(joined.family.id, family.id);
    assert.equal(joined.member.displayName, 'Kuya Ben');

    // 3. Rename family
    const renameRes = await fetch(`${base}/api/families/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-dev-user-id': USER_OWNER },
      body: JSON.stringify({ name: 'Santos-Cruz Family' }),
    });
    assert.equal(renameRes.status, 200);
    assert.equal((await renameRes.json()).name, 'Santos-Cruz Family');

    // 4. Add local device profile (no userId needed), update member + remove member + guard last member
    const localProfileRes = await fetch(`${base}/api/families/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-dev-user-id': USER_OWNER },
      body: JSON.stringify({ displayName: 'Ambo', role: 'child', avatarColor: '#2F6F9F' }),
    });
    assert.equal(localProfileRes.status, 201);
    const localProfile = await localProfileRes.json();
    assert.equal(localProfile.userId, null);
    assert.equal(localProfile.avatarColor, '#2F6F9F');

    const delLocalRes = await fetch(`${base}/api/families/members/${localProfile.id}`, {
      method: 'DELETE',
      headers: { 'x-dev-user-id': USER_OWNER },
    });
    assert.equal(delLocalRes.status, 200);

    const patchMemRes = await fetch(`${base}/api/families/members/${joined.member.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-dev-user-id': USER_OWNER },
      body: JSON.stringify({ displayName: 'Tito Ben', role: 'storyteller' }),
    });
    assert.equal(patchMemRes.status, 200);
    const patchedMem = await patchMemRes.json();
    assert.equal(patchedMem.displayName, 'Tito Ben');
    assert.equal(patchedMem.role, 'storyteller');

    const delMemRes = await fetch(`${base}/api/families/members/${joined.member.id}`, {
      method: 'DELETE',
      headers: { 'x-dev-user-id': USER_OWNER },
    });
    assert.equal(delMemRes.status, 200);

    // Refuses removing the last remaining member
    const delLastRes = await fetch(`${base}/api/families/members/${ownerMember.id}`, {
      method: 'DELETE',
      headers: { 'x-dev-user-id': USER_OWNER },
    });
    assert.equal(delLastRes.status, 400);

    // 5. Create story, upload artwork, complete book -> check stats
    const form = new FormData();
    form.append('audio', new Blob(['audio-bytes'], { type: 'audio/webm' }), 'tale.webm');
    form.append('durationSeconds', '18');
    form.append('title', 'The Banyan Tree');
    const storyRes = await fetch(`${base}/api/stories`, {
      method: 'POST',
      headers: { 'x-dev-user-id': USER_OWNER },
      body: form,
    });
    assert.equal(storyRes.status, 201);
    const story = await storyRes.json();

    const processed = await fetch(`${base}/api/stories/${story.id}/process`, {
      method: 'POST',
      headers: { 'x-dev-user-id': USER_OWNER },
    }).then((r) => r.json());

    const artForm = new FormData();
    artForm.append('file', new Blob(['png-bytes'], { type: 'image/png' }), 'art.png');
    const artRes = await fetch(`${base}/api/stories/${story.id}/scenes/${processed.scenes[0].id}/artworks`, {
      method: 'POST',
      headers: { 'x-dev-user-id': USER_OWNER },
      body: artForm,
    });
    assert.equal(artRes.status, 201);

    await fetch(`${base}/api/stories/${story.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-dev-user-id': USER_OWNER },
      body: JSON.stringify({ status: 'illustrated' }),
    });

    const statsRes = await fetch(`${base}/api/families/stats`, {
      headers: { 'x-dev-user-id': USER_OWNER },
    });
    assert.equal(statsRes.status, 200);
    assert.deepEqual(await statsRes.json(), {
      totalStories: 1,
      completedBooks: 1,
      totalArtworks: 1,
      memberCount: 1,
    });

    // 6. Cross-family DELETE story is rejected (404), owner DELETE succeeds
    const otherFamRes = await fetch(`${base}/api/families`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-dev-user-id': USER_OTHER },
      body: JSON.stringify({ name: 'Other Family', displayName: 'Lolo' }),
    });
    assert.equal(otherFamRes.status, 201);

    const foreignDel = await fetch(`${base}/api/stories/${story.id}`, {
      method: 'DELETE',
      headers: { 'x-dev-user-id': USER_OTHER },
    });
    assert.equal(foreignDel.status, 404);

    const ownDel = await fetch(`${base}/api/stories/${story.id}`, {
      method: 'DELETE',
      headers: { 'x-dev-user-id': USER_OWNER },
    });
    assert.equal(ownDel.status, 200);

    const afterDel = await fetch(`${base}/api/stories/${story.id}`, {
      headers: { 'x-dev-user-id': USER_OWNER },
    });
    assert.equal(afterDel.status, 404);
  });
});

test('Supabase repositories: RPC parameter contracts and deleteStory', async () => {
  const rpcCalls = [];
  const supabase = {
    async rpc(fn, params) {
      rpcCalls.push({ fn, params });
      if (fn === 'create_family_with_owner') {
        return {
          data: {
            family: { id: params.p_family_id, name: params.p_family_name, invite_code: 'ABC123', created_at: '2026-01-01T00:00:00Z' },
            member: { id: 'mem-1', family_id: params.p_family_id, user_id: params.p_user_id, display_name: params.p_display_name, role: params.p_role, voice_id: params.p_voice_id, created_at: '2026-01-01T00:00:00Z' },
          },
          error: null,
        };
      }
      if (fn === 'join_family_by_code') {
        if (params.p_invite_code === 'BAD999') {
          return { data: null, error: { code: 'P0002', message: 'Invalid invite code' } };
        }
        return {
          data: {
            family: { id: 'fam-1', name: 'Reyes Family', invite_code: params.p_invite_code, created_at: '2026-01-01T00:00:00Z' },
            member: { id: 'mem-2', family_id: 'fam-1', user_id: params.p_user_id, display_name: params.p_display_name, role: params.p_role, voice_id: null, created_at: '2026-01-01T00:00:00Z' },
          },
          error: null,
        };
      }
      if (fn === 'get_family_stats') {
        return {
          data: { totalStories: 3, completedBooks: 2, totalArtworks: 5, memberCount: 4 },
          error: null,
        };
      }
      throw new Error(`Unexpected RPC: ${fn}`);
    },
  };

  const famRepo = createSupabaseFamilyRepository(supabase);

  const created = await famRepo.createFamilyWithOwner({
    familyId: 'fam-1',
    userId: USER_OWNER,
    familyName: 'Reyes Family',
    displayName: 'Lola',
    role: 'storyteller',
    voiceId: null,
  });
  assert.equal(created.family.inviteCode, 'ABC123');
  assert.equal(rpcCalls[0].fn, 'create_family_with_owner');
  assert.deepEqual(rpcCalls[0].params, {
    p_family_id: 'fam-1',
    p_user_id: USER_OWNER,
    p_family_name: 'Reyes Family',
    p_display_name: 'Lola',
    p_role: 'storyteller',
    p_voice_id: null,
  });

  const missingJoin = await famRepo.joinFamilyByCode({
    userId: USER_JOINER,
    inviteCode: 'BAD999',
    displayName: 'Ben',
    role: 'guardian',
  });
  assert.equal(missingJoin, null);

  const joined = await famRepo.joinFamilyByCode({
    userId: USER_JOINER,
    inviteCode: 'ABC123',
    displayName: 'Ben',
    role: 'guardian',
  });
  assert.equal(joined.family.id, 'fam-1');
  assert.equal(rpcCalls[2].fn, 'join_family_by_code');

  const stats = await famRepo.getFamilyStats({ familyId: 'fam-1' });
  assert.deepEqual(stats, { totalStories: 3, completedBooks: 2, totalArtworks: 5, memberCount: 4 });
  assert.deepEqual(rpcCalls[3], { fn: 'get_family_stats', params: { p_family_id: 'fam-1' } });

  // Verify supabaseStoryRepository.deleteStory deletes matching family+story row
  const fake = createFakeSupabase({
    stories: [{ id: 'st-1', family_id: 'fam-1', title: 'Keep' }, { id: 'st-2', family_id: 'fam-2', title: 'Other' }],
  });
  const storyRepo = createSupabaseStoryRepository(fake);
  await storyRepo.deleteStory({ familyId: 'fam-1', storyId: 'st-1' });
  assert.deepEqual(fake.db.stories.map((s) => s.id), ['st-2']);
});
