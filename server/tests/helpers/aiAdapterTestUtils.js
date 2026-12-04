import { readFileSync } from 'node:fs';

// Shared helpers for the AI adapter tests. No test calls a real API: each adapter gets a
// stand-in fetch that records the request and returns a saved response from a real run on
// the "jeep" test story.

export const fixture = (name) =>
  JSON.parse(readFileSync(new URL(`../fixtures/doria/${name}`, import.meta.url), 'utf8'));

/** Stand-in fetch: returns the given responses in order (the last one repeats). */
export function fakeFetch(...responses) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    const next = responses[Math.min(calls.length, responses.length) - 1];
    return new Response(JSON.stringify(next.body), { status: next.status ?? 200, headers: next.headers });
  };
  fn.calls = calls;
  return fn;
}

/** Smallest valid PNG header for an image of width x height. */
export function pngHeader(width, height) {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}
