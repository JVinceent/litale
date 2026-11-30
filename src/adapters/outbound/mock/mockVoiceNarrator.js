/**
 * Fake VoiceNarratorPort adapter.
 * Returning nulls lets useReadAloud / ListenPanel fall back to browser speechSynthesis.
 */
export function createMockVoiceNarrator() {
  return {
    async synthesizeVoice() {
      return { audioUrl: null, wordTimings: null };
    },
  };
}
