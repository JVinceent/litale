import { assertPort } from '../domain/ports.js';
import {
  applyApprovedCharacters,
  applyApprovedDraft,
  applyColoringPage,
  applyIllustrations,
  buildStoryTitle,
  canGenerateColoringPages,
  normalizeScenes,
  sortStoriesNewestFirst,
  transcriptToParagraphs,
  validateScenes,
} from '../domain/story.js';

/**
 * Application layer (Hexagon core use cases).
 * Depends ONLY on `src/domain/` and injected outbound ports.
 *
 * @param {{
 *   storyRepository: import('../domain/ports').StoryRepositoryPort,
 *   auth: import('../domain/ports').AuthPort,
 *   fileStorage: import('../domain/ports').FileStoragePort,
 *   voiceNarrator: import('../domain/ports').VoiceNarratorPort,
 *   speechToText: import('../domain/ports').SpeechToTextPort,
 *   sceneDivider: import('../domain/ports').SceneDividerPort,
 *   familyCharacters: import('../domain/ports').FamilyCharactersPort,
 *   illustrationGenerator: import('../domain/ports').IllustrationGeneratorPort,
 *   imageCleaner: import('../domain/ports').ImageCleanerPort,
 * }} ports
 */
export function createStoryUseCases({
  storyRepository,
  auth,
  fileStorage,
  voiceNarrator,
  speechToText,
  sceneDivider,
  familyCharacters,
  illustrationGenerator,
  imageCleaner,
}) {
  assertPort('storyRepository', storyRepository);
  assertPort('auth', auth);
  assertPort('fileStorage', fileStorage);
  assertPort('voiceNarrator', voiceNarrator);
  assertPort('speechToText', speechToText);
  assertPort('sceneDivider', sceneDivider);
  assertPort('familyCharacters', familyCharacters);
  assertPort('illustrationGenerator', illustrationGenerator);
  assertPort('imageCleaner', imageCleaner);

  const ensureBaseStory = async ({ story, familyId, narratorName, existingCount }) => {
    if (story) return story;
    return storyRepository.createStoryFromRecording({
      familyId,
      audioBlob: null,
      durationSeconds: 0,
      promptId: null,
      narratorName,
      title: buildStoryTitle({ narratorName, existingCount }),
    });
  };

  return {
    async getCurrentStoryteller() {
      return auth.getCurrentUser();
    },

    async loadStoryTree({ familyId } = {}) {
      const stories = await storyRepository.listStories({ familyId });
      return sortStoriesNewestFirst(stories);
    },

    async recordStory({
      familyId = null,
      audioBlob = null,
      durationSeconds,
      promptId = null,
      promptLabel = null,
      narratorName,
      existingCount = 0,
    }) {
      const title = buildStoryTitle({ narratorName, promptLabel, existingCount });
      return storyRepository.createStoryFromRecording({
        familyId,
        audioBlob,
        durationSeconds,
        promptId,
        narratorName,
        title,
      });
    },

    /**
     * Runs SpeechToText → SceneDivider (Doria-owned ports, fake adapters for now).
     * Returns both Doria's draft transcriptData and paragraph array for current UI.
     */
    async generateDraft({ familyId = null, storyId = null, audioUrl = null, narratorName = 'Lola' }) {
      const transcriptData = await speechToText.transcribe({ familyId, storyId, audioUrl });
      const divided = await sceneDivider.divideIntoScenes({
        familyId,
        storyId,
        transcript: transcriptData,
        narratorName,
      });
      return {
        title: divided.title,
        transcriptData,
        transcript: transcriptToParagraphs(transcriptData),
        scenes: normalizeScenes(divided.scenes),
      };
    },

    async approveDraft({
      story = null,
      familyId = null,
      transcript,
      transcriptData = null,
      scenes,
      narratorName = 'Lola',
      existingCount = 0,
    }) {
      const check = validateScenes(scenes);
      if (!check.valid) {
        throw new Error(check.error);
      }
      const base = await ensureBaseStory({ story, familyId, narratorName, existingCount });
      const next = applyApprovedDraft(base, {
        transcript,
        transcriptData,
        scenes: check.scenes,
      });
      return storyRepository.saveStory(next);
    },

    async extractStoryCharacters({ familyId, storyId, scenes }) {
      return familyCharacters.extractFromStory({ familyId, storyId, scenes });
    },

    async listFamilyCharacters({ familyId }) {
      return familyCharacters.listFamilyCharacters({ familyId });
    },

    async saveFamilyCharacter({ familyId, character }) {
      return familyCharacters.saveCharacter({ familyId, character });
    },

    async approveCharacters({ story, characterIds = [] }) {
      if (!story) {
        throw new Error('Cannot approve characters without a story.');
      }
      const result = await familyCharacters.approveStoryCharacters({
        familyId: story.familyId ?? null,
        storyId: story.id,
        characterIds,
      });
      const next = applyApprovedCharacters(story, { characterIds: result.characterIds });
      return storyRepository.saveStory(next);
    },

    /**
     * Generates (or regenerates) one scene's coloring page via IllustrationGenerator → ImageCleaner.
     * Enforces Doria's workflow rule: blocked until both story AND characters are approved.
     */
    async generateSceneColoringPage({ story, sceneId, characterRefs = [] }) {
      if (!canGenerateColoringPages(story)) {
        throw new Error('Final coloring pages can only be generated after both the story and its characters are approved.');
      }
      const scene = story.scenes?.find((s) => s.id === sceneId);
      if (!scene) {
        throw new Error(`Scene "${sceneId}" was not found on story "${story.id}".`);
      }

      const generated = await illustrationGenerator.generateSceneIllustration({
        familyId: story.familyId ?? null,
        storyId: story.id,
        sceneId: scene.id,
        sceneVisual: scene.visual ?? scene.text,
        characterRefs,
      });

      const cleaned = await imageCleaner.cleanToColoringPage({
        familyId: story.familyId ?? null,
        storyId: story.id,
        sceneId: scene.id,
        rawImageUrl: generated.rawImageUrl,
      });

      const next = applyColoringPage(story, cleaned);
      return storyRepository.saveStory(next);
    },

    async saveIllustrations({
      story = null,
      familyId = null,
      scenes,
      illustrations,
      narratorName = 'Lola',
      existingCount = 0,
    }) {
      const base = await ensureBaseStory({ story, familyId, narratorName, existingCount });
      const next = applyIllustrations(base, { scenes, illustrations });
      return storyRepository.saveStory(next);
    },

    async narrateScene({ familyId = null, storyId = null, sceneId, text, voiceId = null }) {
      return voiceNarrator.synthesizeVoice({ familyId, storyId, sceneId, text, voiceId });
    },

    async uploadFile({ familyId, storyId = null, sceneId = null, kind = 'other', file }) {
      return fileStorage.uploadFile({ familyId, storyId, sceneId, kind, file });
    },
  };
}
