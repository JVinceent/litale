import { readdir, readFile } from 'node:fs/promises';

export const STYLE_SETS = ['people', 'animals'];

/**
 * StylePages port adapter: the family's chosen drawing style, as example coloring pages shipped
 * with the server in `server/assets/style/{people|animals}/*.png` (1024 px wide, black and white).
 *
 *   load(set) -> Uint8Array[] (PNG files, in file-name order)
 *
 * The image model copies line thickness, faces and spacing from these pages. "people" pages are
 * used when anyone in the scene is a person, "animals" pages when everyone is an animal or plant.
 */
export function createAssetStylePages({ folder = new URL('../../../../assets/style/', import.meta.url) } = {}) {
  return {
    async load(set) {
      if (!STYLE_SETS.includes(set)) {
        throw new Error(`Unknown style set "${set}". Expected one of: ${STYLE_SETS.join(', ')}.`);
      }
      const dir = new URL(`${set}/`, folder);
      const files = (await readdir(dir)).filter((f) => f.toLowerCase().endsWith('.png')).sort();
      if (!files.length) throw new Error(`No style pages found in server/assets/style/${set}/.`);
      return Promise.all(files.map(async (f) => new Uint8Array(await readFile(new URL(f, dir)))));
    },
  };
}
