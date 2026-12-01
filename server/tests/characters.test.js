import test from 'node:test';
import assert from 'node:assert/strict';
import { LIFE_STAGES } from '../src/domain/entities.js';
import {
  CHARACTER_EXPRESSIONS,
  normalizeAllStages,
  validatePngReference,
} from '../src/domain/characters.js';
import { createBackendContainer } from '../src/config/container.js';
import { createApp } from '../src/adapters/inbound/http/createApp.js';

const FAM_A = '11111111-1111-4111-8111-111111111111';
const FAM_B = '22222222-2222-4222-8222-222222222222';

function makePngHeader(width, height) {
  const buf = Buffer.alloc(32);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12);
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

test('characters domain: 6 life stages, expressions, and <512x512 PNG check', () => {
  const stages = normalizeAllStages(
    { elderly: { expression: 'sad', clothing: 'cardigan' } },
    'female',
  );
  assert.deepEqual(Object.keys(stages), LIFE_STAGES);
  assert.equal(stages.elderly.expression, 'sad');
  assert.equal(stages.elderly.clothing, 'cardigan');
  assert.equal(stages.infant.expression, 'happy');

  assert.throws(() => normalizeAllStages({ elderly: { expression: 'sleepy' } }, 'female'), /Invalid expression/);
  assert.throws(() => normalizeAllStages({ toddler: { expression: 'happy' } }, 'female'), /Invalid lifeStage/);

  assert.deepEqual(validatePngReference(makePngHeader(384, 384)), {
    width: 384,
    height: 384,
    contentType: 'image/png',
  });
  assert.throws(() => validatePngReference(makePngHeader(512, 512)), /smaller than 512x512/);
  assert.throws(() => validatePngReference(Buffer.from('not-a-png-at-all-1234567890')), /must be a PNG/);
});

