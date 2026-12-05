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
import { appError } from '../domain/errors.js';
import { findPreset, isPresetId, presetDraft } from '../domain/demoPresets.js';
import {
  BUCKETS,
  artworkPath,
  assertFamilyOwnsPath,
  characterRefPath,
  recordingPath,
  scenePagePath,
  sceneRawPath,
} from '../domain/storagePaths.js';

const DEFAULT_SIGNED_URL_TTL_SECONDS = 3600;
const MAX_REVISION_REQUEST_LENGTH = 300;

const badRequest = (message) => Object.assign(new Error(message), { statusCode: 400 });
const FLAGGED_MESSAGE = 'This part has words that are not okay for young readers. Please change it.';

/**
 * Backend Hexagon Application Service.
 *
 * Core owns storage + persistence; AI adapters only receive/return
 * plain data or bytes and NEVER touch Supabase Storage or DB tables.
 */
export function createStoryService({
  storyRepository,
  fileStorage,
  speechToText,
  sceneDivider,
  illustrationGenerator,
  imageCleaner,
  scenePromptBuilder,
  builtinCharacterFaces,
  sceneReviser,
  stylePages = null, // the user's own style pages, sent as reference images when the prompt asks
  demoPages = null, // saved coloring pages of the demo presets (server/assets/demo)
  contentSafety = null, // severe words check; without it nothing is checked
  sendBuiltinFaces = false,
  signedUrlTtlSeconds = DEFAULT_SIGNED_URL_TTL_SECONDS,
}) {
  if (stylePages) assertPort('stylePages', stylePages);
  if (demoPages) assertPort('demoPages', demoPages);
  if (contentSafety) assertPort('contentSafety', contentSafety);
  assertPort('storyRepository', storyRepository);
  assertPort('fileStorage', fileStorage);
  assertPort('speechToText', speechToText);
  assertPort('sceneDivider', sceneDivider);
  assertPort('illustrationGenerator', illustrationGenerator);
  assertPort('imageCleaner', imageCleaner);
  assertPort('scenePromptBuilder', scenePromptBuilder);
  assertPort('builtinCharacterFaces', builtinCharacterFaces);
  assertPort('sceneReviser', sceneReviser);

  /* ── Content safety: severe words stop pictures until the part is changed ── */
  const sceneParts = (scenes = []) =>
    scenes.map((s, i) => ({ where: `scene:${s.position ?? i + 1}`, text: [s.text, s.textTl].filter(Boolean).join('\n') }));
  const titlePart = (title) => [{ where: 'title', text: title ?? '' }];
  const sceneWords = (scene) => `${scene?.text ?? ''}\n${scene?.textTl ?? ''}`;

  // A broken check counts as safe: the safety check never stops a story because it is down.
  const checkParts = async (parts) => {
    if (!contentSafety || !parts.length) return { flagged: false };
    try {
      return await contentSafety.check({ parts });
    } catch {
      console.warn('[safety] check failed, allowed');
      return { flagged: false };
    }
  };
  const flaggedError = ({ category, where }, extra = {}) => {
    console.warn('[safety] flagged', category, where); // never the words themselves
    return appError(422, 'CONTENT_FLAGGED', FLAGGED_MESSAGE, { category, where, ...extra });
  };
  const requireSafe = async (parts) => {
    const verdict = await checkParts(parts);
    if (verdict.flagged) throw flaggedError(verdict);
  };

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

  /**
   * Prompt, reference images and recorded characters for one coloring page.
   *
   * Scenes from the real SceneDivider carry structured details (`setting`, `characters`).
   * Their prompt comes from the ScenePromptBuilder and their reference images from the
   * reviewer's `cast`: [{ storyCharacterId: 'char_001', characterId?, design, lifeStage }].
   * With `characterId` the face is the saved character's stored image. Without it, the person
   * is described in words only, or by the built-in face when `sendBuiltinFaces` is on.
   * Older scenes without those details keep the previous behaviour (`visual` + `referencePaths`).
   *
   * Each reference is either { path } (private storage) or { design, lifeStage } (built-in).
   */
  const planScenePrompt = ({ familyId, story, scene, characters, referencePaths, cast }) => {
    const structured = typeof scene.setting === 'string' && Array.isArray(scene.characters);
    if (!structured) {
      return { prompt: scene.visual ?? scene.text, references: referencePaths.map((path) => ({ path })), characters };
    }
    if (referencePaths.length) {
      throw badRequest('This scene takes its reference images from `cast`; do not send `referencePaths`.');
    }
    const validEntry = (c) =>
      typeof c?.storyCharacterId === 'string' && (c.characterId == null || typeof c.characterId === 'string');
    if (!Array.isArray(cast) || !cast.every(validEntry)) {
      throw badRequest('`cast` must be a list of { storyCharacterId, characterId?, design, lifeStage }.');
    }

    const byStoryId = new Map(cast.map((c) => [c.storyCharacterId, c]));
    const castByStoryId = Object.fromEntries(
      cast.map((c) => [
        c.storyCharacterId,
        {
          design: c.design,
          lifeStage: c.lifeStage ?? c.life_stage,
          reference: Boolean(c.characterId) || sendBuiltinFaces,
        },
      ]),
    );
    let built;
    try {
      built = scenePromptBuilder.build(scene, story.storyCharacters ?? [], castByStoryId);
    } catch (err) {
      throw badRequest(err.message);
    }

    // A person without a cast entry (an animal, or someone described from the story's facts) has no saved image.
    const savedId = (storyCharacterId) => byStoryId.get(storyCharacterId)?.characterId ?? null;
    return {
      prompt: built.prompt,
      styleSet: built.styleSet ?? null,
      references: built.references.map(({ characterId, design, lifeStage, view }) =>
        savedId(characterId)
          ? { path: characterRefPath({ familyId, characterId: savedId(characterId), lifeStage, view }) }
          : { design, lifeStage },
      ),
      characters: built.characters.map(({ characterId, design, lifeStage }) => ({
        characterId: savedId(characterId) ?? (design ? `builtin:${design}` : `story:${characterId}`),
        lifeStage,
      })),
    };
  };

  /**
   * A problem with the story itself (4xx) keeps its message. Anything else is logged and told
   * in plain words. Either way the client gets what was heard, when there is a transcript.
   */
  const draftFailure = (err, transcript) => {
    const details = { ...err.details, ...(transcript?.length ? { transcript } : {}) };
    const extra = Object.keys(details).length ? details : undefined;
    if (err.statusCode >= 400 && err.statusCode < 500) return Object.assign(err, { details: extra });
    console.error('Story processing failed:', err);
    return appError(502, 'AI_UNAVAILABLE', 'Could not shape the story right now. Please try again.', extra);
  };

  /** Stores a demo preset's saved page as a ready coloring page (same paths and record as a generated one). */
  const saveDemoPage = async ({ familyId, storyId, sceneId, presetPage }) => {
    const bytes = await demoPages.load(presetPage.id, presetPage.page);
    const generationId = makeUuid();
    const rawPath = sceneRawPath({ familyId, sceneId, generationId });
    const pagePath = scenePagePath({ familyId, sceneId, generationId });
    // The saved page is already clean, so the "raw" and the cleaned page are the same picture.
    for (const path of [rawPath, pagePath]) {
      await fileStorage.uploadBytes({ bucket: BUCKETS.ILLUSTRATIONS, path, bytes, contentType: 'image/png' });
    }
    const record = buildColoringPageRecord({
      generationId,
      sceneId,
      status: COLORING_PAGE_STATUS.READY_FOR_REVIEW,
      rawPath,
      pagePath,
      width: 1024,
      height: 768,
      model: 'demo-preset',
      seed: 0,
      characters: [],
    });
    const saved = await storyRepository.saveColoringPage({ familyId, storyId, page: record });
    return hydrateColoringPage(saved);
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

    async deleteStory({ familyId, storyId }) {
      await requireOwnedStory(familyId, storyId);
      await storyRepository.deleteStory({ familyId, storyId });
      return { deleted: true, id: storyId };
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

      // Only words that changed are checked, so saving coloring makes no check at all.
      if (contentSafety) {
        const titleChanged = next.title !== existing.title;
        const oldScenes = new Map((existing.scenes ?? []).map((s) => [s.id, s]));
        const changedScenes = (next.scenes ?? []).filter((s) => sceneWords(s) !== sceneWords(oldScenes.get(s.id)));
        const oldNote = existing.storyNotes?.safety;
        const transcriptChanged = JSON.stringify(next.transcript ?? null) !== JSON.stringify(existing.transcript ?? null);
        const recheckRecording = oldNote?.flagged && oldNote.where === 'transcript' && transcriptChanged;
        if (!isStoryApproved(existing) && isStoryApproved(next)) {
          await requireSafe([...titlePart(next.title), ...sceneParts(next.scenes)]);
          if (next.storyNotes?.safety) next.storyNotes = { ...next.storyNotes, safety: null };
        } else {
          if (titleChanged) await requireSafe(titlePart(next.title));
          if (changedScenes.length && isStoryApproved(next)) {
            await requireSafe(sceneParts(next.scenes).filter((_, i) => changedScenes.includes(next.scenes[i])));
          } else if (changedScenes.length || recheckRecording) {
            // A draft always saves, so edits are never lost; the note says what still needs a change.
            let verdict = await checkParts(sceneParts(next.scenes));
            if (!verdict.flagged && oldNote?.flagged && oldNote.where === 'transcript') {
              verdict = recheckRecording
                ? await checkParts([{ where: 'transcript', text: [].concat(next.transcript ?? []).join('\n\n') }])
                : oldNote;
            }
            next.storyNotes = { ...(next.storyNotes ?? {}), safety: verdict.flagged ? verdict : null };
          }
        }
      }

      // A kid's flagged caption keeps its last saved words; the rest of the coloring is saved.
      let captionFlag = null;
      if (contentSafety && next.illustrations && typeof next.illustrations === 'object') {
        const oldCaption = (id) => existing.illustrations?.[id]?.caption ?? '';
        let pending = Object.entries(next.illustrations)
          .filter(([id, art]) => typeof art?.caption === 'string' && art.caption.trim() && art.caption.trim() !== oldCaption(id).trim())
          .map(([id, art]) => ({ where: `caption:${id}`, text: art.caption }));
        while (pending.length) {
          const verdict = await checkParts(pending);
          if (!verdict.flagged) break;
          captionFlag ??= verdict;
          const id = verdict.where.slice('caption:'.length);
          next.illustrations = { ...next.illustrations, [id]: { ...next.illustrations[id], caption: oldCaption(id) } };
          pending = pending.filter((p) => p.where !== verdict.where);
        }
      }

      const saved = await storyRepository.saveStory(next);
      // The saved story rides along, so the app keeps the coloring that was saved.
      if (captionFlag) throw flaggedError(captionFlag, { story: await hydrateStory(saved) });
      return hydrateStory(saved);
    },

    /**
     * Loads private recording bytes → SpeechToText → SceneDivider →
     * validates 4 scenes (dropping sentence_start/sentence_end) → persists to DB.
     * The transcript of a story without scenes is stored before dividing, so a failure
     * does not lose it.
     */
    async transcribeAndDivideStory({ familyId, storyId, preset = null }) {
      if (preset != null && !isPresetId(preset)) throw badRequest(`Unknown demo story "${preset}".`);
      const story = await requireOwnedStory(familyId, storyId);

      // The "Try a demo story" button: the premade story's Tagalog lines stand in for a recording.
      let transcriptData;
      if (preset) {
        const text = presetDraft(preset).scenes.map((s) => s.textTl).join('\n\n');
        transcriptData = { text, words: [] };
      } else {
        const audioBytes = story.audio_path
          ? await fileStorage.downloadBytes({ bucket: BUCKETS.RECORDINGS, path: story.audio_path })
          : new Uint8Array();
        try {
          transcriptData = await speechToText.transcribe(audioBytes);
        } catch (err) {
          throw draftFailure(err);
        }
      }

      const heard = {
        ...story,
        transcript: transcriptData.text
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean),
        transcriptData,
        word_timings: transcriptData.words ?? null,
      };
      if (!story.scenes?.length) {
        await storyRepository.saveStory({ ...heard, updatedAt: new Date().toISOString() });
      }

      // A demo story (the button, or the storyteller said "Goldilocks") skips the story model.
      const premade = presetDraft(preset ?? findPreset(transcriptData.text)?.id);
      // Checked while the story model works, so the safety check adds no wait.
      const heardCheck = premade || !contentSafety ? null : checkParts([{ where: 'transcript', text: transcriptData.text }]);
      let divided;
      let notes;
      try {
        const answer = premade ?? (await sceneDivider.divide(transcriptData));
        notes = answer?.notes ?? null; // questions for the parent, misheard words, plans
        divided = validateAndPrepareScenes(answer);
      } catch (err) {
        throw draftFailure(err, heard.transcript);
      }
      const { title, characters, scenes } = divided;
      const keepTitle = !premade && story.title && story.title !== 'Untitled Tale';
      const finalTitle = keepTitle ? story.title : title;

      // Only a flagged recording checks the scenes too, to point the parent at the right one.
      let safety = null;
      const heardVerdict = heardCheck ? await heardCheck : { flagged: false };
      if (heardVerdict.flagged) {
        const inScenes = await checkParts([...titlePart(finalTitle), ...sceneParts(scenes)]);
        safety = inScenes.flagged ? inScenes : heardVerdict;
      }

      const saved = await storyRepository.saveStory({
        ...heard,
        title: finalTitle,
        storyCharacters: characters,
        storyNotes: contentSafety ? { ...(notes ?? {}), safety } : notes,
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
      await requireSafe([...titlePart(validated.title), ...sceneParts(validated.scenes)]);
      const saved = await storyRepository.saveStory({
        ...story,
        // Passed the check: an old note (say, from the recording) no longer applies.
        ...(story.storyNotes?.safety ? { storyNotes: { ...story.storyNotes, safety: null } } : {}),
        title: validated.title,
        storyCharacters: validated.characters,
        scenes: validated.scenes,
        storyApproved: true,
        status: story.charactersApproved ? STORY_STATUS.CHARACTERS_APPROVED : STORY_STATUS.REVIEWED,
        updatedAt: new Date().toISOString(),
      });
      return hydrateStory(saved);
    },

    /**
     * "Ask": applies a parent's request to one scene's picture details. `scene` is the
     * reviewer's current draft of that scene, which may hold unsaved edits. The result is a
     * proposal only: nothing is saved, and the storyteller's words never change.
     */
    async reviseScene({ familyId, storyId, sceneId, scene, request }) {
      const story = await requireOwnedStory(familyId, storyId);
      const stored = story.scenes?.find((s) => s.id === sceneId);
      if (!stored) {
        const err = new Error(`Scene "${sceneId}" not found on story "${storyId}".`);
        err.statusCode = 404;
        throw err;
      }
      const wish = typeof request === 'string' ? request.trim() : '';
      if (!wish || wish.length > MAX_REVISION_REQUEST_LENGTH) {
        throw badRequest(`Say what should change, in 1 to ${MAX_REVISION_REQUEST_LENGTH} characters.`);
      }
      await requireSafe([{ where: 'request', text: wish }]);
      const base = scene && typeof scene === 'object' ? scene : stored;
      if (typeof base.setting !== 'string' || !Array.isArray(base.characters)) {
        throw badRequest('This scene has no picture details to change.');
      }

      let proposal;
      try {
        proposal = await sceneReviser.revise({ scene: base, storyCharacters: story.storyCharacters ?? [], request: wish });
      } catch {
        const err = new Error('Could not change the scene right now. Please try again.');
        err.statusCode = 502;
        throw err;
      }
      const { visual, characters, setting, time, objects } = proposal;
      return {
        ...base,
        visual,
        characters,
        setting,
        time,
        objects,
        id: stored.id,
        position: stored.position,
        text: base.text ?? stored.text,
      };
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
    async generateSceneColoringPage({ familyId, storyId, sceneId, characters = [], referencePaths = [], cast = [] }) {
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

      // A demo preset scene already has its page: save it like a generated one, no image model.
      const presetPage = scene.details?.preset;
      if (presetPage && demoPages) return saveDemoPage({ familyId, storyId, sceneId, presetPage });
      await requireSafe([...titlePart(story.title), ...sceneParts([scene])]);

      const plan = planScenePrompt({ familyId, story, scene, characters, referencePaths, cast });

      if (plan.references.length > MAX_REFERENCE_IMAGES) {
        throw badRequest(`At most ${MAX_REFERENCE_IMAGES} character reference images are allowed.`);
      }

      const characterImages = await Promise.all(
        plan.references.map(({ path, design, lifeStage }) => {
          if (!path) return builtinCharacterFaces.load(design, lifeStage);
          assertFamilyOwnsPath(familyId, path);
          return fileStorage.downloadBytes({ bucket: BUCKETS.ILLUSTRATIONS, path });
        }),
      );
      // The style pages come first, because the prompt calls them "the reference images".
      let styleImages = [];
      if (plan.styleSet) {
        if (!stylePages) throw new Error('This prompt needs style pages, but no style pages are set up.');
        styleImages = await stylePages.load(plan.styleSet);
      }
      const referenceImages = [...styleImages, ...characterImages];

      const generationId = makeUuid();
      const rawPath = sceneRawPath({ familyId, sceneId, generationId });
      const pagePath = scenePagePath({ familyId, sceneId, generationId });

      try {
        const generated = await illustrationGenerator.generate(plan.prompt, referenceImages);
        const rawBytes = generated instanceof Uint8Array ? generated : generated.bytes;
        const model = generated instanceof Uint8Array ? 'flux-2-klein-4b' : (generated.model ?? 'flux-2-klein-4b');
        const seed = generated instanceof Uint8Array ? 0 : (generated.seed ?? 0);
        const width = generated instanceof Uint8Array ? 1024 : (generated.width ?? 1024);
        const height = generated instanceof Uint8Array ? 1024 : (generated.height ?? 1024);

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
          width,
          height,
          model,
          seed,
          characters: plan.characters,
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
          characters: plan.characters,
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
