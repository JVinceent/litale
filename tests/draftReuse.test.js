import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServices } from '../src/config/container.js';

const countingUseCases = (transcribe) =>
  createAppServices({ env: { VITE_API_MODE: 'mock' }, overrides: { speechToText: { transcribe } } }).storyUseCases;

test('generateDraft: one run per story, shared by repeated visits', async () => {
  let runs = 0;
  const useCases = countingUseCases(async () => {
    runs += 1;
    return { text: 'Isa.', words: [] };
  });

  const [first, second] = await Promise.all([
    useCases.generateDraft({ storyId: 's1' }),
    useCases.generateDraft({ storyId: 's1' }),
  ]);
  assert.equal(await useCases.generateDraft({ storyId: 's1' }), first);
  assert.equal(second, first);
  assert.equal(runs, 1);

  await useCases.generateDraft({ storyId: 's2' });
  assert.equal(runs, 2);
});

test('generateDraft: a failed run is forgotten, so trying again runs it again', async () => {
  let runs = 0;
  const useCases = countingUseCases(async () => {
    runs += 1;
    if (runs === 1) throw new Error('nope');
    return { text: 'Isa.', words: [] };
  });

  await assert.rejects(useCases.generateDraft({ storyId: 's1' }), /nope/);
  assert.ok((await useCases.generateDraft({ storyId: 's1' })).scenes);
  assert.equal(runs, 2);
});
