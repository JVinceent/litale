import { createHash } from 'node:crypto';

import { findSevereContent } from '../../../domain/severeContent.js';

const MODERATION_URL = 'https://api.openai.com/v1/moderations';
const MODERATION_MODEL = 'omni-moderation-latest'; // free for all OpenAI API keys
const CACHE_SIZE = 500;

// Severe only: a score must reach these to count. Every other category (self-harm included) is ignored.
const THRESHOLDS = Object.freeze({
  'sexual/minors': 0.3,
  sexual: 0.8,
  'violence/graphic': 0.8,
  'harassment/threatening': 0.85,
  'hate/threatening': 0.8,
  violence: 0.95,
});

const categoryOf = (key) => (key.startsWith('sexual') ? 'sexual' : key.startsWith('hate') ? 'hate' : 'violence');

// The worst severe score in one moderation result, or null.
function severeScore(scores = {}) {
  let worst = null;
  for (const [key, threshold] of Object.entries(THRESHOLDS)) {
    const score = Number(scores[key] ?? 0);
    if (score >= threshold && (!worst || score > worst.score)) worst = { category: categoryOf(key), score };
  }
  return worst;
}

// The cache keys on a hash, so the story's words are never kept in memory as keys.
const hashOf = (text) => createHash('sha256').update(text.trim().toLowerCase()).digest('hex');

/**
 * ContentSafety: is any part of this text clearly harmful for young readers?
 *
 *   check({ parts: [{ where, text }] }) -> { flagged: false } | { flagged: true, category, where }
 *
 * The severe phrase list runs first (Tagalog and English). Then, with `moderationKey`, OpenAI's
 * moderation model checks the parts the list let through, in one request. If OpenAI fails, is
 * busy or slow, the list's answer stands: this check never blocks a story because it is down.
 * Answers from OpenAI are remembered, so the same scene is not sent twice.
 */
export function createContentSafety({ moderationKey = null, fetchImpl = fetch, timeoutMs = 5000, logger = console } = {}) {
  const cache = new Map(); // hash -> null | { category, score }

  const remember = (hash, answer) => {
    cache.set(hash, answer);
    if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value);
  };

  async function moderate(texts) {
    const response = await fetchImpl(MODERATION_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${moderationKey}` },
      body: JSON.stringify({ model: MODERATION_MODEL, input: texts }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`moderation answered ${response.status}`);
    const data = await response.json();
    return (data?.results ?? []).map((r) => severeScore(r?.category_scores));
  }

  // A promise that gives up after timeoutMs, even if fetch ignores the abort signal.
  const withTimeout = (promise) => {
    let timer;
    const late = new Promise((_, reject) => {
      timer = setTimeout(() => reject(Object.assign(new Error('moderation timed out'), { name: 'TimeoutError' })), timeoutMs);
    });
    return Promise.race([promise, late]).finally(() => clearTimeout(timer));
  };

  return {
    async check({ parts = [] } = {}) {
      const filled = parts.filter((p) => typeof p?.text === 'string' && p.text.trim());
      for (const p of filled) {
        const hit = findSevereContent(p.text);
        if (hit) return { flagged: true, category: hit.category, where: p.where };
      }
      if (!moderationKey || !filled.length) return { flagged: false };

      const hashes = filled.map((p) => hashOf(p.text));
      const unknown = [...new Set(hashes.filter((h) => !cache.has(h)))];
      if (unknown.length) {
        const texts = unknown.map((h) => filled[hashes.indexOf(h)].text);
        try {
          const answers = await withTimeout(moderate(texts));
          unknown.forEach((h, i) => remember(h, answers[i] ?? null));
        } catch (err) {
          logger.warn(`[safety] openai unavailable (${err?.name === 'TimeoutError' ? 'timeout' : 'error'}), word list only`);
          return { flagged: false };
        }
      }

      let worst = null;
      filled.forEach((p, i) => {
        const answer = cache.get(hashes[i]);
        if (answer && (!worst || answer.score > worst.score)) worst = { ...answer, where: p.where };
      });
      return worst ? { flagged: true, category: worst.category, where: worst.where } : { flagged: false };
    },
  };
}
