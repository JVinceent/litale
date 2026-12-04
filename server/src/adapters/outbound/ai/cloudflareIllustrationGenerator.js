/**
 * IllustrationGenerator adapter: FLUX.2 klein 4B on Cloudflare Workers AI, with up to 4
 * reference images (character faces).
 *
 *   generate(prompt, referenceImages) -> { bytes, model, seed, width, height }
 *
 * Pure data/bytes: no storage or database access. The account ID and token are passed in.
 * The prompt calls the references "image 0" to "image 3", in the order given.
 * Every call uses a new random seed unless one is set, so "regenerate" gives a new picture.
 * Request format: https://developers.cloudflare.com/workers-ai/models/flux-2-klein-4b/
 */
import { randomInt } from 'node:crypto';

export const ILLUSTRATION_MODEL = '@cf/black-forest-labs/flux-2-klein-4b'; // steps are fixed at 4
const MAX_REFERENCES = 4;
const REFERENCE_LIMIT = 512; // each reference must be smaller than 512x512
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Type and size from a PNG or JPEG header, or null for anything else. */
export function imageInfo(bytes) {
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (buf.length >= 24 && PNG.every((b, i) => buf[i] === b)) {
    return { type: 'image/png', ext: 'png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  // JPEG: skip from segment to segment until the "start of frame" one, which holds the size.
  for (let i = 2; i + 9 <= buf.length && buf[i] === 0xff; i += 2 + buf.readUInt16BE(i + 2)) {
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { type: 'image/jpeg', ext: 'jpg', width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
    }
  }
  return null;
}

function checkReference(bytes, i) {
  const info = bytes?.byteLength ? imageInfo(bytes) : null;
  if (!info) throw new Error(`Reference image ${i} must be a PNG or JPEG.`);
  if (info.width >= REFERENCE_LIMIT || info.height >= REFERENCE_LIMIT) {
    throw new Error(`Reference image ${i} must be smaller than ${REFERENCE_LIMIT}x${REFERENCE_LIMIT}, got ${info.width}x${info.height}.`);
  }
  return info;
}

export function createCloudflareIllustrationGenerator({
  accountId,
  token,
  model = ILLUSTRATION_MODEL,
  width = 1024,
  height = 768, // approved landscape page
  seed: fixedSeed,
  fetchImpl = fetch,
} = {}) {
  if (!accountId || !token) {
    throw new Error('createCloudflareIllustrationGenerator needs a Cloudflare account ID and API token.');
  }

  return {
    async generate(prompt, referenceImages = []) {
      if (typeof prompt !== 'string' || !prompt.trim()) throw new Error('IllustrationGenerator needs a prompt.');
      // Never drop a reference silently: a missing character would change the scene.
      if (referenceImages.length > MAX_REFERENCES) {
        throw new Error(`IllustrationGenerator accepts at most ${MAX_REFERENCES} reference images.`);
      }
      const references = referenceImages.map((bytes, i) => ({ bytes, ...checkReference(bytes, i) }));
      const seed = fixedSeed ?? randomInt(1, 1_000_000);

      const form = new FormData();
      form.append('prompt', prompt.trim());
      form.append('width', String(width));
      form.append('height', String(height));
      form.append('seed', String(seed));
      references.forEach((r, i) => {
        form.append(`input_image_${i}`, new Blob([r.bytes], { type: r.type }), `reference-${i}.${r.ext}`);
      });

      const res = await fetchImpl(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }, // fetch sets the multipart Content-Type itself
        body: form,
      });
      const data = await res.json().catch(() => null);
      const image = data?.result?.image; // base64
      if (!image) {
        throw new Error(`Image generation failed: HTTP ${res.status} - ${data?.errors?.map((e) => e.message).join('; ') || res.statusText}`);
      }
      return { bytes: new Uint8Array(Buffer.from(image, 'base64')), model, seed, width, height };
    },
  };
}
