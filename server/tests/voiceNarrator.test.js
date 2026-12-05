import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createBackendContainer } from '../src/config/container.js';
import { createApp } from '../src/adapters/inbound/http/createApp.js';
import {
  createEdgeVoiceNarrator,
  DEFAULT_EDGE_VOICE_EN,
  DEFAULT_EDGE_VOICE_TL,
  detectTagalogText,
  escapeSsml,
  parseWordTimings,
  pickEdgeVoice,
} from '../src/adapters/outbound/ai/edgeVoiceNarrator.js';

test('edgeVoiceNarrator helpers: picks Filipino/English voices, escapes SSML, parses WordBoundary timings', () => {
  assert.equal(detectTagalogText('Noong bata pa ako sa Batangas, umaakyat kami sa puno ng mangga.'), true);
  assert.equal(detectTagalogText('Every morning we climbed the big mango tree behind the house.'), false);

  assert.equal(pickEdgeVoice({ text: 'Hello world', language: 'en' }), DEFAULT_EDGE_VOICE_EN);
  assert.equal(pickEdgeVoice({ text: 'Hello world', language: 'tl' }), DEFAULT_EDGE_VOICE_TL);
  assert.equal(
    pickEdgeVoice({ text: 'Noong bata pa ako, mahal ko ang puno ng mangga.', language: 'en' }),
    DEFAULT_EDGE_VOICE_TL,
  );
  assert.equal(
    pickEdgeVoice({ text: 'Hello', language: 'en', voiceId: 'fil-PH-AngeloNeural' }),
    'fil-PH-AngeloNeural',
  );

  assert.equal(escapeSsml('Lola & Lolo said "Hi!" <3'), 'Lola &amp; Lolo said &quot;Hi!&quot; &lt;3');

  const timings = parseWordTimings([
    JSON.stringify({
      Metadata: [
        { Type: 'WordBoundary', Data: { Offset: 1000000, Duration: 2500000, text: { Text: 'Once' } } },
        { Type: 'WordBoundary', Data: { Offset: 4000000, Duration: 3000000, text: { Text: 'upon' } } },
      ],
    }),
  ]);
  assert.deepEqual(timings, [
    { word: 'Once', startMs: 100, endMs: 350 },
    { word: 'upon', startMs: 400, endMs: 700 },
  ]);
});

test('createEdgeVoiceNarrator: synthesizes via client, caches repeat calls, and closes socket', async () => {
  let clientCalls = 0;
  let closedCount = 0;

  const fakeCreateClient = () => {
    clientCalls += 1;
    let voiceUsed = null;
    return {
      async setMetadata(voice) {
        voiceUsed = voice;
      },
      toStream() {
        const audioStream = Readable.from([Buffer.from('ID3fake-mp3-bytes')]);
        const metadataStream = Readable.from([
          JSON.stringify({
            Metadata: [
              { Type: 'WordBoundary', Data: { Offset: 500000, Duration: 1500000, text: { Text: 'Lola' } } },
            ],
          }),
        ]);
        return { audioStream, metadataStream, voiceUsed };
      },
      close() {
        closedCount += 1;
      },
    };
  };

  const narrator = createEdgeVoiceNarrator({ createClient: fakeCreateClient });
  const first = await narrator.synthesize({ text: 'Lola smiled.', language: 'en' });
  assert.equal(first.mimeType, 'audio/mpeg');
  assert.equal(first.voice, DEFAULT_EDGE_VOICE_EN);
  assert.equal(first.wordTimings.length, 1);
  assert.equal(clientCalls, 1);
  assert.equal(closedCount, 1);

  // Repeat call hits LRU cache
  const second = await narrator.synthesize({ text: 'Lola smiled.', language: 'en' });
  assert.equal(second.audioBytes, first.audioBytes);
  assert.equal(clientCalls, 1);
});

test('POST /api/narrate: returns base64 data audioUrl + wordTimings and rejects empty text', async () => {
  const container = createBackendContainer({
    env: { STORAGE_MODE: 'memory', TTS_MODE: 'fake' },
    overrides: {
      voiceNarrator: {
        async synthesize({ text }) {
          return {
            audioBytes: new TextEncoder().encode(`mp3:${text}`),
            mimeType: 'audio/mpeg',
            wordTimings: [{ word: 'Hello', startMs: 0, endMs: 300 }],
          };
        },
      },
    },
  });
  const app = createApp(container);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const bad = await fetch(`${base}/api/narrate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: '   ' }),
    });
    assert.equal(bad.status, 400);

    const ok = await fetch(`${base}/api/narrate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Hello Lola!', language: 'en' }),
    });
    assert.equal(ok.status, 200);
    const data = await ok.json();
    assert.match(data.audioUrl, /^data:audio\/mpeg;base64,/);
    assert.deepEqual(data.wordTimings, [{ word: 'Hello', startMs: 0, endMs: 300 }]);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
