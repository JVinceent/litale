/**
 * Backup chains for the text and speech models: the main model always goes first, and the next
 * one in line is asked only when the one before it fails (outage, rate limit, model removed).
 *
 *   createFallbackSpeechToText({ providers: [{ name, port }], onFallback? }) -> { transcribe }
 *   createFallbackSceneDivider({ providers, onFallback? })                  -> { divide }
 *   createFallbackSceneReviser({ providers, onFallback? })                  -> { revise }
 *
 * A problem with the family's input (an appError with a 4xx status, such as an empty recording
 * or a story that is too short) is thrown straight away: another model would not fix it.
 */

/** Cloudflare Workers AI's OpenAI-style chat endpoint, used for gpt-oss-120b as a backup. */
export const cloudflareChatUrl = (accountId) => `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1/chat/completions`;

const isInputProblem = (err) => err?.statusCode >= 400 && err.statusCode < 500;

const warn = (err, from, to) => console.warn(`AI model "${from}" failed, trying "${to}": ${err.message}`);

function chain(providers, method, label, onFallback = warn) {
  if (!providers?.length) throw new Error(`The ${label} backup chain needs at least one model.`);
  return async (...args) => {
    const failures = [];
    for (let i = 0; i < providers.length; i += 1) {
      const { name, port } = providers[i];
      try {
        return await port[method](...args);
      } catch (err) {
        if (isInputProblem(err)) throw err;
        failures.push(`${name}: ${err.message}`);
        if (i + 1 < providers.length) onFallback(err, name, providers[i + 1].name);
      }
    }
    throw new Error(`All ${label} models failed. ${failures.join(' ')}`);
  };
}

export function createFallbackSpeechToText({ providers, onFallback } = {}) {
  return { transcribe: chain(providers, 'transcribe', 'speech-to-text', onFallback) };
}

export function createFallbackSceneDivider({ providers, onFallback } = {}) {
  return { divide: chain(providers, 'divide', 'story understanding', onFallback) };
}

export function createFallbackSceneReviser({ providers, onFallback } = {}) {
  return { revise: chain(providers, 'revise', 'scene revision', onFallback) };
}
