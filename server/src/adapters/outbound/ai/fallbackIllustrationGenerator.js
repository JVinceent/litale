/**
 * IllustrationGenerator adapter that tries a main model and, if it fails, a backup model.
 *
 *   generate(prompt, referenceImages) -> { bytes, model, seed, width, height, fallbackReason? }
 *
 * Used with GPT Image 2.6 as the main model and FLUX as the backup, so a page is still drawn
 * when OpenAI is down or the prepaid credit has run out. The backup gets the same prompt and
 * the same reference images, made smaller than FLUX's 512x512 limit (at most 4 of them).
 * A backup page's model name ends in " (backup)", so the app can tell the parent.
 */
import sharp from 'sharp';

const FLUX_REFERENCE_SIZE = 511; // FLUX needs each reference to be smaller than 512x512
const FLUX_MAX_REFERENCES = 4;

/** Fits an image inside size x size, as PNG, keeping its shape. */
async function shrink(bytes, size) {
  return new Uint8Array(await sharp(bytes).resize(size, size, { fit: 'inside' }).png().toBuffer());
}

export function createFallbackIllustrationGenerator({
  primary,
  fallback,
  referenceSize = FLUX_REFERENCE_SIZE,
  maxReferences = FLUX_MAX_REFERENCES,
  onFallback = (err) => console.warn(`Main image model failed, drawing with the backup model: ${err.message}`),
} = {}) {
  if (!primary?.generate || !fallback?.generate) {
    throw new Error('createFallbackIllustrationGenerator needs a primary and a fallback generator.');
  }

  return {
    async generate(prompt, referenceImages = []) {
      try {
        return await primary.generate(prompt, referenceImages);
      } catch (mainError) {
        onFallback(mainError);
        // The first references are the style pages; any after the limit are left out.
        const smaller = await Promise.all(referenceImages.slice(0, maxReferences).map((bytes) => shrink(bytes, referenceSize)));
        try {
          const page = await fallback.generate(prompt, smaller);
          // "(backup)" in the model name is saved with the page, so the app can say so.
          return { ...page, model: `${page.model} (backup)`, fallbackReason: mainError.message };
        } catch (backupError) {
          throw new Error(`Both image models failed. Main: ${mainError.message} Backup: ${backupError.message}`);
        }
      }
    },
  };
}
