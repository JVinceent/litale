import { readFile } from 'node:fs/promises';

/**
 * DemoPages port adapter: the saved coloring pages of the demo presets, shipped with the server
 * in `server/assets/demo/<presetId>/scene-<page>.png` (1024x768, black and white).
 *
 *   load(presetId, page) -> Uint8Array (PNG)
 */
export function createAssetDemoPages({ folder = new URL('../../../../assets/demo/', import.meta.url) } = {}) {
  return {
    async load(presetId, page) {
      if (!/^[a-z0-9-]+$/.test(String(presetId)) || !Number.isInteger(page) || page < 1 || page > 4) {
        throw new Error(`No demo page "${presetId}" scene ${page}.`);
      }
      return new Uint8Array(await readFile(new URL(`${presetId}/scene-${page}.png`, folder)));
    },
  };
}
