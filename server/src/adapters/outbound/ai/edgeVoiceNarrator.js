import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

export const DEFAULT_EDGE_VOICE_EN = 'en-PH-RosaNeural';
export const DEFAULT_EDGE_VOICE_TL = 'fil-PH-BlessicaNeural';
export const DEFAULT_EDGE_RATE = '-10%';

const TAGALOG_MARKERS =
  /\b(ang|mga|ng|sa|ako|kami|tayo|siya|sila|niya|namin|natin|noong|tuwing|tapos|pero|dahil|kasi|para|dito|doon|bahay|puno|mangga|lola|lolo|nanay|tatay|inay|itay|bata|umaga|gabi|araw|tawa|sabi|ni)\b/gi;

/** Lightweight check for Tagalog/Taglish text when `language` wasn't explicitly set to 'tl'. */
export function detectTagalogText(text) {
  const matches = String(text ?? '').match(TAGALOG_MARKERS);
  return (matches?.length ?? 0) >= 2;
}

/** Escape plain text before embedding inside msedge-tts's SSML template. */
export function escapeSsml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/** Select the best Edge Neural voice for the requested language / text. */
export function pickEdgeVoice({
  text = '',
  language = 'en',
  voiceId = null,
  voiceEn = DEFAULT_EDGE_VOICE_EN,
  voiceTl = DEFAULT_EDGE_VOICE_TL,
} = {}) {
  if (voiceId && /^[a-z]{2,3}-[A-Z]{2}-[A-Za-z0-9]+Neural$/.test(voiceId)) {
    return voiceId;
  }
  if (language === 'tl' || detectTagalogText(text)) {
    return voiceTl;
  }
  return voiceEn;
}

/**
 * Parses JSON metadata chunks emitted by msedge-tts `metadataStream`
 * into `[{ word, startMs, endMs }]` for frontend word-by-word highlighting.
 */
export function parseWordTimings(rawChunks = []) {
  const timings = [];
  for (const chunk of rawChunks) {
    const raw = Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk ?? '');
    if (!raw.trim()) continue;
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      continue;
    }
    const items = Array.isArray(parsed?.Metadata) ? parsed.Metadata : [parsed];
    for (const item of items) {
      if (item?.Type !== 'WordBoundary') continue;
      const word = item?.Data?.text?.Text ?? item?.Data?.Text ?? '';
      const offsetTicks = Number(item?.Data?.Offset ?? 0);
      const durationTicks = Number(item?.Data?.Duration ?? 0);
      if (!word) continue;
      const startMs = Math.round(offsetTicks / 10000);
      const endMs = Math.round((offsetTicks + durationTicks) / 10000);
      timings.push({ word, startMs, endMs });
    }
  }
  return timings;
}

/**
 * Fallback proportional word timings if Edge omits word boundaries on a phrase,
 * so the frontend audio player still highlights every word smoothly.
 */
export function estimateWordTimings(text, totalMs = null) {
  const words = String(text ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return [];
  const weights = words.map((w) => Math.max(2, w.length));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const duration = totalMs ?? Math.max(1200, words.length * 420);
  let cursor = 0;
  return words.map((word, idx) => {
    const slice = Math.round((weights[idx] / totalWeight) * duration);
    const entry = { word, startMs: cursor, endMs: cursor + slice };
    cursor += slice;
    return entry;
  });
}

function collectStream(stream) {
  return new Promise((resolve, reject) => {
    if (!stream) return resolve([]);
    const chunks = [];
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('end', () => resolve(chunks));
    stream.on('error', reject);
  });
}

/**
 * Microsoft Edge Neural TTS adapter implementing `voiceNarrator` port.
 * Uses native Filipino (`fil-PH-BlessicaNeural`) & Philippine English (`en-PH-RosaNeural`)
 * neural voices with word boundary timings and an in-memory LRU cache.
 */
export function createEdgeVoiceNarrator({
  voiceEn = DEFAULT_EDGE_VOICE_EN,
  voiceTl = DEFAULT_EDGE_VOICE_TL,
  rate = DEFAULT_EDGE_RATE,
  timeoutMs = 12000,
  maxCacheEntries = 50,
  createClient = () => new MsEdgeTTS({ connectionTimeoutMs: timeoutMs, synthesisTimeoutMs: timeoutMs }),
} = {}) {
  const cache = new Map();

  const remember = (key, value) => {
    if (cache.has(key)) cache.delete(key);
    cache.set(key, value);
    if (cache.size > maxCacheEntries) {
      const oldest = cache.keys().next().value;
      cache.delete(oldest);
    }
  };

  return {
    async synthesize({ text, language = 'en', voiceId = null }) {
      const voice = pickEdgeVoice({ text, language, voiceId, voiceEn, voiceTl });
      const cacheKey = `${voice}|${rate}|${text}`;
      if (cache.has(cacheKey)) {
        const hit = cache.get(cacheKey);
        remember(cacheKey, hit);
        return hit;
      }

      const tts = createClient();
      try {
        await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3, {
          wordBoundaryEnabled: true,
        });
        const { audioStream, metadataStream } = tts.toStream(escapeSsml(text), { rate });
        // Note: msedge-tts only ends `audioStream` on `turn.end` (not `metadataStream`),
        // so collect metadata chunks passively while awaiting `audioStream` completion.
        const metaChunks = [];
        metadataStream?.on('data', (chunk) => metaChunks.push(chunk));
        metadataStream?.on('error', () => {});
        const audioChunks = await collectStream(audioStream);

        const audioBytes = new Uint8Array(Buffer.concat(audioChunks.map((c) => Buffer.from(c))));
        if (!audioBytes.byteLength) {
          throw new Error('Edge TTS returned empty audio.');
        }

        const parsedTimings = parseWordTimings(metaChunks);
        const wordTimings = parsedTimings.length ? parsedTimings : estimateWordTimings(text);

        const result = {
          audioBytes,
          mimeType: 'audio/mpeg',
          wordTimings,
          voice,
        };
        remember(cacheKey, result);
        return result;
      } finally {
        try {
          tts.close?.();
        } catch {
          // Ignore socket close errors.
        }
      }
    },
  };
}
