/**
 * SpeechToText adapter: Whisper Large v3 on Groq.
 *
 *   transcribe(audioBytes, { fileName? }) -> { text, words: [{ word, start, end }] }
 *
 * Pure data/bytes: no storage or database access. The API key is passed in.
 * `fileName` is optional. Without it the audio format is detected from the bytes,
 * because Groq needs a file name with the right extension.
 */

import { appError } from '../../../domain/errors.js';

const GROQ_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
export const SPEECH_TO_TEXT_MODEL = 'whisper-large-v3';

// Extension from the first bytes of common recording formats, or null.
export function detectAudioExtension(bytes) {
  const b = bytes;
  const ascii = (from, to) => String.fromCharCode(...b.subarray(from, to));
  if (b.length >= 12 && ascii(4, 8) === 'ftyp') return 'm4a';
  if (b.length >= 4 && ascii(0, 4) === 'RIFF') return 'wav';
  if (b.length >= 4 && ascii(0, 4) === 'OggS') return 'ogg';
  if (b.length >= 4 && ascii(0, 4) === 'fLaC') return 'flac';
  if (b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'webm';
  if (b.length >= 3 && (ascii(0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0))) return 'mp3';
  return null;
}

async function errorMessage(res) {
  const body = await res.text();
  try {
    return JSON.parse(body).error?.message ?? body;
  } catch {
    return body;
  }
}

export function createGroqSpeechToText({ apiKey, model = SPEECH_TO_TEXT_MODEL, language = 'tl', fetchImpl = fetch } = {}) {
  if (!apiKey) throw new Error('createGroqSpeechToText needs a Groq API key.');

  return {
    async transcribe(audioBytes, { fileName } = {}) {
      if (!audioBytes || audioBytes.byteLength === 0) {
        throw appError(422, 'NO_SPEECH', 'The recording is empty: SpeechToText received empty audio bytes.');
      }
      const ext = detectAudioExtension(audioBytes);
      const name = fileName ?? (ext ? `recording.${ext}` : null);
      if (!name) throw new Error('Unknown audio format. Pass { fileName } with the right extension.');

      const form = new FormData();
      form.append('file', new Blob([audioBytes]), name); // Groq free tier: max 25 MB
      form.append('model', model);
      form.append('language', language); // Tagalog
      form.append('response_format', 'verbose_json');
      form.append('timestamp_granularities[]', 'word');

      const res = await fetchImpl(GROQ_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}` },
        body: form,
      });
      if (!res.ok) throw new Error(`Speech-to-text failed: HTTP ${res.status} - ${await errorMessage(res)}`);

      const data = await res.json();
      const words = Array.isArray(data.words)
        ? data.words.map(({ word, start, end }) => ({ word, start, end }))
        : [];
      return { text: String(data.text ?? '').trim(), words };
    },
  };
}
