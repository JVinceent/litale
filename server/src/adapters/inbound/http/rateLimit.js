/**
 * Request limits, so nobody can guess passwords in bulk or drain the AI and storage quotas.
 *
 *   const limits = createRateLimits();   app.post(path, limits('login'), handler)
 *
 * Counts live in memory in fixed windows: they reset when the server restarts, which is enough
 * for a single server. `by: 'family'` rules must run after sign-in has set `req.user`.
 */

const MINUTE = 60_000;
const MAX_KEYS = 10_000; // expired counts are swept once this many are held

export const RATE_RULES = Object.freeze({
  general: { limit: 300, windowMs: 5 * MINUTE, by: 'ip' },
  login: { limit: 10, windowMs: 15 * MINUTE, by: 'ip' },
  signup: { limit: 5, windowMs: 60 * MINUTE, by: 'ip' },
  join: { limit: 10, windowMs: 60 * MINUTE, by: 'ip' },
  draft: { limit: 10, windowMs: 60 * MINUTE, by: 'family' },
  picture: { limit: 30, windowMs: 60 * MINUTE, by: 'family' },
  revise: { limit: 60, windowMs: 60 * MINUTE, by: 'family' },
  narrate: { limit: 60, windowMs: 60 * MINUTE, by: 'family' },
  upload: { limit: 30, windowMs: 60 * MINUTE, by: 'family' },
});

// Render sits behind Cloudflare, which writes the visitor's address here (a visitor cannot set it
// through Cloudflare). X-Forwarded-For is not used: anyone can add entries to it.
const clientAddress = (req) => req.headers['cf-connecting-ip'] || req.socket?.remoteAddress || 'unknown';

export function createRateLimits({ rules = RATE_RULES, now = Date.now } = {}) {
  const counts = new Map(); // "rule:who" -> { used, resetAt }

  const sweep = (time) => {
    for (const [key, entry] of counts) if (entry.resetAt <= time) counts.delete(key);
  };

  return (name) => {
    const rule = rules[name];
    if (!rule) throw new Error(`Unknown rate limit "${name}".`);

    return (req, res, next) => {
      const time = now();
      const who = (rule.by === 'family' && req.user?.familyId) || clientAddress(req);
      const key = `${name}:${who}`;
      let entry = counts.get(key);
      if (!entry || entry.resetAt <= time) {
        if (counts.size >= MAX_KEYS) sweep(time);
        entry = { used: 0, resetAt: time + rule.windowMs };
        counts.set(key, entry);
      }
      entry.used += 1;
      if (entry.used <= rule.limit) return next();

      const retryAfterSeconds = Math.ceil((entry.resetAt - time) / 1000);
      const minutes = Math.ceil(retryAfterSeconds / 60);
      return res
        .set('Retry-After', String(retryAfterSeconds))
        .status(429)
        .json({
          error: `That's a lot at once. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
          code: 'RATE_LIMITED',
          details: { retryAfterSeconds },
        });
    };
  };
}
