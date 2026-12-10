// Long enough for the server to wait out the scene model's "too many requests" replies, and for
// the slower Cloudflare backups when Groq is down (about 2.5 minutes on the jeep test story).
const PROCESS_TIMEOUT_MS = 300_000;

const NO_STORY = 'Record a story first.';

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

  return {
    speechToText: {
      async transcribe({ storyId, preset = null }) {
        // Never make up a sample story here: it could be saved into the family's library.
        if (!storyId) throw new Error(NO_STORY);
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
      async divideIntoScenes({ storyId }) {
        const story = processedCache.get(storyId);
        if (!story) throw new Error(NO_STORY);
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
