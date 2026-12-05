/**
 * Outbound port contracts for Litale's Hexagonal Architecture.
 *
 * Owned by main repo (mock + HTTP/browser adapters):
 *   - storyRepository
 *   - auth
 *   - fileStorage
 *   - audioRecorder
 *   - voiceNarrator (optional narration port; fake adapter for now)
 *   - coloringPages (scene pictures made by the backend)
 *   - sceneAssistant ("Ask": the backend revises a scene's picture details on request)
 *
 * AI & media pipeline ports (backend-proxied in HTTP mode, fake adapters offline):
 *   - speechToText
 *   - sceneDivider
 *   - familyCharacters
 *   - illustrationGenerator
 *   - imageCleaner
 */

export const PORT_METHODS = Object.freeze({
  // Main repo ports
  storyRepository: ['listStories', 'createStoryFromRecording', 'saveStory', 'deleteStory'],
  auth: ['getCurrentUser', 'getSession', 'signIn', 'signUp', 'refreshSession', 'signOut'],
  family: ['createFamily', 'joinFamily', 'getMyFamily', 'getFamilyStats', 'addMember', 'updateMember', 'removeMember'],
  fileStorage: ['uploadFile', 'getFileUrl'],
  audioRecorder: ['start', 'pause', 'resume', 'stop', 'reset', 'getLevel'],
  voiceNarrator: ['synthesizeVoice'],
  coloringPages: ['generate', 'list', 'review'],
  sceneAssistant: ['reviseScene'],

  // AI & character pipeline ports
  speechToText: ['transcribe'],
  sceneDivider: ['divideIntoScenes'],
  familyCharacters: ['extractFromStory', 'listFamilyCharacters', 'saveCharacter', 'approveStoryCharacters'],
  illustrationGenerator: ['generateSceneIllustration'],
  imageCleaner: ['cleanToColoringPage'],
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

/**
 * ── Main repo ports ──────────────────────────────────────────────────────────
 *
 * @typedef {Object} StoryRepositoryPort
 * @property {(input?: { familyId?: string }) => Promise<import('./story').Story[]>} listStories
 * @property {(input: {
 *   familyId?: string,
 *   audioBlob?: Blob|null,
 *   durationSeconds: number,
 *   promptId?: string|null,
 *   title: string,
 *   narratorName: string,
 * }) => Promise<import('./story').Story>} createStoryFromRecording
 * @property {(story: import('./story').Story) => Promise<import('./story').Story>} saveStory
 *
 * @typedef {Object} AuthPort
 * @property {() => Promise<import('./story').Storyteller>} getCurrentUser
 * @property {() => Promise<{
 *   status: 'authenticated'|'unauthenticated'|'needs_onboarding',
 *   user: import('./story').Storyteller|null,
 *   hasStoredSession: boolean,
 * }>} getSession
 * @property {(input: { email: string, password: string }) => Promise<{
 *   user: import('./story').Storyteller,
 *   familyId: string|null,
 *   needsOnboarding: boolean,
 * }>} signIn
 * @property {(input: { email: string, password: string, name?: string }) => Promise<{
 *   user: import('./story').Storyteller,
 *   familyId: string|null,
 *   needsOnboarding: boolean,
 *   emailConfirmationRequired?: boolean,
 * }>} signUp
 * @property {() => Promise<{
 *   user: import('./story').Storyteller,
 *   familyId: string|null,
 *   needsOnboarding: boolean,
 * }>} refreshSession
 * @property {() => Promise<{ signedOut: boolean }>} signOut
 *
 * @typedef {Object} FamilyPort
 * @property {(input: { name: string, displayName?: string, role?: 'storyteller'|'guardian'|'child', voiceId?: string|null }) => Promise<{ family: Object, member: Object }>} createFamily
 * @property {(input: { inviteCode: string, displayName?: string, role?: 'storyteller'|'guardian'|'child', voiceId?: string|null }) => Promise<{ family: Object, member: Object }>} joinFamily
 * @property {() => Promise<{ family: Object, members: Object[] }>} getMyFamily
 * @property {() => Promise<{ totalStories: number, completedBooks: number, totalArtworks: number, memberCount: number }>} getFamilyStats
 *
 * @typedef {Object} FileStoragePort  (private file storage boundary)
 * @property {(input: {
 *   familyId: string,
 *   storyId?: string|null,
 *   sceneId?: string|null,
 *   kind: 'recording'|'coloring-page'|'character-ref'|'other',
 *   file: Blob,
 * }) => Promise<{ key: string, url: string }>} uploadFile
 * @property {(input: { key: string }) => Promise<string>} getFileUrl
 *
 * @typedef {Object} AudioRecorderPort
 * @property {() => Promise<{ mode: 'mic'|'mock', fallbackReason?: string }>} start
 * @property {() => void} pause
 * @property {() => void} resume
 * @property {() => Promise<Blob|null>} stop
 * @property {() => void} reset
 * @property {() => number} getLevel  Loudness right now, 0 to 1; 0 unless a microphone is recording.
 *
 * @typedef {Object} VoiceNarratorPort
 * @property {(input: {
 *   familyId?: string|null,
 *   storyId?: string|null,
 *   sceneId: string,
 *   text: string,
 *   voiceId?: string|null,
 *   language?: 'en'|'tl',
 * }) => Promise<{ audioUrl: string|null, wordTimings: import('./story').WordTiming[]|null }>} synthesizeVoice
 *
 * @typedef {Object} ColoringPagesPort  (backend makes the page: prompt → image → cleanup)
 * @property {(input: {
 *   storyId: string,
 *   sceneId: string,
 *   cast: Array<{ storyCharacterId: string, design: 'female'|'male', lifeStage: string }>,
 * }) => Promise<import('./story').ColoringPage & { pageUrl: string|null }>} generate
 * @property {(input: { storyId: string, sceneId: string }) => Promise<import('./story').ColoringPage[]>} list
 *   Newest first.
 * @property {(input: {
 *   storyId: string,
 *   sceneId: string,
 *   generationId: string,
 *   status: 'accepted'|'rejected',
 * }) => Promise<import('./story').ColoringPage>} review
 *
 * @typedef {Object} SceneAssistantPort
 * @property {(input: {
 *   storyId: string,
 *   scene: import('./story').Scene,
 *   request: string,
 * }) => Promise<import('./story').Scene>} reviseScene
 *   A proposal only: same `id` and `text`, revised picture details. Nothing is saved.
 *
 * ── AI & character pipeline ports ────────────────────────────────────────────
 *
 * @typedef {Object} SpeechToTextPort
 * @property {(input: {
 *   familyId?: string|null,
 *   storyId?: string|null,
 *   audioUrl?: string|null,
 * }) => Promise<import('./story').TranscriptData>} transcribe
 *
 * @typedef {Object} SceneDividerPort
 * @property {(input: {
 *   familyId?: string|null,
 *   storyId?: string|null,
 *   transcript: import('./story').TranscriptData,
 *   narratorName?: string,
 * }) => Promise<{ title: string, scenes: import('./story').Scene[] }>} divideIntoScenes
 *
 * @typedef {Object} FamilyCharactersPort
 * @property {(input: {
 *   familyId: string,
 *   storyId: string,
 *   scenes: import('./story').Scene[],
 * }) => Promise<Array<{ name: string, scenePositions: number[], matchedCharacterId: string|null }>>} extractFromStory
 * @property {(input: { familyId: string }) => Promise<import('./story').FamilyCharacter[]>} listFamilyCharacters
 * @property {(input: { familyId: string, character: Partial<import('./story').FamilyCharacter> }) => Promise<import('./story').FamilyCharacter>} saveCharacter
 * @property {(input: { familyId: string, storyId: string, characterIds: string[] }) => Promise<{ approved: boolean, characterIds: string[] }>} approveStoryCharacters
 *
 * @typedef {Object} IllustrationGeneratorPort
 * @property {(input: {
 *   familyId: string,
 *   storyId: string,
 *   sceneId: string,
 *   sceneVisual: string,
 *   characterRefs?: import('./story').FamilyCharacter[],
 * }) => Promise<{ sceneId: string, rawImageUrl: string, width: number, height: number }>} generateSceneIllustration
 *
 * @typedef {Object} ImageCleanerPort
 * @property {(input: {
 *   familyId: string,
 *   storyId: string,
 *   sceneId: string,
 *   rawImageUrl: string,
 * }) => Promise<import('./story').ColoringPage>} cleanToColoringPage
 */
