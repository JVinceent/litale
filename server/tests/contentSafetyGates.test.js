import test from 'node:test';
import assert from 'node:assert/strict';

import { createBackendContainer } from '../src/config/container.js';
import { createMemoryStoryRepository } from '../src/adapters/outbound/memory/memoryStoryRepository.js';
import { presetDraft } from '../src/domain/demoPresets.js';

const FAM = '11111111-1111-4111-8111-111111111111';

// Flags any part containing "BAD"; remembers every call.
function fakeSafety() {
  const calls = [];
  return {
    calls,
    async check({ parts }) {
      calls.push(parts);
      const hit = parts.find((p) => /BAD/.test(p.text ?? ''));
      return hit ? { flagged: true, category: 'violence', where: hit.where } : { flagged: false };
    },
  };
}

const heard = (text) => ({ async transcribe() { return { text, words: [] }; } });
const neverCalled = (name) => ({
  async generate() { throw new Error(`${name} should not be called`); },
  async revise() { throw new Error(`${name} should not be called`); },
});

// A 4-scene draft with the given English texts (not a demo preset).
function divider(texts = [], { gate = null } = {}) {
  return {
    async divide() {
      if (gate) await gate;
      const d = presetDraft('goldilocks');
      d.scenes.forEach((s, i) => {
        s.text = texts[i] ?? `Scene ${i + 1} is a happy day.`;
        s.textTl = `Masaya ang araw ${i + 1}.`;
        s.details = { textTl: s.textTl };
        s.setting = 'a yard';
      });
      return d;
    },
  };
}

async function setup({ transcript = 'Lola told a story.', texts = [], gate = null, overrides = {} } = {}) {
  const safety = fakeSafety();
  const storyRepository = createMemoryStoryRepository();
  const container = createBackendContainer({
    env: { STORAGE_MODE: 'memory' },
    overrides: {
      storyRepository,
      contentSafety: safety,
      speechToText: heard(transcript),
      sceneDivider: divider(texts, { gate }),
      illustrationGenerator: neverCalled('illustrationGenerator'),
      sceneReviser: neverCalled('sceneReviser'),
      ...overrides,
    },
  });
  const { storyService } = container;
  const recorded = await storyService.createStoryFromRecording({
    familyId: FAM,
    audioBuffer: new Uint8Array([1, 2, 3]),
    mimeType: 'audio/mp4',
    title: "Lola's Tale #1",
  });
  const ids = { familyId: FAM, storyId: recorded.id };
  const process = () => storyService.transcribeAndDivideStory(ids);
  const approve = async () => {
    const drafted = await process();
    await storyService.approveStoryDraft({ ...ids, scenes: drafted.scenes });
    await storyService.approveStoryCharacters({ ...ids, characterIds: [] });
    safety.calls.length = 0;
    return storyService.getStory(ids);
  };
  return { safety, storyRepository, storyService, ids, process, approve };
}

const flagged = (where) => ({ statusCode: 422, code: 'CONTENT_FLAGGED', details: { category: 'violence', where } });

test('process: a flagged scene is named in storyNotes.safety; the draft is still saved', async () => {
  const { process } = await setup({ transcript: 'BAD words', texts: [null, 'Then BAD happened.'] });
  const story = await process();
  assert.equal(story.scenes.length, 4);
  assert.deepEqual(story.storyNotes.safety, { flagged: true, category: 'violence', where: 'scene:2' });
});

test('process: flagged only in the transcript points at the transcript', async () => {
  const { process } = await setup({ transcript: 'BAD words' });
  const story = await process();
  assert.deepEqual(story.storyNotes.safety, { flagged: true, category: 'violence', where: 'transcript' });
});

test('process: a clean story makes exactly one check and no safety note', async () => {
  const { process, safety } = await setup();
  const story = await process();
  assert.equal(safety.calls.length, 1);
  assert.deepEqual(safety.calls[0].map((p) => p.where), ['transcript']);
  assert.equal(story.storyNotes.safety, null);
});

