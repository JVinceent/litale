import test from 'node:test';
import assert from 'node:assert/strict';

import { createBackendContainer } from '../src/config/container.js';
import { createMemoryFileStorage } from '../src/adapters/outbound/memory/memoryFileStorage.js';
import { createGroqSpeechToText } from '../src/adapters/outbound/doria/groqSpeechToText.js';
import { createGroqSceneDivider } from '../src/adapters/outbound/doria/groqSceneDivider.js';
import { createCloudflareIllustrationGenerator } from '../src/adapters/outbound/doria/cloudflareIllustrationGenerator.js';
import { fakeFetch, fixture } from './helpers/aiAdapterTestUtils.js';

const FAM = '11111111-1111-4111-8111-111111111111';
const whisper = fixture('jeep.whisper-response.json');
const divided = fixture('jeep.scene-divider-result.json');
const M4A = new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20]);

// Real AI adapters with stand-in fetch functions, on the memory backend. No network.
async function setup() {
  const fileStorage = createMemoryFileStorage({ baseUrl: 'http://localhost:3000' });
  const imageFetch = fakeFetch({ body: { result: { image: Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64') } } });
  const { storyService } = createBackendContainer({
    env: { STORAGE_MODE: 'memory' },
    overrides: {
      fileStorage,
      speechToText: createGroqSpeechToText({ apiKey: 'k', fetchImpl: fakeFetch({ body: whisper }) }),
      sceneDivider: createGroqSceneDivider({
        apiKey: 'k',
        fetchImpl: fakeFetch({ body: { choices: [{ message: { content: divided.content } }] } }),
      }),
      illustrationGenerator: createCloudflareIllustrationGenerator({ accountId: 'a', token: 't', fetchImpl: imageFetch }),
    },
  });

  const recorded = await storyService.createStoryFromRecording({
    familyId: FAM,
    audioBuffer: M4A,
    mimeType: 'audio/mp4',
    title: 'Untitled Tale',
  });
  const drafted = await storyService.transcribeAndDivideStory({ familyId: FAM, storyId: recorded.id });
  return { storyService, drafted };
}

test('scene details: story characters and per-scene details are kept through review', async () => {
  const { storyService, drafted } = await setup();
  const expected = JSON.parse(divided.content);

  assert.deepEqual(drafted.storyCharacters.map((c) => c.id), expected.characters.map((c) => c.id));
  const scene = drafted.scenes[1];
  assert.equal(scene.setting, expected.scenes[1].setting);
  assert.deepEqual(scene.objects, expected.scenes[1].objects);
  assert.deepEqual(scene.characters, expected.scenes[1].characters);
  assert.equal('sentence_start' in scene, false);

  // The reviewer corrects an action and a character's role before approving.
  const corrected = drafted.scenes.map((s, i) =>
    i === 1 ? { ...s, characters: s.characters.map((c) => ({ ...c, action: `${c.action} in the rain` })) } : s,
  );
  const approved = await storyService.approveStoryDraft({
    familyId: FAM,
    storyId: drafted.id,
    scenes: corrected,
    characters: drafted.storyCharacters.map((c) => (c.id === 'char_001' ? { ...c, role: 'storyteller' } : c)),
  });
  assert.match(approved.scenes[1].characters[0].action, /in the rain$/);
  assert.equal(approved.storyCharacters.find((c) => c.id === 'char_001').role, 'storyteller');
});
