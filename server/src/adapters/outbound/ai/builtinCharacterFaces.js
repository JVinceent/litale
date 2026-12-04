import { readFile } from 'node:fs/promises';

import { DESIGNS, LIFE_STAGES } from './scenePromptBuilder.js';

/**
 * BuiltinCharacterFaces port adapter: the approved face reference for each design and life
 * stage, shipped with the server in `server/assets/characters/{design}/{lifeStage}_face.png`.
 *
 *   load(design, lifeStage) -> Uint8Array (PNG, smaller than 512x512)
 *
 * These are the faces `scenePromptBuilder` describes. They are used when a cast entry names
 * only a design and life stage, until families have their own saved characters.
 */
export function createBuiltinCharacterFaces() {
  return {
    async load(design, lifeStage) {
      if (!Object.hasOwn(DESIGNS, design)) {
        throw new Error(`Unknown character design "${design}". Expected one of: ${Object.keys(DESIGNS).join(', ')}.`);
      }
      if (!LIFE_STAGES.includes(lifeStage)) {
        throw new Error(`Unknown life stage "${lifeStage}". Expected one of: ${LIFE_STAGES.join(', ')}.`);
      }
      const file = new URL(`../../../../assets/characters/${design}/${lifeStage}_face.png`, import.meta.url);
      return new Uint8Array(await readFile(file));
    },
  };
}
