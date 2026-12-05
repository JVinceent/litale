/**
 * SpeechToText adapter: Whisper large v3 turbo on Cloudflare Workers AI. A backup for Groq only.
 *
 *   transcribe(audioBytes) -> { text, words: [{ word, start, end }] }   (same shape as Groq's)
 *
 * Tested on the jeep story: it works in Tagalog with word timings, but makes more mistakes
 * than Groq's whisper-large-v3 and is slower, so it is never the first choice.
 * Pure data/bytes: no storage or database access. The account ID and token are passed in.
 * Request format: https://developers.cloudflare.com/workers-ai/models/whisper-large-v3-turbo/
 */
import { appError } from '../../../domain/errors.js';

export const CLOUDFLARE_SPEECH_MODEL = '@cf/openai/whisper-large-v3-turbo';

export function createCloudflareSpeechToText({ accountId, token, model = CLOUDFLARE_SPEECH_MODEL, language = 'tl', fetchImpl = fetch } = {}) {
  if (!accountId || !token) throw new Error('createCloudflareSpeechToText needs a Cloudflare account ID and API token.');

  return {
    async transcribe(audioBytes) {
      if (!audioBytes || audioBytes.byteLength === 0) {
        throw appError(422, 'NO_SPEECH', 'The recording is empty: SpeechToText received empty audio bytes.');
      }
      const res = await fetchImpl(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        // vad_filter skips the silent parts, where Whisper tends to invent words.
        body: JSON.stringify({ audio: Buffer.from(audioBytes).toString('base64'), language, task: 'transcribe', vad_filter: true }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.result) {
        const reason = data?.errors?.map((e) => e.message).join('; ') || res.statusText;
        throw new Error(`Speech-to-text (Cloudflare) failed: HTTP ${res.status} - ${reason}`);
      }
      const words = (data.result.segments ?? [])
        .flatMap((segment) => segment.words ?? [])
        .map(({ word, start, end }) => ({ word: String(word).trim(), start, end }))
        .filter((w) => w.word);
      return { text: String(data.result.text ?? '').trim(), words };
    },
  };
}
