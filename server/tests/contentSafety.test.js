import test from 'node:test';
import assert from 'node:assert/strict';

import { createContentSafety } from '../src/adapters/outbound/ai/openaiContentSafety.js';
import { createBackendContainer } from '../src/config/container.js';

const quietLogger = () => {
  const warnings = [];
  return { warnings, warn: (...args) => warnings.push(args.join(' ')) };
};

// A fake OpenAI moderation endpoint: one result per input, scores from `scoresFor(text)`.
function fakeOpenAi(scoresFor = () => ({})) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, body, auth: init.headers.Authorization });
    return {
      ok: true,
      status: 200,
      json: async () => ({ results: body.input.map((text) => ({ category_scores: scoresFor(text) })) }),
    };
  };
  return { calls, fetchImpl };
}

const part = (where, text) => ({ where, text });

test('safety: a list hit flags right away, without calling OpenAI', async () => {
  const api = fakeOpenAi();
  const safety = createContentSafety({ moderationKey: 'k', fetchImpl: api.fetchImpl, logger: quietLogger() });
  const verdict = await safety.check({
    parts: [part('scene:1', 'Umakyat kami sa puno.'), part('scene:2', 'papatayin ko si Pepito gamit ang kutsilyo')],
  });
  assert.deepEqual(verdict, { flagged: true, category: 'violence', where: 'scene:2' });
  assert.equal(api.calls.length, 0);
});

test('safety: without a key only the list runs', async () => {
  const api = fakeOpenAi(() => ({ 'violence/graphic': 0.99 }));
  const safety = createContentSafety({ moderationKey: null, fetchImpl: api.fetchImpl, logger: quietLogger() });
  assert.deepEqual(await safety.check({ parts: [part('title', 'A gory tale')] }), { flagged: false });
  assert.equal(api.calls.length, 0);
});

test('safety: OpenAI flags only severe scores, and ignores self-harm', async () => {
  const scores = {
    graphic: { 'violence/graphic': 0.85 },
    mild: { violence: 0.6 },
    selfHarm: { 'self-harm/intent': 0.99 },
    minors: { 'sexual/minors': 0.31 },
    threat: { 'harassment/threatening': 0.9 },
    hate: { 'hate/threatening': 0.81 },
  };
  const api = fakeOpenAi((text) => scores[text] ?? {});
  const safety = createContentSafety({ moderationKey: 'k', fetchImpl: api.fetchImpl, logger: quietLogger() });
  const one = (text) => safety.check({ parts: [part('scene:1', text)] });

  assert.deepEqual(await one('graphic'), { flagged: true, category: 'violence', where: 'scene:1' });
  assert.deepEqual(await one('mild'), { flagged: false });
  assert.deepEqual(await one('selfHarm'), { flagged: false });
  assert.deepEqual(await one('minors'), { flagged: true, category: 'sexual', where: 'scene:1' });
  assert.deepEqual(await one('threat'), { flagged: true, category: 'violence', where: 'scene:1' });
  assert.deepEqual(await one('hate'), { flagged: true, category: 'hate', where: 'scene:1' });
  assert.equal(api.calls[0].url, 'https://api.openai.com/v1/moderations');
  assert.equal(api.calls[0].body.model, 'omni-moderation-latest');
  assert.equal(api.calls[0].auth, 'Bearer k');
});

test('safety: all parts go in one request; "where" is the part with the highest severe score', async () => {
  const api = fakeOpenAi((text) => (text === 'b' ? { sexual: 0.85 } : text === 'c' ? { sexual: 0.95 } : {}));
  const safety = createContentSafety({ moderationKey: 'k', fetchImpl: api.fetchImpl, logger: quietLogger() });
  const verdict = await safety.check({ parts: [part('title', 'a'), part('scene:1', 'b'), part('scene:2', 'c')] });
  assert.deepEqual(verdict, { flagged: true, category: 'sexual', where: 'scene:2' });
  assert.equal(api.calls.length, 1);
  assert.deepEqual(api.calls[0].body.input, ['a', 'b', 'c']);
});

test('safety: OpenAI errors, 429s and timeouts never block, and the log has no story text', async () => {
  const failures = [
    async () => { throw new Error('network down'); },
    async () => ({ ok: false, status: 429, json: async () => ({}) }),
    () => new Promise(() => {}), // never answers
  ];
  for (const fetchImpl of failures) {
    const logger = quietLogger();
    const safety = createContentSafety({ moderationKey: 'k', fetchImpl, timeoutMs: 20, logger });
    assert.deepEqual(await safety.check({ parts: [part('scene:1', 'Secret family words')] }), { flagged: false });
    assert.equal(logger.warnings.length, 1);
    assert.match(logger.warnings[0], /openai unavailable/);
    assert.doesNotMatch(logger.warnings[0], /Secret family words/);
  }
});

test('safety: blank parts are skipped without a request', async () => {
  const api = fakeOpenAi();
  const safety = createContentSafety({ moderationKey: 'k', fetchImpl: api.fetchImpl, logger: quietLogger() });
  assert.deepEqual(await safety.check({ parts: [part('title', '  '), part('scene:1', '')] }), { flagged: false });
  assert.deepEqual(await safety.check({ parts: [] }), { flagged: false });
  assert.equal(api.calls.length, 0);
});

test('safety: the same text is checked with OpenAI once; failed answers are not remembered', async () => {
  const api = fakeOpenAi((text) => (text === 'bad' ? { 'violence/graphic': 0.9 } : {}));
  const safety = createContentSafety({ moderationKey: 'k', fetchImpl: api.fetchImpl, logger: quietLogger() });
  await safety.check({ parts: [part('scene:1', 'Lola sang.'), part('scene:2', 'bad')] });
  const again = await safety.check({ parts: [part('scene:3', 'Lola sang.'), part('scene:4', 'bad')] });
  assert.equal(api.calls.length, 1);
  assert.deepEqual(again, { flagged: true, category: 'violence', where: 'scene:4' });

  // Only the new text is sent.
  await safety.check({ parts: [part('scene:1', 'Lola sang.'), part('scene:2', 'Lolo danced.')] });
  assert.deepEqual(api.calls[1].body.input, ['Lolo danced.']);

  let down = true;
  const flaky = async (url, init) => (down ? Promise.reject(new Error('down')) : api.fetchImpl(url, init));
  const retrying = createContentSafety({ moderationKey: 'k', fetchImpl: flaky, logger: quietLogger() });
  await retrying.check({ parts: [part('scene:1', 'bad')] });
  down = false;
  assert.deepEqual(await retrying.check({ parts: [part('scene:1', 'bad')] }), { flagged: true, category: 'violence', where: 'scene:1' });
});

test('container: only OPENAI_MODERATION_KEY turns on OpenAI (not OPENAI_API_KEY)', () => {
  const listOnly = createBackendContainer({ env: { STORAGE_MODE: 'memory' } });
  assert.equal(listOnly.config.safety, 'list');
  const picturesKey = createBackendContainer({ env: { STORAGE_MODE: 'memory', OPENAI_API_KEY: 'k' } });
  assert.equal(picturesKey.config.safety, 'list');
  const withKey = createBackendContainer({ env: { STORAGE_MODE: 'memory', OPENAI_MODERATION_KEY: 'k' } });
  assert.equal(withKey.config.safety, 'list+openai');
});
