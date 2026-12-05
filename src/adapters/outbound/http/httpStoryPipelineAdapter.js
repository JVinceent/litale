import { createFakeSceneDivider, createFakeSpeechToText } from '../fake/fakeAiAdapters.js';

// Long enough for the server to wait out the scene model's "too many requests" replies, and for
// the slower Cloudflare backups when Groq is down (about 2.5 minutes on the jeep test story).
const PROCESS_TIMEOUT_MS = 300_000;

/**
 * HTTP adapters for SpeechToText + SceneDivider backed by `POST /api/stories/:id/process`.
 *
 * The backend executes SpeechToText -> SceneDivider atomically on the server
 * (keeping GROQ_API_KEY strictly server-side). `transcribe()` triggers `/process`
 * once and caches the returned scenes so the immediate `divideIntoScenes()` call
 * reuses the same server response without a duplicate request.
 */
export function createHttpStoryPipelineAdapters(httpClient) {
  const processedCache = new Map();
  const fakeStt = createFakeSpeechToText({ delayMs: 200 });
  const fakeDivider = createFakeSceneDivider({ delayMs: 200 });

  return {
    speechToText: {
      async transcribe({ storyId, audioUrl, preset = null }) {
        if (!storyId) {
          // User navigated straight to Review without recording first
          return fakeStt.transcribe({ storyId, audioUrl, preset });
        }
        const story = await httpClient.postJson(
          `/api/stories/${encodeURIComponent(storyId)}/process`,
          // "Try a demo story": the server skips speech-to-text and the story model.
          preset ? { preset } : {},
          { signal: AbortSignal.timeout(PROCESS_TIMEOUT_MS) },
        );
        processedCache.set(storyId, story);

        if (story.transcriptData?.text) return story.transcriptData;
        const text = Array.isArray(story.transcript)
          ? story.transcript.join('\n\n')
          : String(story.transcript ?? '');
        return {
          text,
          words: story.word_timings ?? [],
        };
      },
    },

    sceneDivider: {
      async divideIntoScenes({ storyId, transcript, narratorName, preset = null }) {
        if (!storyId || !processedCache.has(storyId)) {
          return fakeDivider.divideIntoScenes({ storyId, transcript, narratorName, preset });
        }
        const story = processedCache.get(storyId);
        processedCache.delete(storyId);
        return {
          title: story.title,
          scenes: story.scenes ?? [],
          storyCharacters: story.storyCharacters ?? [],
          storyNotes: story.storyNotes ?? null,
        };
      },
    },
  };
}
