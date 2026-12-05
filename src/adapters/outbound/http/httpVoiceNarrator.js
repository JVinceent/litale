/**
 * REST HTTP VoiceNarratorPort adapter.
 * Calls POST /api/narrate on Litale's backend (Edge Neural TTS) and returns
 * `{ audioUrl, wordTimings }` for useReadAloud / ListenPanel.
 */
export function createHttpVoiceNarrator(httpClient) {
  return {
    async synthesizeVoice({ text, language = 'en', voiceId = null }) {
      const cleanText = String(text ?? '').trim();
      if (!cleanText) return { audioUrl: null, wordTimings: null };

      const data = await httpClient.postJson('/api/narrate', {
        text: cleanText,
        language,
        voiceId,
      });

      return {
        audioUrl: data?.audioUrl ?? null,
        wordTimings: Array.isArray(data?.wordTimings) ? data.wordTimings : null,
      };
    },
  };
}
