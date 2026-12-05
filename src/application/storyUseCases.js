import { assertPort } from '../domain/ports.js';
import {
  applyApprovedCharacters,
  applyApprovedDraft,
  applyColoringPage,
  applyIllustrations,
  areCharactersApproved,
  buildStoryTitle,
  canGenerateColoringPages,
  castToList,
  COLORING_PAGE_STATUS,
  listStoryPeople,
  normalizeScenes,
  sceneCastProblem,
  sortStoriesNewestFirst,
  toStoredColoringPage,
  transcriptToParagraphs,
  validateScenes,
} from '../domain/story.js';
import { withDemoBooks } from '../constants/demoBooks.js';

/**
 * Application layer (Hexagon core use cases).
 * Depends ONLY on `src/domain/` and injected outbound ports.
 *
 * @param {{
 *   storyRepository: import('../domain/ports').StoryRepositoryPort,
 *   auth: import('../domain/ports').AuthPort,
 *   fileStorage: import('../domain/ports').FileStoragePort,
 *   voiceNarrator: import('../domain/ports').VoiceNarratorPort,
 *   coloringPages: import('../domain/ports').ColoringPagesPort,
 *   sceneAssistant: import('../domain/ports').SceneAssistantPort,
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
  coloringPages,
  sceneAssistant,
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
  assertPort('coloringPages', coloringPages);
  assertPort('sceneAssistant', sceneAssistant);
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

  // `preset` ("Try a demo story") asks for the premade demo story instead of a recording.
  const runPipeline = async ({ familyId, storyId, audioUrl, narratorName, preset = null }) => {
    const transcriptData = await speechToText.transcribe({ familyId, storyId, audioUrl, preset });
    const divided = await sceneDivider.divideIntoScenes({
      familyId,
      storyId,
      transcript: transcriptData,
      narratorName,
      preset,
    });
    return {
      title: divided.title,
      transcriptData,
      transcript: transcriptToParagraphs(transcriptData),
      scenes: normalizeScenes(divided.scenes),
      storyCharacters: divided.storyCharacters ?? [],
      // Questions for the parent (misheard words, unsure places), when the divider has any.
      storyNotes: divided.storyNotes ?? null,
    };
  };

  // storyId → the draft being made or already made in this session.
  const drafts = new Map();

  return {
    async getCurrentStoryteller() {
      return auth.getCurrentUser();
    },

    async loadStoryTree({ familyId } = {}) {
      const stories = await storyRepository.listStories({ familyId });
      // The family's books first, newest first; the built-in demo books after them.
      return withDemoBooks(sortStoriesNewestFirst(stories));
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
     * Runs SpeechToText → SceneDivider (AI pipeline ports).
     * Returns both the structured transcriptData and paragraph array for current UI.
     * A recorded story is processed once: leaving Review and coming back (or asking twice
     * while it runs) shares the same run. A failed run is forgotten so it can be retried.
     */
    async generateDraft({ familyId = null, storyId = null, audioUrl = null, narratorName = 'Lola', preset = null }) {
      const input = { familyId, storyId, audioUrl, narratorName, preset };
      if (!storyId) return runPipeline(input);
      if (!drafts.has(storyId)) {
        const run = runPipeline(input);
        drafts.set(storyId, run);
        run.catch(() => drafts.delete(storyId));
      }
      return drafts.get(storyId);
    },

    /** "Save" on Review: keeps edited words in the story without approving it. */
    async saveDraft({
      story = null,
      familyId = null,
      transcript,
      scenes,
      narratorName = 'Lola',
      existingCount = 0,
    }) {
      const check = validateScenes(scenes);
      if (!check.valid) {
        throw new Error(check.error);
      }
      const base = await ensureBaseStory({ story, familyId, narratorName, existingCount });
      return storyRepository.saveStory({ ...base, transcript, scenes: check.scenes });
    },

    /** Renames a book and/or changes its cover; leaving out `cover` keeps the current one. */
    async updateBook({ story, title, cover }) {
      return storyRepository.saveStory({
        ...story,
        title: title?.trim() || story.title,
        ...(cover === undefined ? {} : { cover }),
      });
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
     * Enforces workflow rule: blocked until both story AND characters are approved.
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

    /**
     * "Ask" in the scene popup: a proposal for the scene's picture details, made from the
     * parent's request. Nothing is saved until the parent uses it and approves the story.
     */
    async reviseScene({ story, scene, request }) {
      if (!story?.id) {
        throw new Error('Record the story first, then ask for changes.');
      }
      const wish = typeof request === 'string' ? request.trim() : '';
      if (!wish) {
        throw new Error('Say what should change in this scene.');
      }
      return sceneAssistant.reviseScene({ storyId: story.id, scene, request: wish });
    },

    /**
     * "Generate" in the scene popup approves first: saves the current draft (with any edits)
     * as the approved story, then approves the characters if needed. Returns the story.
     */
    async prepareForPictures({ story = null, familyId = null, draft, narratorName = 'Lola', existingCount = 0 }) {
      const saved = await this.approveDraft({
        story,
        familyId,
        transcript: draft.transcript,
        transcriptData: draft.transcriptData ?? null,
        scenes: draft.scenes,
        narratorName,
        existingCount,
      });
      return areCharactersApproved(saved) ? saved : this.approveCharacters({ story: saved, characterIds: [] });
    },

    /**
     * Scene popup: the backend draws one scene with the built-in faces the parent chose.
     * `cast` is { [storyCharacterId]: { design, lifeStage } }. Each call makes a new version.
     */
    async makeScenePicture({ story, sceneId, cast = {} }) {
      if (!canGenerateColoringPages(story)) {
        throw new Error('Pictures can only be made after the story and its characters are approved.');
      }
      const scene = story.scenes?.find((s) => s.id === sceneId);
      if (!scene) {
        throw new Error(`Scene "${sceneId}" was not found on story "${story.id}".`);
      }
      const problem = sceneCastProblem(scene, cast, listStoryPeople(story));
      if (problem) throw new Error(problem);
      return coloringPages.generate({
        storyId: story.id,
        sceneId,
        cast: castToList(cast),
        // Demo story scenes: mock mode shows the saved page (the server reads this from the scene).
        preset: scene.details?.preset ?? null,
      });
    },

    async listScenePictures({ story, sceneId }) {
      return coloringPages.list({ storyId: story.id, sceneId });
    },

    async reviewScenePicture({ story, sceneId, generationId, status }) {
      return coloringPages.review({ storyId: story.id, sceneId, generationId, status });
    },

    /**
     * Illustrate and Read: a fresh link to each scene's kept coloring page
     * ({ [sceneId]: pageUrl }). Links expire, so they are fetched each time, not stored.
     * Scenes whose page cannot be loaded are left out and keep the sample drawing.
     */
    async loadScenePages({ story }) {
      if (!story?.id) return {};
      if (story.demoPages) return { ...story.demoPages }; // demo books ship their pages

      const kept = story.coloringPages ?? {};
      // Scenes with a saved choice, plus scenes that may have a page accepted in Review but no
      // saved choice yet (for example books saved before the choice was kept).
      const sceneIds = new Set([
        ...Object.keys(kept).filter((id) => kept[id]?.generationId),
        ...(story.scenes ?? []).map((s) => s.id).filter(Boolean),
      ]);
      if (!sceneIds.size) return {};
      const found = await Promise.all(
        [...sceneIds].map(async (sceneId) => {
          try {
            const history = await coloringPages.list({ storyId: story.id, sceneId });
            const chosen = kept[sceneId]?.generationId;
            const match = chosen
              ? history.find((p) => p.generationId === chosen)
              : history.find((p) => p.status === COLORING_PAGE_STATUS.ACCEPTED);
            return match?.pageUrl ? [sceneId, match.pageUrl] : null;
          } catch {
            return null;
          }
        }),
      );
      return Object.fromEntries(found.filter(Boolean));
    },

    /** Keeps the accepted page of each scene on the story ({ [sceneId]: page }). */
    async savePictures({ story, pages = {} }) {
      const next = Object.values(pages).reduce(
        (acc, page) => applyColoringPage(acc, toStoredColoringPage(page)),
        story,
      );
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

    /**
     * Autosave while coloring: keeps the child's fills, strokes and words without finishing the
     * book (Done still does that). Stories that are not saved yet are skipped.
     */
    async saveColoringProgress({ story, illustrations }) {
      if (!story?.id) return story ?? null;
      return storyRepository.saveStory({ ...story, illustrations });
    },

    async narrateScene({ familyId = null, storyId = null, sceneId, text, voiceId = null, language = 'en' }) {
      return voiceNarrator.synthesizeVoice({ familyId, storyId, sceneId, text, voiceId, language });
    },

    async uploadFile({ familyId, storyId = null, sceneId = null, kind = 'other', file }) {
      return fileStorage.uploadFile({ familyId, storyId, sceneId, kind, file });
    },

    async deleteStory({ storyId }) {
      if (!storyId) throw new Error('Story id is required.');
      return storyRepository.deleteStory({ storyId });
    },
  };
}
