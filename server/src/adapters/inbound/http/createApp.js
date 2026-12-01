import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { assertPort } from '../../../domain/ports.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB max audio/image upload
});

const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/**
 * Express HTTP Inbound Adapter (driving adapter).
 * Exposes routes for auth, families, customizable family characters (defaults + custom),
 * stories, workflow approvals, coloring page storage/review, artworks, and signed URLs.
 */
export function createApp({ storyService, familyService, characterService = null, authVerifier, corsOrigin = '*' }) {
  assertPort('authVerifier', authVerifier);

  const app = express();
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: '5mb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'litale-backend' });
  });

  // ── Onboarding: JWT-only (does not require existing family membership yet) ──
  app.post(
    '/api/families',
    asyncRoute(async (req, res) => {
      const user = await authVerifier.verifyUserOnly(req);
      const created = await familyService.createFamily({
        userId: user.id,
        familyName: req.body?.name,
        displayName: req.body?.displayName || user.name,
        role: req.body?.role || 'storyteller',
        voiceId: req.body?.voiceId ?? null,
      });
      res.status(201).json(created);
    }),
  );

  // ── Family-scoped auth middleware for all remaining /api/* routes ───────────
  app.use(
    '/api',
    asyncRoute(async (req, _res, next) => {
      req.user = await authVerifier.verifyRequest(req);
      next();
    }),
  );

  // ── Auth & Families ─────────────────────────────────────────────────────────
  app.get('/api/auth/me', (req, res) => {
    res.json(req.user);
  });

  app.get(
    '/api/families/me',
    asyncRoute(async (req, res) => {
      const data = await familyService.getMyFamily({ familyId: req.user.familyId });
      res.json(data);
    }),
  );

  app.post(
    '/api/families/members',
    asyncRoute(async (req, res) => {
      const member = await familyService.addMember({
        familyId: req.user.familyId,
        userId: req.body?.userId,
        displayName: req.body?.displayName,
        role: req.body?.role || 'storyteller',
        voiceId: req.body?.voiceId ?? null,
      });
      res.status(201).json(member);
    }),
  );

  // ── Stories & Recordings ────────────────────────────────────────────────────
  app.get(
    '/api/stories',
    asyncRoute(async (req, res) => {
      const stories = await storyService.listFamilyStories({ familyId: req.user.familyId });
      res.json(stories);
    }),
  );

  app.post(
    '/api/stories',
    upload.single('audio'),
    asyncRoute(async (req, res) => {
      const story = await storyService.createStoryFromRecording({
        familyId: req.user.familyId,
        audioBuffer: req.file?.buffer ?? null,
        mimeType: req.file?.mimetype ?? 'audio/webm',
        durationSeconds: Number(req.body.durationSeconds ?? 0),
        promptId: req.body.promptId || null,
        title: req.body.title || 'Untitled Tale',
        narratorName: req.body.narratorName || req.user.name,
      });
      res.status(201).json(story);
    }),
  );

  app.get(
    '/api/stories/:id',
    asyncRoute(async (req, res) => {
      const story = await storyService.getStory({
        familyId: req.user.familyId,
        storyId: req.params.id,
      });
      res.json(story);
    }),
  );

  app.put(
    '/api/stories/:id',
    asyncRoute(async (req, res) => {
      const saved = await storyService.saveStory({
        familyId: req.user.familyId,
        storyId: req.params.id,
        patch: req.body ?? {},
      });
      res.json(saved);
    }),
  );

  // ── Story Workflow (SpeechToText → SceneDivider, Approvals) ─────────────────
  app.post(
    '/api/stories/:id/process',
    asyncRoute(async (req, res) => {
      const story = await storyService.transcribeAndDivideStory({
        familyId: req.user.familyId,
        storyId: req.params.id,
      });
      res.json(story);
    }),
  );

  app.post(
    '/api/stories/:id/approve-story',
    asyncRoute(async (req, res) => {
      const story = await storyService.approveStoryDraft({
        familyId: req.user.familyId,
        storyId: req.params.id,
        title: req.body?.title,
        scenes: req.body?.scenes,
        characters: req.body?.characters,
      });
      res.json(story);
    }),
  );

  app.post(
    '/api/stories/:id/approve-characters',
    asyncRoute(async (req, res) => {
      const story = await storyService.approveStoryCharacters({
        familyId: req.user.familyId,
        storyId: req.params.id,
        characterIds: req.body?.characterIds ?? [],
      });
      res.json(story);
    }),
  );

  // ── Coloring Pages (per scene, append-only per generationId) ────────────────
  app.post(
    '/api/stories/:id/scenes/:sceneId/coloring-pages',
    asyncRoute(async (req, res) => {
      const page = await storyService.generateSceneColoringPage({
        familyId: req.user.familyId,
        storyId: req.params.id,
        sceneId: req.params.sceneId,
        characters: req.body?.characters ?? [],
        referencePaths: req.body?.referencePaths ?? [],
        cast: req.body?.cast ?? [],
      });
      res.status(201).json(page);
    }),
  );

  app.get(
    '/api/stories/:id/scenes/:sceneId/coloring-pages',
    asyncRoute(async (req, res) => {
      const pages = await storyService.listSceneColoringPages({
        familyId: req.user.familyId,
        storyId: req.params.id,
        sceneId: req.params.sceneId,
      });
      res.json(pages);
    }),
  );

  app.patch(
    '/api/stories/:id/scenes/:sceneId/coloring-pages/:generationId',
    asyncRoute(async (req, res) => {
      const updated = await storyService.reviewColoringPage({
        familyId: req.user.familyId,
        storyId: req.params.id,
        sceneId: req.params.sceneId,
        generationId: req.params.generationId,
        status: req.body?.status,
      });
      res.json(updated);
    }),
  );

  // ── Child Artworks (private "artworks" bucket + signed URLs) ────────────────
  app.post(
    '/api/stories/:id/scenes/:sceneId/artworks',
    upload.single('file'),
    asyncRoute(async (req, res) => {
      const saved = await storyService.saveSceneArtwork({
        familyId: req.user.familyId,
        storyId: req.params.id,
        sceneId: req.params.sceneId,
        bytes: req.file?.buffer,
        mimeType: req.file?.mimetype || 'image/png',
      });
      res.status(201).json(saved);
    }),
  );

  app.get(
    '/api/stories/:id/scenes/:sceneId/artworks',
    asyncRoute(async (req, res) => {
      const items = await storyService.listSceneArtworks({
        familyId: req.user.familyId,
        storyId: req.params.id,
        sceneId: req.params.sceneId,
      });
      res.json(items);
    }),
  );

  // ── Family Characters (defaults + customizable per life stage & expression) ──
  if (characterService) {
    app.get('/api/characters/options', (_req, res) => {
      res.json(characterService.getOptions());
    });

    app.get(
      '/api/characters',
      asyncRoute(async (req, res) => {
        const characters = await characterService.listFamilyCharacters({ familyId: req.user.familyId });
        res.json(characters);
      }),
    );

    app.post(
      '/api/characters',
      asyncRoute(async (req, res) => {
        const created = await characterService.createCharacter({
          familyId: req.user.familyId,
          name: req.body?.name,
          design: req.body?.design,
          defaultExpression: req.body?.defaultExpression,
          stages: req.body?.stages,
        });
        res.status(201).json(created);
      }),
    );

    app.get(
      '/api/characters/:id',
      asyncRoute(async (req, res) => {
        const character = await characterService.getCharacter({
          familyId: req.user.familyId,
          characterId: req.params.id,
        });
        res.json(character);
      }),
    );

    app.put(
      '/api/characters/:id',
      asyncRoute(async (req, res) => {
        const saved = await characterService.updateCharacter({
          familyId: req.user.familyId,
          characterId: req.params.id,
          patch: req.body ?? {},
        });
        res.json(saved);
      }),
    );

    app.patch(
      '/api/characters/:id/stages/:lifeStage',
      asyncRoute(async (req, res) => {
        const saved = await characterService.updateCharacterStage({
          familyId: req.user.familyId,
          characterId: req.params.id,
          lifeStage: req.params.lifeStage,
          traits: req.body ?? {},
        });
        res.json(saved);
      }),
    );

    app.post(
      '/api/characters/:id/reset',
      asyncRoute(async (req, res) => {
        const reset = await characterService.resetDefaultCharacter({
          familyId: req.user.familyId,
          characterId: req.params.id,
        });
        res.json(reset);
      }),
    );

    app.delete(
      '/api/characters/:id',
      asyncRoute(async (req, res) => {
        const result = await characterService.deleteCharacter({
          familyId: req.user.familyId,
          characterId: req.params.id,
        });
        res.json(result);
      }),
    );

    app.post(
      '/api/characters/:id/references',
      upload.single('file'),
      asyncRoute(async (req, res) => {
        if (!req.file?.buffer) {
          return res.status(400).json({ error: 'Missing reference PNG file.' });
        }
        const saved = await characterService.uploadCharacterReference({
          familyId: req.user.familyId,
          characterId: req.params.id,
          lifeStage: req.body?.lifeStage,
          view: req.body?.view || 'face',
          bytes: req.file.buffer,
        });
        return res.status(201).json(saved);
      }),
    );
  }

  // ── Private File Storage (short-lived signed URLs) ──────────────────────────
  app.post(
    '/api/files',
    upload.single('file'),
    asyncRoute(async (req, res) => {
      if (!req.file?.buffer) {
        return res.status(400).json({ error: 'Missing file upload.' });
      }
      const result = await storyService.uploadScopedFile({
        familyId: req.user.familyId,
        storyId: req.body.storyId || null,
        sceneId: req.body.sceneId || null,
        kind: req.body.kind || 'artwork',
        bytes: req.file.buffer,
        mimeType: req.file.mimetype || 'application/octet-stream',
      });
      return res.status(201).json(result);
    }),
  );

  app.get(
    '/api/files/:key',
    asyncRoute(async (req, res) => {
      const key = decodeURIComponent(req.params.key);
      const slash = key.indexOf('/');
      if (slash <= 0) {
        return res.status(400).json({ error: 'Expected key format "<bucket>/<path>".' });
      }
      const bucket = key.slice(0, slash);
      const path = key.slice(slash + 1);
      const url = await storyService.getSignedFileUrl({
        familyId: req.user.familyId,
        bucket,
        path,
      });
      return res.json({ url });
    }),
  );

  // Centralized error handler
  app.use((err, _req, res, _next) => {
    const status = err.statusCode ?? 500;
    res.status(status).json({ error: err.message || 'Internal server error' });
  });

  return app;
}
