import test from 'node:test';
import assert from 'node:assert/strict';
import { createAutosaver } from '../src/hooks/autosaver.js';
import { createAppServices } from '../src/config/container.js';

// A fake clock: timers run only when the test says so.
function fakeClock() {
  let next = 1;
  const timers = new Map();
  return {
    setTimer: (fn) => { const id = next++; timers.set(id, fn); return id; },
    clearTimer: (id) => timers.delete(id),
    runAll: () => { const fns = [...timers.values()]; timers.clear(); fns.forEach((fn) => fn()); },
    pending: () => timers.size,
  };
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test('autosaver: waits until changes stop, then saves only the newest value', async () => {
  const clock = fakeClock();
  const saved = [];
  const statuses = [];
  const saver = createAutosaver({ save: async (v) => saved.push(v), onStatus: (s) => statuses.push(s), ...clock });

  saver.change('a');
  saver.change('b');
  saver.change('c');
  assert.equal(clock.pending(), 1, 'one timer, restarted on each change');
  assert.deepEqual(saved, []);

  clock.runAll();
  await tick();
  assert.deepEqual(saved, ['c']);
  assert.deepEqual(statuses, ['saving', 'saved']);
});

test('autosaver: one save at a time; a change during a save is saved right after it', async () => {
  const clock = fakeClock();
  const saved = [];
  let release;
  const saver = createAutosaver({
    save: (v) => { saved.push(v); return saved.length === 1 ? new Promise((r) => { release = r; }) : Promise.resolve(); },
    ...clock,
  });

  saver.change('first');
  clock.runAll();
  await tick();
  saver.change('second');
  const done = saver.flush(); // like pressing Done: waits for everything
  await tick();
  assert.deepEqual(saved, ['first'], 'the second save waits for the first');
  release();
  await done;
  assert.deepEqual(saved, ['first', 'second']);
});

test('autosaver: a failed save says so and is tried again on the next change', async () => {
  const clock = fakeClock();
  const statuses = [];
  let fail = true;
  const saver = createAutosaver({
    save: async () => { if (fail) throw new Error('offline'); },
    onStatus: (s) => statuses.push(s),
    ...clock,
  });
  saver.change(1);
  await saver.flush();
  assert.deepEqual(statuses, ['saving', 'error']);
  fail = false;
  saver.change(2);
  await saver.flush();
  assert.deepEqual(statuses.slice(-2), ['saving', 'saved']);
});

test('saveColoringProgress: keeps the coloring without finishing the book', async () => {
  const { storyUseCases } = createAppServices({ env: { VITE_API_MODE: 'mock' } });
  const recorded = await storyUseCases.recordStory({ familyId: 'fam-1', durationSeconds: 5, narratorName: 'Lola' });

  const saved = await storyUseCases.saveColoringProgress({
    story: recorded,
    illustrations: { sun: { fills: { sky: '#7cc4f2' } } },
  });
  assert.deepEqual(saved.illustrations, { sun: { fills: { sky: '#7cc4f2' } } });
  assert.equal(saved.status, recorded.status, 'the book is not marked as finished');

  assert.equal(await storyUseCases.saveColoringProgress({ story: null, illustrations: {} }), null);
});
