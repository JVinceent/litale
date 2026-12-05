import { assertPort } from '../domain/ports.js';

const MAX_TEXT_LENGTH = 2000;

const badRequest = (message) => Object.assign(new Error(message), { statusCode: 400 });

/**
 * Application Service for story narration (TTS).
 * Depends ONLY on the `voiceNarrator` outbound port.
 */
export function createNarrationService({ voiceNarrator }) {
  assertPort('voiceNarrator', voiceNarrator);

  return {
    async narrate({ text, language = 'en', voiceId = null }) {
      const cleanText = String(text ?? '').trim();
      if (!cleanText) throw badRequest('Text is required for narration.');
      if (cleanText.length > MAX_TEXT_LENGTH) {
        throw badRequest(`Narration text is too long (max ${MAX_TEXT_LENGTH} characters).`);
      }

      const result = await voiceNarrator.synthesize({
        text: cleanText,
        language: language === 'tl' ? 'tl' : 'en',
        voiceId: voiceId ? String(voiceId).trim() : null,
      });

      if (!result?.audioBytes || result.audioBytes.byteLength === 0) {
        return { audioUrl: null, wordTimings: null };
      }

      const mimeType = result.mimeType || 'audio/mpeg';
      const base64 = Buffer.from(result.audioBytes).toString('base64');
      return {
        audioUrl: `data:${mimeType};base64,${base64}`,
        wordTimings: Array.isArray(result.wordTimings) ? result.wordTimings : null,
      };
    },
  };
}
