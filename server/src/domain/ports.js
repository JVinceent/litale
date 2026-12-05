/**
 * Backend Hexagonal Outbound Port contracts.
 *
 * Owned by main backend (memory + Supabase adapters):
 *   - storyRepository
 *   - familyRepository
 *   - fileStorage
 *   - authVerifier
 *
 * AI & media pipeline ports (pure data/bytes ONLY, no DB or storage):
 *   - speechToText:          transcribe(audio) -> Transcript
 *   - sceneDivider:          divide(transcript) -> { title, characters, scenes (1 to 4), notes }
 *   - illustrationGenerator: generate(prompt, referenceImages) -> Uint8Array | { bytes, model?, seed?, width?, height? }
 *   - imageCleaner:          clean(imageBytes) -> Uint8Array (PNG bytes)
 *   - scenePromptBuilder:    build(scene, storyCharacters, cast) -> { prompt, references, characters, notes, styleSet? }
 *   - stylePages:            load('people' | 'animals') -> Uint8Array[] (the user's own style pages)
 *   - demoPages:             load(presetId, page) -> Uint8Array (a demo preset's saved coloring page)
 *   - contentSafety:         check({ parts: [{ where, text }] }) -> { flagged, category?, where? } (severe words only)
 *   - builtinCharacterFaces: load(design, lifeStage) -> Uint8Array (PNG face reference)
 *   - sceneReviser:          revise({ scene, storyCharacters, request }) -> picture details
 *                            ({ visual, characters, setting, time, objects })
 *   - familyCharacters:      reserved for future character reference management
 */

export const PORT_METHODS = Object.freeze({
  storyRepository: [
    'listStories',
    'getStoryById',
    'createStory',
    'saveStory',
    'deleteStory',
    'saveColoringPage',
    'listColoringPages',
    'updateColoringPageStatus',
    'saveArtwork',
    'listArtworks',
  ],
  familyRepository: [
    'createFamilyWithOwner',
    'joinFamilyByCode',
    'ensureFamily',
    'getFamilyById',
    'updateFamily',
    'listFamilyMembers',
    'addFamilyMember',
    'updateFamilyMember',
    'removeFamilyMember',
    'getFamilyStats',
    'findMembershipByUserId',
  ],
  fileStorage: ['uploadBytes', 'downloadBytes', 'createSignedUrl'],
  authVerifier: ['verifyRequest', 'verifyUserOnly'],
  authProvider: ['signUp', 'signIn', 'refreshSession', 'signOut'],

  // Pure data/bytes AI pipeline ports
  speechToText: ['transcribe'],
  sceneDivider: ['divide'],
  illustrationGenerator: ['generate'],
  imageCleaner: ['clean'],
  scenePromptBuilder: ['build'],
  builtinCharacterFaces: ['load'],
  sceneReviser: ['revise'],
  stylePages: ['load'],
  demoPages: ['load'],
  contentSafety: ['check'],
  voiceNarrator: ['synthesize'],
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
