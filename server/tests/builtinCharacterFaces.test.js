import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { createBuiltinCharacterFaces } from '../src/adapters/outbound/doria/builtinCharacterFaces.js';
import { imageInfo } from '../src/adapters/outbound/doria/cloudflareIllustrationGenerator.js';
import { LIFE_STAGES } from '../src/adapters/outbound/doria/scenePromptBuilder.js';

test('BuiltinCharacterFaces: every design and life stage has a valid reference face', async () => {
  const faces = createBuiltinCharacterFaces();
  for (const design of ['female', 'male']) {
    for (const lifeStage of LIFE_STAGES) {
      const bytes = await faces.load(design, lifeStage);
      const expected = await readFile(new URL(`../assets/characters/${design}/${lifeStage}_face.png`, import.meta.url));
      assert.deepEqual(Buffer.from(bytes), expected);
      const { type, width, height } = imageInfo(bytes);
      assert.equal(type, 'image/png');
      assert.ok(width < 512 && height < 512, `${design}/${lifeStage} is ${width}x${height}`);
    }
  }
});

test('BuiltinCharacterFaces: unknown design or life stage is rejected', async () => {
  const faces = createBuiltinCharacterFaces();
  await assert.rejects(faces.load('robot', 'adult'), /design/);
  await assert.rejects(faces.load('female', 'unknown'), /life stage/);
  await assert.rejects(faces.load('female', '../male/adult'), /life stage/);
});
