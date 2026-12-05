import test from 'node:test';
import assert from 'node:assert/strict';

import {
  cloudflareChatUrl,
  createFallbackSceneDivider,
  createFallbackSceneReviser,
  createFallbackSpeechToText,
} from '../src/adapters/outbound/ai/aiFallbacks.js';
import { createCloudflareSpeechToText, CLOUDFLARE_SPEECH_MODEL } from '../src/adapters/outbound/ai/cloudflareSpeechToText.js';
import { createGroqSceneDivider } from '../src/adapters/outbound/ai/groqSceneDivider.js';
import { createGroqSceneReviser } from '../src/adapters/outbound/ai/groqSceneReviser.js';
import { createBackendContainer } from '../src/config/container.js';
import { appError } from '../src/domain/errors.js';
import { fakeFetch, fixture } from './helpers/aiAdapterTestUtils.js';

const quiet = () => {};
const audio = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3]); // webm header
const heard = { text: 'Yung lolo mo', words: [{ word: 'Yung', start: 0, end: 0.4 }] };
const works = (result) => ({ calls: [], async transcribe(...args) { this.calls.push(args); return result; } });
const fails = (message) => ({ calls: [], async transcribe(...args) { this.calls.push(args); throw new Error(message); } });

// ---- The chain: the main model first, backups only when it fails

test('fallback speech: the main model answers when it works and the backups are never called', async () => {
  const main = works(heard);
  const backup = works({ text: 'other', words: [] });
  const stt = createFallbackSpeechToText({ providers: [{ name: 'groq whisper-large-v3', port: main }, { name: 'backup', port: backup }], onFallback: quiet });

  assert.deepEqual(await stt.transcribe(audio, { fileName: 'a.webm' }), heard);
  assert.deepEqual(main.calls, [[audio, { fileName: 'a.webm' }]]);
  assert.equal(backup.calls.length, 0);
});

test('fallback speech: when the main model fails, the next one in line answers with the same audio', async () => {
  const seen = [];
  const second = works(heard);
  const third = works({ text: 'third', words: [] });
  const stt = createFallbackSpeechToText({
    providers: [
      { name: 'groq whisper-large-v3', port: fails('Speech-to-text failed: HTTP 503 - Service Unavailable') },
      { name: 'groq whisper-large-v3-turbo', port: second },
      { name: 'cloudflare whisper-large-v3-turbo', port: third },
    ],
    onFallback: (err, from, to) => seen.push([err.message, from, to]),
  });

  assert.deepEqual(await stt.transcribe(audio), heard);
  assert.deepEqual(second.calls, [[audio]]);
  assert.equal(third.calls.length, 0);
  assert.deepEqual(seen, [['Speech-to-text failed: HTTP 503 - Service Unavailable', 'groq whisper-large-v3', 'groq whisper-large-v3-turbo']]);
});

test('fallback speech: a problem with the recording itself is not retried on another model', async () => {
  const empty = appError(422, 'NO_SPEECH', 'The recording is empty.');
  const backup = works(heard);
  const stt = createFallbackSpeechToText({
    providers: [{ name: 'main', port: { transcribe: async () => { throw empty; } } }, { name: 'backup', port: backup }],
    onFallback: quiet,
  });

  await assert.rejects(stt.transcribe(audio), (err) => err === empty);
  assert.equal(backup.calls.length, 0);
});

test('fallback speech: when every model fails, the error names each one', async () => {
  const stt = createFallbackSpeechToText({
    providers: [{ name: 'groq v3', port: fails('Groq is down.') }, { name: 'cloudflare turbo', port: fails('Cloudflare timed out.') }],
    onFallback: quiet,
  });
  await assert.rejects(stt.transcribe(audio), /All speech-to-text models failed\. groq v3: Groq is down\. cloudflare turbo: Cloudflare timed out\./);
  assert.throws(() => createFallbackSpeechToText({ providers: [] }), /at least one/);
});

test('fallback story model: divide and revise move to the backup only when the main model fails', async () => {
  const story = { title: 'Ang Jeep', scenes: [] };
  const divider = createFallbackSceneDivider({
    providers: [
      { name: 'groq', port: { divide: async () => { throw new Error('Story understanding (scenes) failed: HTTP 500'); } } },
      { name: 'cloudflare', port: { divide: async (t) => ({ ...story, heard: t.text }) } },
    ],
    onFallback: quiet,
  });
  assert.deepEqual(await divider.divide(heard), { ...story, heard: 'Yung lolo mo' });

  // A story that is too short is the storyteller's to fix, not a model failure.
  const tooShort = appError(422, 'STORY_TOO_SHORT', 'The story is too short.');
  const backupCalls = [];
  const strict = createFallbackSceneDivider({
    providers: [
      { name: 'groq', port: { divide: async () => { throw tooShort; } } },
      { name: 'cloudflare', port: { divide: async () => backupCalls.push(1) } },
    ],
    onFallback: quiet,
  });
  await assert.rejects(strict.divide(heard), (err) => err === tooShort);
  assert.equal(backupCalls.length, 0);

  const reviser = createFallbackSceneReviser({
    providers: [
      { name: 'groq', port: { revise: async () => { throw new Error('fetch failed'); } } },
      { name: 'cloudflare', port: { revise: async ({ request }) => ({ text: request }) } },
    ],
    onFallback: quiet,
  });
  assert.deepEqual(await reviser.revise({ scene: {}, request: 'Lolo drives' }), { text: 'Lolo drives' });
});

// ---- Cloudflare adapters

