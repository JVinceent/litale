/**
 * IllustrationGenerator adapter: GPT Image 2.6 sunburst on the OpenAI Images API, with reference
 * images (the family's style pages, and saved character faces when there are any).
 *
 *   generate(prompt, referenceImages) -> { bytes, model, seed, width, height }
 *
 * Pure data/bytes: no storage or database access. The API key is passed in.
 * The model draws 1536x1024. The page is then made 1024 wide and padded with white to 1024x768,
 * the landscape page size the coloring screens use, and returned as a JPEG.
 * Each call is paid, so a failed call is never retried here; the family can press Generate again.
 */
import sharp from 'sharp';

import { imageInfo } from './cloudflareIllustrationGenerator.js';

export const OPENAI_IMAGE_MODEL = 'gpt-image-2.6-sunburst';
const OPENAI_EDITS_URL = 'https://api.openai.com/v1/images/edits';
const MAX_REFERENCES = 16;
const PAGE_WIDTH = 1024;
const PAGE_HEIGHT = 768;

/** Fits the drawing into a white 1024x768 page, without cutting anything off. */
export async function toPage(bytes) {
  const jpeg = await sharp(bytes)
    .flatten({ background: '#ffffff' })
    .resize(PAGE_WIDTH, PAGE_HEIGHT, { fit: 'contain', background: '#ffffff' })
    .jpeg({ quality: 92 })
    .toBuffer();
  return new Uint8Array(jpeg);
}

export function createOpenAiIllustrationGenerator({
  apiKey,
  model = OPENAI_IMAGE_MODEL,
  size = '1536x1024',
  quality = 'medium',
  fetchImpl = fetch,
} = {}) {
  if (!apiKey) throw new Error('createOpenAiIllustrationGenerator needs an OpenAI API key.');

  return {
    async generate(prompt, referenceImages = []) {
      if (typeof prompt !== 'string' || !prompt.trim()) throw new Error('IllustrationGenerator needs a prompt.');
      if (!referenceImages.length) throw new Error('IllustrationGenerator needs at least one reference image (the style pages).');
      // Never drop a reference silently: a missing page or face would change the picture.
      if (referenceImages.length > MAX_REFERENCES) {
        throw new Error(`IllustrationGenerator accepts at most ${MAX_REFERENCES} reference images.`);
      }

      const form = new FormData();
      form.append('model', model);
      form.append('prompt', prompt.trim());
      referenceImages.forEach((bytes, i) => {
        const info = bytes?.byteLength ? imageInfo(bytes) : null;
        if (!info) throw new Error(`Reference image ${i} must be a PNG or JPEG.`);
        form.append('image[]', new Blob([bytes], { type: info.type }), `reference-${i}.${info.ext}`);
      });
      form.append('size', size);
      form.append('quality', quality);
      form.append('n', '1');

      const res = await fetchImpl(OPENAI_EDITS_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}` }, // fetch sets the multipart Content-Type itself
        body: form,
      });
      const data = await res.json().catch(() => null);
      const image = data?.data?.[0]?.b64_json;
      if (!res.ok || !image) {
        throw new Error(`Image generation failed: HTTP ${res.status} - ${data?.error?.message || res.statusText || 'no image returned'}`);
      }
      const bytes = await toPage(Buffer.from(image, 'base64'));
      // The Images API has no seed; 0 means "not set".
      return { bytes, model, seed: 0, width: PAGE_WIDTH, height: PAGE_HEIGHT };
    },
  };
}
