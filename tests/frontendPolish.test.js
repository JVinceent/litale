import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServices } from '../src/config/container.js';
import { canGenerateColoringPages } from '../src/domain/story.js';
import { hasTagalog, sceneText } from '../src/constants/languages.js';
import { createMockStoryRepository } from '../src/adapters/outbound/mock/mockStoryRepository.js';

const makeUseCases = (overrides = {}) =>
  createAppServices({
    env: { VITE_API_MODE: 'mock' },
    overrides: { storyRepository: createMockStoryRepository({ delayMs: 0, seedStories: [] }), ...overrides },
  }).storyUseCases;

const scenes = [1, 2, 3, 4].map((position) => ({ id: `s-${position}`, position, text: `Scene ${position}.` }));

test('saveDraft: keeps edited words without approving the story', async () => {
  const useCases = makeUseCases();
  const recorded = await useCases.recordStory({ familyId: 'fam-1', durationSeconds: 5, narratorName: 'Lola' });

  const saved = await useCases.saveDraft({
    story: recorded,
    transcript: ['Edited words.'],
    scenes: scenes.map((s) => (s.id === 's-2' ? { ...s, text: '  New words.  ' } : s)),
  });
  assert.equal(saved.id, recorded.id);
  assert.deepEqual(saved.transcript, ['Edited words.']);
  assert.equal(saved.scenes[1].text, 'New words.');
  assert.equal(saved.status, 'recorded');
  assert.equal(canGenerateColoringPages(saved), false);

  const fresh = await useCases.saveDraft({ story: null, transcript: ['x'], scenes, narratorName: 'Lola' });
  assert.ok(fresh.id, 'a draft started without a recording gets a story');
});

test('updateBook: renames a book and keeps its cover unless a new one is given', async () => {
  const useCases = makeUseCases();
  const story = await useCases.recordStory({ familyId: 'fam-1', durationSeconds: 5, narratorName: 'Lola' });

  const styled = await useCases.updateBook({ story, title: '  Ang Jeep  ', cover: { theme: 'sage', sticker: 'sun' } });
  assert.equal(styled.title, 'Ang Jeep');
  assert.deepEqual(styled.cover, { theme: 'sage', sticker: 'sun' });

  const renamed = await useCases.updateBook({ story: styled, title: 'Jeep ni Lolo' });
  assert.equal(renamed.title, 'Jeep ni Lolo');
  assert.deepEqual(renamed.cover, { theme: 'sage', sticker: 'sun' });

  assert.equal((await useCases.updateBook({ story: renamed, title: '   ' })).title, 'Jeep ni Lolo');
});

test('languages: the Tagalog switch is offered only when every scene has Tagalog words', () => {
  assert.equal(hasTagalog(scenes), false);
  assert.equal(hasTagalog([]), false);
  assert.equal(hasTagalog(undefined), false);
  const translated = scenes.map((s) => ({ ...s, textTl: 'Salita.' }));
  assert.equal(hasTagalog(translated), true);
  assert.equal(hasTagalog([...translated.slice(1), { ...translated[0], textTl: ' ' }]), false);
  assert.equal(sceneText(scenes[0], 'tl'), 'Scene 1.');
});

test('the offline sample draft keeps its Tagalog sentences', async () => {
  const draft = await makeUseCases().generateDraft({ narratorName: 'Lola' });
  assert.equal(hasTagalog(draft.scenes), true);
});
