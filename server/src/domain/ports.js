/**
 * Backend Hexagonal Outbound Port contracts.
 *
 * Owned by main backend (memory + Supabase adapters):
 *   - storyRepository
 *   - fileStorage
 *   - authVerifier
 *
 * Owned by Doria (imported ES module adapters — pure data/bytes ONLY, no DB or storage):
 *   - speechToText:          transcribe(audio) -> Transcript
 *   - sceneDivider:          divide(transcript) -> Scenes
 *   - illustrationGenerator: generate(prompt, referenceImages) -> Uint8Array | { bytes, model?, seed? }
 *   - imageCleaner:          clean(imageBytes) -> Uint8Array (PNG bytes)
 *   - familyCharacters:      TBD by Doria (fake stub until defined)
 */

export const PORT_METHODS = Object.freeze({
  storyRepository: [
    'listStories',
    'getStoryById',
    'createStory',
    'saveStory',
    'saveColoringPage',
    'listColoringPages',
  ],
  fileStorage: ['uploadBytes', 'downloadBytes', 'createSignedUrl'],
  authVerifier: ['verifyRequest'],

  // Doria pure data/bytes ports
  speechToText: ['transcribe'],
  sceneDivider: ['divide'],
  illustrationGenerator: ['generate'],
  imageCleaner: ['clean'],
});

export function assertPort(portName, adapter, requiredMethods = PORT_METHODS[portName]) {
  if (!adapter || typeof adapter !== 'object') {
    throw new Error(`Invalid adapter for port "${portName}": expected an object.`);
  }
  for (const method of requiredMethods ?? []) {
    if (typeof adapter[method] !== 'function') {
      throw new Error(`Adapter for port "${portName}" is missing required method "${method}()".`);
    }
  }
  return adapter;
}
