import test from 'node:test';
import assert from 'node:assert/strict';

import { createGroqSpeechToText, detectAudioExtension } from '../src/adapters/outbound/doria/groqSpeechToText.js';
import { fakeFetch, fixture } from './helpers/aiAdapterTestUtils.js';

const whisper = fixture('jeep.whisper-response.json');
const M4A = new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20]); // "....ftypM4A "

test('SpeechToText: sends Whisper Large v3 request and returns { text, words }', async () => {
  const fetchImpl = fakeFetch({ body: { ...whisper, segments: [], task: 'transcribe' } });
  const stt = createGroqSpeechToText({ apiKey: 'test-key', fetchImpl });

  const result = await stt.transcribe(M4A);

  assert.equal(result.text, whisper.text.trim());
  assert.deepEqual(result.words, whisper.words);
  assert.deepEqual(Object.keys(result).sort(), ['text', 'words']);

  const { url, init } = fetchImpl.calls[0];
  assert.match(url, /\/audio\/transcriptions$/);
  assert.equal(init.headers.Authorization, 'Bearer test-key');
  assert.equal(init.body.get('model'), 'whisper-large-v3');
  assert.equal(init.body.get('language'), 'tl');
  assert.equal(init.body.get('response_format'), 'verbose_json');
  assert.equal(init.body.get('timestamp_granularities[]'), 'word');
  assert.equal(init.body.get('file').name, 'recording.m4a');
});

test('SpeechToText: detects formats, rejects empty or unknown audio, reports HTTP errors', async () => {
  assert.equal(detectAudioExtension(M4A), 'm4a');
  assert.equal(detectAudioExtension(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3])), 'webm');
  assert.equal(detectAudioExtension(new TextEncoder().encode('RIFF....WAVE')), 'wav');
  assert.equal(detectAudioExtension(new TextEncoder().encode('ID3....')), 'mp3');
  assert.equal(detectAudioExtension(new Uint8Array([1, 2, 3, 4])), null);

  const stt = createGroqSpeechToText({
    apiKey: 'k',
    fetchImpl: fakeFetch({ status: 401, body: { error: { message: 'Invalid API Key' } } }),
  });
  await assert.rejects(stt.transcribe(new Uint8Array()), /empty audio/);
  await assert.rejects(stt.transcribe(new Uint8Array([1, 2, 3, 4])), /Unknown audio format/);
  await assert.rejects(stt.transcribe(M4A), /HTTP 401 - Invalid API Key/);
  assert.throws(() => createGroqSpeechToText({}), /API key/);
});