test('Cloudflare speech: sends the audio as Tagalog and returns the text and word timings like Groq', async () => {
  const fetchImpl = fakeFetch({
    body: {
      success: true,
      result: {
        text: ' Yung lolo mo, sis ko. ',
        segments: [
          { start: 1.8, end: 3, words: [{ word: ' Yung', start: 1.84, end: 2.4 }, { word: ' lolo', start: 2.4, end: 2.7 }] },
          { start: 3, end: 4, words: [{ word: ' mo,', start: 2.7, end: 3.1 }] },
        ],
      },
    },
  });
  const stt = createCloudflareSpeechToText({ accountId: 'acct', token: 'tok', fetchImpl });

  const out = await stt.transcribe(audio);

  assert.deepEqual(out, {
    text: 'Yung lolo mo, sis ko.',
    words: [{ word: 'Yung', start: 1.84, end: 2.4 }, { word: 'lolo', start: 2.4, end: 2.7 }, { word: 'mo,', start: 2.7, end: 3.1 }],
  });
  const { url, init } = fetchImpl.calls[0];
  assert.equal(url, `https://api.cloudflare.com/client/v4/accounts/acct/ai/run/${CLOUDFLARE_SPEECH_MODEL}`);
  assert.equal(init.headers.Authorization, 'Bearer tok');
  const body = JSON.parse(init.body);
  assert.equal(body.audio, Buffer.from(audio).toString('base64'));
  assert.equal(body.language, 'tl');
  assert.equal(body.task, 'transcribe');
});

test('Cloudflare speech: empty audio and failed calls give clear errors', async () => {
  const stt = createCloudflareSpeechToText({
    accountId: 'acct',
    token: 'tok',
    fetchImpl: fakeFetch({ status: 413, body: { success: false, errors: [{ message: 'Request too large' }] } }),
  });
  await assert.rejects(stt.transcribe(new Uint8Array()), (err) => err.code === 'NO_SPEECH' && err.statusCode === 422);
  await assert.rejects(stt.transcribe(audio), /Speech-to-text \(Cloudflare\) failed: HTTP 413 - Request too large/);
  assert.throws(() => createCloudflareSpeechToText({ accountId: 'acct' }), /account ID and API token/);
});

test('Cloudflare story model: the same divider and reviser talk to Cloudflare when given its URL and model', async () => {
  const whisper = fixture('jeep.whisper-response.json');
  const jeep = fixture('jeep.understanding-responses.json');
  const reply = (content) => ({ body: { choices: [{ message: { content: JSON.stringify(content) } }] } });
  const fetchImpl = fakeFetch(reply(jeep.scenes), reply(jeep.understand), reply(jeep.words));
  const divider = createGroqSceneDivider({ apiKey: 'tok', url: cloudflareChatUrl('acct'), model: '@cf/openai/gpt-oss-120b', fetchImpl });

  const result = await divider.divide(whisper);

  assert.equal(result.title, 'Ang Jeep ni Isko');
  assert.equal(fetchImpl.calls.length, 3);
  for (const { url, init } of fetchImpl.calls) {
    assert.equal(url, 'https://api.cloudflare.com/client/v4/accounts/acct/ai/v1/chat/completions');
    assert.equal(init.headers.Authorization, 'Bearer tok');
    assert.equal(JSON.parse(init.body).model, '@cf/openai/gpt-oss-120b');
  }

  // Cloudflare's copy thinks longer than Groq's, so the backup gets more room; Groq keeps its limit.
  const roomy = fakeFetch(reply(jeep.scenes), reply(jeep.understand), reply(jeep.words));
  await createGroqSceneDivider({ apiKey: 'tok', url: cloudflareChatUrl('acct'), model: 'm', maxTokens: 8000, fetchImpl: roomy }).divide(whisper);
  assert.ok(roomy.calls.every(({ init }) => JSON.parse(init.body).max_completion_tokens === 8000));
  assert.ok(fetchImpl.calls.every(({ init }) => JSON.parse(init.body).max_completion_tokens === 4200));

  const reviseFetch = fakeFetch({ status: 500, body: { errors: [{ message: 'boom' }] } });
  const reviser = createGroqSceneReviser({ apiKey: 'tok', url: cloudflareChatUrl('acct'), model: '@cf/openai/gpt-oss-120b', maxTokens: 8000, fetchImpl: reviseFetch });
  await assert.rejects(reviser.revise({ scene: {}, request: 'x' }), /HTTP 500/);
  assert.equal(reviseFetch.calls[0].url, 'https://api.cloudflare.com/client/v4/accounts/acct/ai/v1/chat/completions');
  assert.equal(JSON.parse(reviseFetch.calls[0].init.body).max_completion_tokens, 8000);
});

// ---- Container: Groq stays first; Cloudflare is added only as a backup

test('container: Groq models stay first, and Cloudflare backups are added only with Cloudflare keys', () => {
  const config = (env) => createBackendContainer({ env: { STORAGE_MODE: 'memory', ...env } }).config;
  const all = { GROQ_API_KEY: 'g', CLOUDFLARE_ACCOUNT_ID: 'a', CLOUDFLARE_API_TOKEN: 't' };

  assert.equal(config(all).speech, 'groq whisper-large-v3 > groq whisper-large-v3-turbo > cloudflare whisper-large-v3-turbo');
  assert.equal(config(all).storyModel, 'groq gpt-oss-120b > cloudflare gpt-oss-120b');
  assert.equal(config({ GROQ_API_KEY: 'g' }).speech, 'groq whisper-large-v3 > groq whisper-large-v3-turbo');
  assert.equal(config({ GROQ_API_KEY: 'g' }).storyModel, 'groq gpt-oss-120b');
  // Without Groq nothing changes: the fakes stay, even with Cloudflare keys.
  assert.equal(config({ CLOUDFLARE_ACCOUNT_ID: 'a', CLOUDFLARE_API_TOKEN: 't' }).speech, 'fake');
  assert.equal(config({}).storyModel, 'fake');
});
