import test from 'node:test';
import assert from 'node:assert/strict';

import { createSupabaseStoryRepository } from '../src/adapters/outbound/supabase/supabaseStoryRepository.js';
import { createSupabaseFamilyRepository } from '../src/adapters/outbound/supabase/supabaseFamilyRepository.js';
import { createDevFamilyAuthVerifier, DEFAULT_DEV_FAMILY } from '../src/adapters/outbound/supabase/devFamilyAuthVerifier.js';
import { createBackendContainer } from '../src/config/container.js';
import { createFakeSupabase } from './helpers/fakeSupabase.js';

const FAM = DEFAULT_DEV_FAMILY.id;
const S1 = '11111111-1111-4111-8111-000000000001';
const S2 = '11111111-1111-4111-8111-000000000002';
const STORY = '22222222-2222-4222-8222-000000000001';

const scene = (id, position) => ({ id, position, text: `Scene ${position}.`, details: { when: 'memory' } });
const story = (extra = {}) => ({
  id: STORY,
  familyId: FAM,
  title: 'Ang Bangka',
  narratorName: 'Lola',
  status: 'reviewed',
  storyApproved: true,
  scenes: [scene(S1, 1), scene(S2, 2)],
  ...extra,
});

test('Supabase stories keep the accepted pages, page history, cover, notes and scene details', async () => {
  const supabase = createFakeSupabase();
  const repo = createSupabaseStoryRepository(supabase);
  await repo.createStory(story());

  const kept = { [S1]: { generationId: 'gen-1', sceneId: S1, status: 'accepted' } };
  const saved = await repo.saveStory({
    ...story(),
    coloringPages: kept,
    coloringPageHistory: { [S1]: [kept[S1]] },
    cover: { color: 'butter', sceneId: S1 },
    storyNotes: { questions: ['Did you say "Tatay"?'] },
    illustrations: { [S1]: { fills: { sky: '#7cc4f2' } } },
  });

  assert.deepEqual(saved.coloringPages, kept);
  assert.deepEqual(saved.coloringPageHistory, { [S1]: [kept[S1]] });
  assert.deepEqual(saved.cover, { color: 'butter', sceneId: S1 });
  assert.deepEqual(saved.storyNotes.questions, ['Did you say "Tatay"?']);
  assert.deepEqual(saved.illustrations[S1].fills, { sky: '#7cc4f2' });
  assert.deepEqual(saved.scenes.map((s) => s.details), [{ when: 'memory' }, { when: 'memory' }]);
  // Stored in the new columns.
  assert.deepEqual(supabase.db.stories[0].kept_pages, kept);
});

test('Supabase stories: a scene removed from the story is deleted, the others stay', async () => {
  const supabase = createFakeSupabase();
  const repo = createSupabaseStoryRepository(supabase);
  await repo.createStory(story());
  assert.equal(supabase.db.scenes.length, 2);

  const saved = await repo.saveStory(story({ scenes: [scene(S1, 1)] }));
  assert.deepEqual(saved.scenes.map((s) => s.id), [S1]);
  assert.deepEqual(supabase.db.scenes.map((s) => s.id), [S1]);

  // Saving without scenes (for example a title change) leaves the scenes alone.
  const { scenes, ...withoutScenes } = story({ title: 'Bagong Pamagat' });
  void scenes;
  await repo.saveStory(withoutScenes);
  assert.deepEqual(supabase.db.scenes.map((s) => s.id), [S1]);
});

test('test family: every request is the same family, made in Supabase once', async () => {
  const supabase = createFakeSupabase();
  const verifier = createDevFamilyAuthVerifier({ familyRepository: createSupabaseFamilyRepository(supabase) });

  const [a, b] = await Promise.all([verifier.verifyRequest({ headers: {} }), verifier.verifyRequest({ headers: {} })]);
  assert.deepEqual(a, { id: '00000000-0000-4000-8000-000000000001', familyId: FAM, name: 'Lola', voiceId: null });
  assert.deepEqual(b, a);
  assert.deepEqual(supabase.db.families, [{ id: FAM, name: 'Litale Test Family' }]);
  assert.equal(supabase.calls.filter((c) => c.table === 'families' && c.action === 'upsert').length, 1);

  // An existing family keeps its name.
  const renamed = createFakeSupabase({ families: [{ id: FAM, name: 'Doria Family' }] });
  await createDevFamilyAuthVerifier({ familyRepository: createSupabaseFamilyRepository(renamed) }).verifyRequest({});
  assert.deepEqual(renamed.db.families, [{ id: FAM, name: 'Doria Family' }]);
});

test('test family: a failed first try is tried again on the next request', async () => {
  let tries = 0;
  const familyRepository = {
    async ensureFamily() {
      tries += 1;
      if (tries === 1) throw new Error('network down');
      return { id: FAM };
    },
  };
  const verifier = createDevFamilyAuthVerifier({ familyRepository });
  await assert.rejects(verifier.verifyRequest({}), /network down/);
  assert.equal((await verifier.verifyRequest({})).familyId, FAM);
  assert.equal(tries, 2);
});

test('container: AUTH_MODE=dev is refused in production', () => {
  const env = { STORAGE_MODE: 'supabase', AUTH_MODE: 'dev', SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'test' };
  assert.throws(() => createBackendContainer({ env: { ...env, NODE_ENV: 'production' } }), /must not run in production/);
  assert.equal(createBackendContainer({ env }).config.authMode, 'dev');
  assert.equal(createBackendContainer({ env: { ...env, AUTH_MODE: '' } }).config.authMode, 'supabase');
});
