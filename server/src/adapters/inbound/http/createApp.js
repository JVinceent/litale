import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { assertPort } from '../../../domain/ports.js';
import { createRateLimits } from './rateLimit.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB max audio/image upload
});

const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/**
 * Express HTTP Inbound Adapter (driving adapter).
 * Exposes main-repo owned routes: auth, families, stories, workflow approvals,
 * coloring page storage/review, artworks, and private signed URLs.
 * Character CRUD routes are omitted until the FamilyCharacters service is finalized.
 */
export function createApp({
  storyService,
  familyService,
  authService = null,
  narrationService = null,
  authVerifier,
  signedFileReader = null,
  corsOrigin = '*',
  rateLimits = createRateLimits(),
}) {
  assertPort('authVerifier', authVerifier);

  const app = express();
  app.use(cors({ origin: corsOrigin }));
  // After CORS, so the browser can read a refusal. /health is outside /api and never limited.
  app.use('/api', rateLimits('general'));
  app.use(express.json({ limit: '5mb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'litale-backend' });
  });

  // ── Public Auth (signup, login, token refresh, logout) ──────────────────────
  if (authService) {
    app.post(
      '/api/auth/signup',
      rateLimits('signup'),
      asyncRoute(async (req, res) => {
        const result = await authService.signUp({
          email: req.body?.email,
          password: req.body?.password,
          name: req.body?.name,
        });
        res.status(201).json(result);
      }),
    );

    app.post(
      '/api/auth/login',
      rateLimits('login'),
      asyncRoute(async (req, res) => {
        const result = await authService.login({
          email: req.body?.email,
          password: req.body?.password,
        });
        res.json(result);
      }),
    );

    app.post(
      '/api/auth/refresh',
      asyncRoute(async (req, res) => {
        const result = await authService.refresh({
          refreshToken: req.body?.refreshToken,
        });
        res.json(result);
      }),
    );

    app.post(
      '/api/auth/logout',
      asyncRoute(async (req, res) => {
        const header = req.headers?.authorization ?? '';
        const accessToken = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
        const result = await authService.logout({
          accessToken,
          refreshToken: req.body?.refreshToken ?? null,
        });
        res.json(result);
      }),
    );
  }

  // Memory storage only: serve its signed URLs so images load in the browser during local
  // development. Supabase serves its own signed URLs, so this route is not mounted there.
  if (signedFileReader) {
    app.get(
      /^\/mock-signed\/([^/]+)\/(.+)$/,
      asyncRoute(async (req, res) => {
        const { bytes, contentType } = await signedFileReader.readSignedFile({
          bucket: req.params[0],
          path: req.params[1],
          exp: req.query.exp,
        });
        res.type(contentType).send(Buffer.from(bytes));
      }),
    );
  }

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

  app.post(
    '/api/families/join',
    rateLimits('join'),
    asyncRoute(async (req, res) => {
      const user = await authVerifier.verifyUserOnly(req);
      const joined = await familyService.joinFamilyByCode({
        userId: user.id,
        inviteCode: req.body?.inviteCode,
        displayName: req.body?.displayName || user.name,
        role: req.body?.role || 'storyteller',
        voiceId: req.body?.voiceId ?? null,
      });
      res.status(200).json(joined);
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

  app.patch(
    '/api/families/me',
    asyncRoute(async (req, res) => {
      const updated = await familyService.renameFamily({
        familyId: req.user.familyId,
        name: req.body?.name,
      });
      res.json(updated);
    }),
  );

  app.get(
    '/api/families/stats',
    asyncRoute(async (req, res) => {
      const stats = await familyService.getFamilyStats({ familyId: req.user.familyId });
      res.json(stats);
    }),
  );

  app.post(
    '/api/families/members',
    asyncRoute(async (req, res) => {
      const member = await familyService.addMember({
        familyId: req.user.familyId,
        userId: req.body?.userId ?? null,
        displayName: req.body?.displayName,
        role: req.body?.role || 'storyteller',
        voiceId: req.body?.voiceId ?? null,
        avatarColor: req.body?.avatarColor ?? null,
      });
      res.status(201).json(member);
    }),
  );

  app.patch(
    '/api/families/members/:memberId',
    asyncRoute(async (req, res) => {
      const updated = await familyService.updateMember({
        familyId: req.user.familyId,
        memberId: req.params.memberId,
        displayName: req.body?.displayName,
        role: req.body?.role,
        voiceId: req.body?.voiceId,
        avatarColor: req.body?.avatarColor,
      });
      res.json(updated);
    }),
  );

  app.delete(
    '/api/families/members/:memberId',
    asyncRoute(async (req, res) => {
      const removed = await familyService.removeMember({
        familyId: req.user.familyId,
        memberId: req.params.memberId,
      });
      res.json(removed);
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
    rateLimits('upload'),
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

  app.delete(
    '/api/stories/:id',
    asyncRoute(async (req, res) => {
      const removed = await storyService.deleteStory({
        familyId: req.user.familyId,
        storyId: req.params.id,
      });
      res.json(removed);
    }),
  );

  // ── Story Workflow (SpeechToText → SceneDivider, Approvals) ─────────────────
  app.post(
    '/api/stories/:id/process',
    rateLimits('draft'),
    asyncRoute(async (req, res) => {
      const story = await storyService.transcribeAndDivideStory({
        familyId: req.user.familyId,
        storyId: req.params.id,
        preset: req.body?.preset ?? null, // "Try a demo story": a premade story, no AI models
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

  // "Ask": a proposal for one scene's picture details; nothing is saved.
  app.post(
    '/api/stories/:id/scenes/:sceneId/revise',
    rateLimits('revise'),
    asyncRoute(async (req, res) => {
      const proposal = await storyService.reviseScene({
        familyId: req.user.familyId,
        storyId: req.params.id,
        sceneId: req.params.sceneId,
        scene: req.body?.scene,
        request: req.body?.request,
      });
      res.json(proposal);
    }),
  );

  // ── Coloring Pages (per scene, append-only per generationId) ────────────────
  app.post(
    '/api/stories/:id/scenes/:sceneId/coloring-pages',
    rateLimits('picture'),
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
    rateLimits('upload'),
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

  // ── Voice Narration (Edge Neural TTS) ───────────────────────────────────────
  if (narrationService) {
    app.post(
      '/api/narrate',
      rateLimits('narrate'),
      asyncRoute(async (req, res) => {
        const result = await narrationService.narrate({
          text: req.body?.text,
          language: req.body?.language || 'en',
          voiceId: req.body?.voiceId ?? req.user?.voiceId ?? null,
        });
        res.json(result);
      }),
    );
  }

  // ── Private File Storage (short-lived signed URLs) ──────────────────────────
  app.post(
    '/api/files',
    rateLimits('upload'),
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
    if (err?.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'File is too large. Maximum size is 25 MB.' });
    }
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
    const status = err.statusCode ?? 500;
    return res.status(status).json({
      error: err.message || 'Internal server error',
      ...(err.statusCode && err.code ? { code: err.code } : {}),
      ...(err.statusCode && err.details ? { details: err.details } : {}),
    });
  });

  return app;
}