test('HTTP characters API: auto-seeded customizable defaults, custom chars, expressions, and FLUX.2 cast flow', async () => {
  let receivedRefBytes = null;
  const { storyService, familyService, characterService, authVerifier } = createBackendContainer({
    env: { STORAGE_MODE: 'memory' },
    overrides: {
      illustrationGenerator: {
        async generate(prompt, referenceImages) {
          receivedRefBytes = referenceImages;
          return {
            bytes: Buffer.from(`RAW_IMG:${prompt.slice(0, 20)}`),
            model: 'fake-flux-2-klein-4b',
            seed: 42,
            width: 1024,
            height: 768,
          };
        },
      },
    },
  });

  const app = createApp({ storyService, familyService, characterService, authVerifier });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;
    const headersA = { 'x-dev-family-id': FAM_A };
    const headersB = { 'x-dev-family-id': FAM_B };

    // 1. Options catalog
    const opts = await fetch(`${base}/api/characters/options`, { headers: headersA }).then((r) => r.json());
    assert.deepEqual(opts.lifeStages, LIFE_STAGES);
    assert.deepEqual(opts.expressions, CHARACTER_EXPRESSIONS);
    assert.equal(opts.maxReferenceDimension, 511);

    // 2. First GET auto-seeds 2 customizable defaults (Lola + Lolo) with all 6 life stages
    const initial = await fetch(`${base}/api/characters`, { headers: headersA }).then((r) => r.json());
    assert.equal(initial.length, 2);
    const defaultFemale = initial.find((c) => c.design === 'female');
    assert.equal(defaultFemale.isDefault, true);
    assert.equal(defaultFemale.isCustomized, false);
    assert.deepEqual(Object.keys(defaultFemale.stages), LIFE_STAGES);

    // 3. Customize the default character (rename + tweak elderly stage expression & clothing)
    const customized = await fetch(`${base}/api/characters/${defaultFemale.id}`, {
      method: 'PUT',
      headers: { ...headersA, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Lola Maria',
        stages: {
          elderly: { expression: 'sad', clothing: 'cardigan', accessories: 'roundGlasses' },
        },
      }),
    }).then((r) => r.json());
    assert.equal(customized.name, 'Lola Maria');
    assert.equal(customized.isDefault, true);
    assert.equal(customized.isCustomized, true);
    assert.equal(customized.stages.elderly.expression, 'sad');
    assert.equal(customized.stages.elderly.clothing, 'cardigan');
    assert.equal(customized.stages.infant.clothing, 'onesie'); // other stages preserved

    // Patch single stage (e.g. switch elderly expression back to happy)
    const patched = await fetch(`${base}/api/characters/${defaultFemale.id}/stages/elderly`, {
      method: 'PATCH',
      headers: { ...headersA, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expression: 'excited' }),
    }).then((r) => r.json());
    assert.equal(patched.stages.elderly.expression, 'excited');
    assert.equal(patched.stages.elderly.clothing, 'cardigan');

    // 4. Upload 384x384 reference PNG for elderly face (matches characterRefPath!)
    const validPng = makePngHeader(384, 384);
    const refForm = new FormData();
    refForm.append('file', new Blob([validPng], { type: 'image/png' }), 'elderly_face.png');
    refForm.append('lifeStage', 'elderly');
    refForm.append('view', 'face');

    const refRes = await fetch(`${base}/api/characters/${defaultFemale.id}/references`, {
      method: 'POST',
      headers: headersA,
      body: refForm,
    });
    assert.equal(refRes.status, 201);
    const refBody = await refRes.json();
    assert.equal(refBody.path, `${FAM_A}/characters/${defaultFemale.id}/elderly_face.png`);
    assert.match(refBody.url, /mock-signed\/illustrations\//);
    assert.equal(refBody.width, 384);

    // Oversized 512x512 PNG rejected immediately with 400
    const badForm = new FormData();
    badForm.append('file', new Blob([makePngHeader(512, 512)], { type: 'image/png' }), 'big.png');
    badForm.append('lifeStage', 'elderly');
    const badRes = await fetch(`${base}/api/characters/${defaultFemale.id}/references`, {
      method: 'POST',
      headers: headersA,
      body: badForm,
    });
    assert.equal(badRes.status, 400);

    // 5. End-to-end check: storyService coloring-page generation uses that exact uploaded reference PNG!
    const story = await storyService.createStoryFromRecording({
      familyId: FAM_A,
      durationSeconds: 15,
      title: 'Lola in the Garden',
    });
    const structuredScenes = [1, 2, 3, 4].map((position) => ({
      position,
      text: `Scene ${position} with Lola.`,
      visual: `Lola smiling in scene ${position}`,
      setting: 'sunny backyard garden',
      time: 'morning',
      objects: ['watering can'],
      characters: [{ character_id: 'char_001', life_stage: 'elderly', action: 'waters the flowers happily' }],
    }));
    const approvedStory = await storyService.approveStoryDraft({
      familyId: FAM_A,
      storyId: story.id,
      scenes: structuredScenes,
      characters: [{ id: 'char_001', role: 'grandmother', name: 'Lola Maria', clothing: 'cardigan' }],
    });
    await storyService.approveStoryCharacters({
      familyId: FAM_A,
      storyId: story.id,
      characterIds: [defaultFemale.id],
    });

    const pageRes = await fetch(
      `${base}/api/stories/${story.id}/scenes/${approvedStory.scenes[0].id}/coloring-pages`,
      {
        method: 'POST',
        headers: { ...headersA, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cast: [
            {
              storyCharacterId: 'char_001',
              characterId: defaultFemale.id,
              design: 'female',
              lifeStage: 'elderly',
            },
          ],
        }),
      },
    );
    assert.equal(pageRes.status, 201);
    assert.equal(receivedRefBytes.length, 1);
    assert.deepEqual(Buffer.from(receivedRefBytes[0]), validPng);

    // 6. Reset default character back to template + prevent deleting default
    const resetRes = await fetch(`${base}/api/characters/${defaultFemale.id}/reset`, {
      method: 'POST',
      headers: headersA,
    });
    assert.equal(resetRes.status, 200);
    const resetChar = await resetRes.json();
    assert.equal(resetChar.name, 'Lola');
    assert.equal(resetChar.isCustomized, false);

    const delDefault = await fetch(`${base}/api/characters/${defaultFemale.id}`, {
      method: 'DELETE',
      headers: headersA,
    });
    assert.equal(delDefault.status, 400);

    // 7. Create & delete custom character + family isolation
    const customRes = await fetch(`${base}/api/characters`, {
      method: 'POST',
      headers: { ...headersA, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Tito Ben', design: 'male', defaultExpression: 'calm' }),
    });
    assert.equal(customRes.status, 201);
    const custom = await customRes.json();
    assert.equal(custom.isDefault, false);

    const foreignGet = await fetch(`${base}/api/characters/${custom.id}`, { headers: headersB });
    assert.equal(foreignGet.status, 404);

    const delCustom = await fetch(`${base}/api/characters/${custom.id}`, {
      method: 'DELETE',
      headers: headersA,
    });
    assert.equal(delCustom.status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