test('process: the transcript check starts while the story model is still working', async () => {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const { process, safety } = await setup({ gate });
  const running = process();
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(safety.calls.length, 1, 'checked before the divider answered');
  release();
  await running;
});

test('process: a failed safety check never stops the draft', async () => {
  const broken = { async check() { throw new Error('down'); } };
  const { process } = await setup({ overrides: { contentSafety: broken } });
  const story = await process();
  assert.equal(story.storyNotes.safety, null);
});

test('approve: a flagged scene stops approval', async () => {
  const { process, storyService, ids } = await setup({ texts: [null, null, 'BAD end'] });
  const drafted = await process();
  await assert.rejects(storyService.approveStoryDraft({ ...ids, scenes: drafted.scenes }), flagged('scene:3'));
  assert.equal((await storyService.getStory(ids)).storyApproved, false);
});

test('generate: a flagged scene or title gets no picture', async () => {
  const { approve, storyRepository, storyService, ids } = await setup();
  const story = await approve();
  await storyRepository.saveStory({ ...story, scenes: story.scenes.map((s, i) => (i === 1 ? { ...s, text: 'BAD' } : s)) });
  await assert.rejects(
    storyService.generateSceneColoringPage({ ...ids, sceneId: story.scenes[1].id }),
    flagged('scene:2'),
  );
});

test('saveStory: approving through PUT with a flagged scene is refused and nothing is saved', async () => {
  const { process, storyService, ids } = await setup({ texts: ['BAD start'] });
  const drafted = await process();
  await assert.rejects(
    storyService.saveStory({ ...ids, patch: { storyApproved: true, scenes: drafted.scenes } }),
    flagged('scene:1'),
  );
  assert.equal((await storyService.getStory(ids)).storyApproved, false);
});

test('saveStory: a flagged new title is refused', async () => {
  const { approve, storyService, ids } = await setup();
  await approve();
  await assert.rejects(storyService.saveStory({ ...ids, patch: { title: 'BAD title' } }), flagged('title'));
  assert.equal((await storyService.getStory(ids)).title, "Lola's Tale #1");
});

test('saveStory: a flagged edit on an approved story is refused', async () => {
  const { approve, storyService, ids } = await setup();
  const story = await approve();
  const scenes = story.scenes.map((s, i) => (i === 3 ? { ...s, textTl: 'BAD na salita' } : s));
  await assert.rejects(storyService.saveStory({ ...ids, patch: { scenes } }), flagged('scene:4'));
});

test('saveStory: a draft with flagged words still saves, and the note clears once fixed', async () => {
  const { process, storyService, ids } = await setup();
  const drafted = await process();
  const bad = drafted.scenes.map((s, i) => (i === 0 ? { ...s, text: 'BAD' } : s));
  const saved = await storyService.saveStory({ ...ids, patch: { scenes: bad } });
  assert.equal(saved.scenes[0].text, 'BAD');
  assert.deepEqual(saved.storyNotes.safety, { flagged: true, category: 'violence', where: 'scene:1' });

  const fixed = await storyService.saveStory({ ...ids, patch: { scenes: drafted.scenes } });
  assert.equal(fixed.storyNotes.safety, null);
});

test('saveStory: a flagged caption is refused, but the rest of the coloring is saved', async () => {
  const { approve, storyService, ids } = await setup();
  const story = await approve();
  const [a, b] = story.scenes.map((s) => s.id);
  await storyService.saveStory({ ...ids, patch: { illustrations: { [a]: { caption: 'Nice tree', fills: {} } } } });

  const illustrations = { [a]: { caption: 'BAD caption', fills: { x: 'red' } }, [b]: { caption: 'Sun', fills: {} } };
  await assert.rejects(storyService.saveStory({ ...ids, patch: { illustrations } }), (err) => {
    assert.equal(err.statusCode, 422);
    assert.equal(err.details.where, `caption:${a}`);
    return true;
  });

  const after = await storyService.getStory(ids);
  assert.equal(after.illustrations[a].caption, 'Nice tree');
  assert.deepEqual(after.illustrations[a].fills, { x: 'red' });
  assert.equal(after.illustrations[b].caption, 'Sun');
});

