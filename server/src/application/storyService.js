import { assertPort } from '../domain/ports.js';
import {
  COLORING_PAGE_STATUS,
  MAX_REFERENCE_IMAGES,
  STORY_STATUS,
  buildColoringPageRecord,
  canGenerateColoringPages,
  isStoryApproved,
  makeUuid,
  mimeTypeToAudioExt,
  validateAndPrepareScenes,
  validateColoringPageReviewStatus,
} from '../domain/entities.js';
import {
  BUCKETS,
  artworkPath,
  assertFamilyOwnsPath,
  recordingPath,
  scenePagePath,
  sceneRawPath,
} from '../domain/storagePaths.js';

const DEFAULT_SIGNED_URL_TTL_SECONDS = 3600;

/**
 * Backend Hexagon Application Service.
 *
 * Core owns storage + persistence; Doria's AI adapters only receive/return
 * plain data or bytes and NEVER touch Supabase Storage or DB tables.
 */
export function createStoryService({
  storyRepository,
  fileStorage,
  speechToText,
  sceneDivider,
  illustrationGenerator,
  imageCleaner,
  signedUrlTtlSeconds = DEFAULT_SIGNED_URL_TTL_SECONDS,
}) {
  assertPort('storyRepository', storyRepository);
  assertPort('fileStorage', fileStorage);
  assertPort('speechToText', speechToText);
  assertPort('sceneDivider', sceneDivider);
  assertPort('illustrationGenerator', illustrationGenerator);
  assertPort('imageCleaner', imageCleaner);

  const hydrateStory = async (story) => {
    if (!story) return null;
    const audioUrl = story.audio_path
      ? await fileStorage.createSignedUrl({
          bucket: BUCKETS.RECORDINGS,
          path: story.audio_path,
          expiresInSeconds: signedUrlTtlSeconds,
        })
      : (story.audioUrl ?? null);
    return { ...story, audioUrl };
  };

  const hydrateColoringPage = async (page) => {
    if (!page || page.status === COLORING_PAGE_STATUS.FAILED) {
      return { ...page, rawUrl: null, pageUrl: null };
    }
    const [rawUrl, pageUrl] = await Promise.all([
      page.raw_path
        ? fileStorage.createSignedUrl({
            bucket: BUCKETS.ILLUSTRATIONS,
            path: page.raw_path,
            expiresInSeconds: signedUrlTtlSeconds,
          })
        : null,
      page.page_path
        ? fileStorage.createSignedUrl({
            bucket: BUCKETS.ILLUSTRATIONS,
            path: page.page_path,
            expiresInSeconds: signedUrlTtlSeconds,
          })
        : null,
    ]);
    return { ...page, rawUrl, pageUrl };
  };

  const requireOwnedStory = async (familyId, storyId) => {
    const story = await storyRepository.getStoryById({ familyId, storyId });
    if (!story || story.familyId !== familyId) {
      const err = new Error(`Story "${storyId}" not found for this family.`);
      err.statusCode = 404;
      throw err;
    }
    return story;
  };

  return {
    async listFamilyStories({ familyId }) {
      const stories = await storyRepository.listStories({ familyId });
      return Promise.all(stories.map(hydrateStory));
    },

    async getStory({ familyId, storyId }) {
      const story = await requireOwnedStory(familyId, storyId);
      return hydrateStory(story);
    },

    async createStoryFromRecording({
      familyId,
      audioBuffer = null,
      mimeType = 'audio/webm',
      durationSeconds = 0,
      promptId = null,
      title = 'Untitled Tale',
      narratorName = 'Lola',
    }) {
      const storyId = makeUuid();
      let audioPath = null;

      if (audioBuffer && audioBuffer.byteLength > 0) {
        const ext = mimeTypeToAudioExt(mimeType);
        audioPath = recordingPath({ familyId, storyId, ext });
        await fileStorage.uploadBytes({
          bucket: BUCKETS.RECORDINGS,
          path: audioPath,
          bytes: audioBuffer,
          contentType: mimeType || 'audio/webm',
        });
      }

      const created = await storyRepository.createStory({
        id: storyId,
        familyId,
        title,
        narratorName,
        promptId,
        durationSeconds: Number(durationSeconds) || 0,
        audio_path: audioPath,
        status: STORY_STATUS.RECORDED,
        storyApproved: false,
        charactersApproved: false,
        createdAt: new Date().toISOString(),
      });

      return hydrateStory(created);
    },

    async saveStory({ familyId, storyId, patch }) {
      const existing = await requireOwnedStory(familyId, storyId);
      const next = {
        ...existing,
        ...patch,
        id: existing.id,
        familyId: existing.familyId,
        // Never allow client to overwrite storage path with a signed URL
        audio_path: existing.audio_path ?? null,
        updatedAt: new Date().toISOString(),
      };
      delete next.audioUrl;

      const saved = await storyRepository.saveStory(next);
      return hydrateStory(saved);
    },

    /**
     * Loads private recording bytes → Doria SpeechToText → Doria SceneDivider →
     * validates 4 scenes (dropping sentence_start/sentence_end) → persists to DB.
     */
    async transcribeAndDivideStory({ familyId, storyId }) {
      const story = await requireOwnedStory(familyId, storyId);

      const audioBytes = story.audio_path
        ? await fileStorage.downloadBytes({ bucket: BUCKETS.RECORDINGS, path: story.audio_path })
        : new Uint8Array();

      const transcriptData = await speechToText.transcribe(audioBytes);
      const rawDivided = await sceneDivider.divide(transcriptData);
      const { title, characters, scenes } = validateAndPrepareScenes(rawDivided);

      const saved = await storyRepository.saveStory({
        ...story,
        title: story.title && story.title !== 'Untitled Tale' ? story.title : title,
        storyCharacters: characters,
        transcript: transcriptData.text
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean),
        transcriptData,
        word_timings: transcriptData.words ?? null,
        scenes,
        updatedAt: new Date().toISOString(),
      });

      return hydrateStory(saved);
    },

    /** The reviewer may correct scenes and story characters before approving. */
    async approveStoryDraft({ familyId, storyId, scenes, title, characters }) {
      const story = await requireOwnedStory(familyId, storyId);
      const validated = validateAndPrepareScenes({
        title: title ?? story.title,
        characters: characters ?? story.storyCharacters,
        scenes,
      });
      const saved = await storyRepository.saveStory({
        ...story,
        title: validated.title,
        storyCharacters: validated.characters,
        scenes: validated.scenes,
        storyApproved: true,
        status: story.charactersApproved ? STORY_STATUS.CHARACTERS_APPROVED : STORY_STATUS.REVIEWED,
        updatedAt: new Date().toISOString(),
      });
      return hydrateStory(saved);
    },

    async approveStoryCharacters({ familyId, storyId, characterIds = [] }) {
      const story = await requireOwnedStory(familyId, storyId);
      const saved = await storyRepository.saveStory({
        ...story,
        approvedCharacterIds: [...characterIds],
        charactersApproved: true,
        status: isStoryApproved(story) ? STORY_STATUS.CHARACTERS_APPROVED : story.status,
        updatedAt: new Date().toISOString(),
      });
      return hydrateStory(saved);
    },

    /**
     * Generates (or regenerates) a single scene's coloring page with a brand-new generationId.
     * Enforces workflow rule: story AND characters must be approved first.
     */
    async generateSceneColoringPage({ familyId, storyId, sceneId, characters = [], referencePaths = [] }) {
      const story = await requireOwnedStory(familyId, storyId);

      if (!canGenerateColoringPages(story)) {
        const err = new Error('Final coloring pages require both story approval and character approval first.');
        err.statusCode = 409;
        throw err;
      }

      const scene = story.scenes?.find((s) => s.id === sceneId);
      if (!scene) {
        const err = new Error(`Scene "${sceneId}" not found on story "${storyId}".`);
        err.statusCode = 404;
        throw err;
      }

      if (referencePaths.length > MAX_REFERENCE_IMAGES) {
        const err = new Error(`At most ${MAX_REFERENCE_IMAGES} character reference images are allowed.`);
        err.statusCode = 400;
        throw err;
      }

      const referenceImages = await Promise.all(
        referencePaths.map((refPath) => {
          assertFamilyOwnsPath(familyId, refPath);
          return fileStorage.downloadBytes({ bucket: BUCKETS.ILLUSTRATIONS, path: refPath });
        }),
      );

      const generationId = makeUuid();
      const rawPath = sceneRawPath({ familyId, sceneId, generationId });
      const pagePath = scenePagePath({ familyId, sceneId, generationId });

      try {
        const generated = await illustrationGenerator.generate(scene.visual ?? scene.text, referenceImages);
        const rawBytes = generated instanceof Uint8Array ? generated : generated.bytes;
        const model = generated instanceof Uint8Array ? 'flux-2-klein-4b' : (generated.model ?? 'flux-2-klein-4b');
        const seed = generated instanceof Uint8Array ? 0 : (generated.seed ?? 0);

        await fileStorage.uploadBytes({
          bucket: BUCKETS.ILLUSTRATIONS,
          path: rawPath,
          bytes: rawBytes,
          contentType: 'image/jpeg',
        });

        const cleanPngBytes = await imageCleaner.clean(rawBytes);

        await fileStorage.uploadBytes({
          bucket: BUCKETS.ILLUSTRATIONS,
          path: pagePath,
          bytes: cleanPngBytes,
          contentType: 'image/png',
        });

        const record = buildColoringPageRecord({
          generationId,
          sceneId,
          status: COLORING_PAGE_STATUS.READY_FOR_REVIEW,
          rawPath,
          pagePath,
          width: 1024,
          height: 1024,
          model,
          seed,
          characters,
        });

        const saved = await storyRepository.saveColoringPage({ familyId, storyId, page: record });
        return hydrateColoringPage(saved);
      } catch (err) {
        const failed = buildColoringPageRecord({
          generationId,
          sceneId,
          status: COLORING_PAGE_STATUS.FAILED,
          rawPath: null,
          pagePath: null,
          characters,
          errorMessage: err?.message || 'Coloring page generation failed',
        });
        await storyRepository.saveColoringPage({ familyId, storyId, page: failed });
        return hydrateColoringPage(failed);
      }
    },

    async listSceneColoringPages({ familyId, storyId, sceneId }) {
      await requireOwnedStory(familyId, storyId);
      const pages = await storyRepository.listColoringPages({ familyId, storyId, sceneId });
      return Promise.all(pages.map(hydrateColoringPage));
    },

    async reviewColoringPage({ familyId, storyId, sceneId, generationId, status }) {
      await requireOwnedStory(familyId, storyId);
      const validStatus = validateColoringPageReviewStatus(status);
      const updated = await storyRepository.updateColoringPageStatus({
        familyId,
        storyId,
        sceneId,
        generationId,
        status: validStatus,
      });
      if (!updated) {
        const err = new Error(`Coloring page "${generationId}" not found.`);
        err.statusCode = 404;
        throw err;
      }
      return hydrateColoringPage(updated);
    },

    async saveSceneArtwork({ familyId, storyId, sceneId, bytes, mimeType = 'image/png' }) {
      const story = await requireOwnedStory(familyId, storyId);
      const scene = story.scenes?.find((s) => s.id === sceneId);
      if (!scene) {
        const err = new Error(`Scene "${sceneId}" not found on story "${storyId}".`);
        err.statusCode = 404;
        throw err;
      }
      if (!bytes || bytes.byteLength === 0) {
        const err = new Error('Artwork image file is required.');
        err.statusCode = 400;
        throw err;
      }

      const artworkId = makeUuid();
      const path = artworkPath({ familyId, sceneId, artworkId });
      await fileStorage.uploadBytes({
        bucket: BUCKETS.ARTWORKS,
        path,
        bytes,
        contentType: mimeType || 'image/png',
      });

      const saved = await storyRepository.saveArtwork({
        id: artworkId,
        familyId,
        sceneId,
        artwork_path: path,
        createdAt: new Date().toISOString(),
      });

      const artworkUrl = await fileStorage.createSignedUrl({
        bucket: BUCKETS.ARTWORKS,
        path: saved.artwork_path,
        expiresInSeconds: signedUrlTtlSeconds,
      });

      return { ...saved, artworkUrl };
    },

    async listSceneArtworks({ familyId, storyId, sceneId }) {
      await requireOwnedStory(familyId, storyId);
      const items = await storyRepository.listArtworks({ familyId, sceneId });
      return Promise.all(
        items.map(async (item) => ({
          ...item,
          artworkUrl: await fileStorage.createSignedUrl({
            bucket: BUCKETS.ARTWORKS,
            path: item.artwork_path,
            expiresInSeconds: signedUrlTtlSeconds,
          }),
        })),
      );
    },

    async uploadScopedFile({ familyId, storyId = null, sceneId = null, kind = 'artwork', bytes, mimeType = 'image/png' }) {
      let bucket = BUCKETS.ARTWORKS;
      let path;

      if (kind === 'recording') {
        bucket = BUCKETS.RECORDINGS;
        path = recordingPath({ familyId, storyId: storyId ?? makeUuid(), ext: mimeTypeToAudioExt(mimeType) });
      } else {
        bucket = BUCKETS.ARTWORKS;
        path = artworkPath({ familyId, sceneId: sceneId ?? makeUuid(), artworkId: makeUuid() });
      }

      await fileStorage.uploadBytes({
        bucket,
        path,
        bytes,
        contentType: mimeType,
      });

      const url = await fileStorage.createSignedUrl({
        bucket,
        path,
        expiresInSeconds: signedUrlTtlSeconds,
      });

      return { bucket, key: `${bucket}/${path}`, path, url };
    },

    async getSignedFileUrl({ familyId, bucket, path }) {
      if (!Object.values(BUCKETS).includes(bucket)) {
        const err = new Error(`Unknown storage bucket "${bucket}".`);
        err.statusCode = 400;
        throw err;
      }
      assertFamilyOwnsPath(familyId, path);
      return fileStorage.createSignedUrl({
        bucket,
        path,
        expiresInSeconds: signedUrlTtlSeconds,
      });
    },
  };
}