test('saveStory: a flagged caption sends back the saved story, so the app keeps the coloring', async () => {
  const { approve, storyService, ids } = await setup();
  const story = await approve();
  const [a, b] = story.scenes.map((s) => s.id);
  const illustrations = { [a]: { caption: 'BAD caption', fills: { x: 'red' } }, [b]: { caption: 'Sun', fills: {} } };
  const err = await storyService.saveStory({ ...ids, patch: { illustrations } }).catch((e) => e);
  assert.equal(err.code, 'CONTENT_FLAGGED');
  assert.equal(err.details.story.id, ids.storyId);
  assert.equal(err.details.story.illustrations[a].caption, '');
  assert.deepEqual(err.details.story.illustrations[a].fills, { x: 'red' });
  assert.equal(err.details.story.illustrations[b].caption, 'Sun');
});

test('approve: passing approval clears an old safety note', async () => {
  const { process, storyService, ids } = await setup({ transcript: 'BAD words' });
  const drafted = await process();
  assert.equal(drafted.storyNotes.safety.where, 'transcript');
  const approved = await storyService.approveStoryDraft({ ...ids, scenes: drafted.scenes });
  assert.equal(approved.storyNotes.safety, null);
});

test('saveStory: approving through PUT clears an old safety note', async () => {
  const { process, storyService, ids } = await setup({ transcript: 'BAD words' });
  const drafted = await process();
  const approved = await storyService.saveStory({ ...ids, patch: { storyApproved: true, scenes: drafted.scenes } });
  assert.equal(approved.storyNotes.safety, null);
});

test('saveStory: a recording-only note is rechecked when the transcript changes', async () => {
  const { process, storyService, ids } = await setup({ transcript: 'BAD words' });
  const drafted = await process();
  const kept = await storyService.saveStory({ ...ids, patch: { transcript: ['still BAD words'] } });
  assert.equal(kept.storyNotes.safety.where, 'transcript');
  const fixed = await storyService.saveStory({ ...ids, patch: { transcript: ['kind words'] } });
  assert.equal(fixed.storyNotes.safety, null);
  assert.equal(drafted.scenes.length, 4);
});

test('saveStory: saving coloring with no changed words makes no check', async () => {
  const { approve, storyService, ids, safety } = await setup();
  const story = await approve();
  const [a] = story.scenes.map((s) => s.id);
  await storyService.saveStory({ ...ids, patch: { illustrations: { [a]: { caption: '', fills: { y: 'blue' } } } } });
  await storyService.saveStory({ ...ids, patch: { cover: { theme: 'sage' }, scenes: story.scenes } });
  assert.equal(safety.calls.length, 0);
});

test('saveStory: an old story without storyNotes saves as before', async () => {
  const { storyRepository, storyService, ids } = await setup();
  const story = await storyService.getStory(ids);
  await storyRepository.saveStory({ ...story, storyNotes: undefined });
  const saved = await storyService.saveStory({ ...ids, patch: { cover: { theme: 'sky' } } });
  assert.deepEqual(saved.cover, { theme: 'sky' });
});

test('revise: a flagged request to Toto never reaches the model', async () => {
  const { approve, storyService, ids } = await setup();
  const story = await approve();
  await assert.rejects(
    storyService.reviseScene({ ...ids, sceneId: story.scenes[0].id, request: 'make it BAD' }),
    flagged('request'),
  );
});

test('without contentSafety nothing is checked (older setups keep working)', async () => {
  const { process } = await setup({ transcript: 'BAD', overrides: { contentSafety: null } });
  const story = await process();
  assert.equal(story.storyNotes?.safety ?? null, null);
});
