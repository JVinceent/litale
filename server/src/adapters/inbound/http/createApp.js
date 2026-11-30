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
 * Exposes ONLY main-repo owned routes (auth, stories, recordings, private file storage).
 * Character endpoints & AI routes are intentionally omitted until integrated with Doria.
 */
export function createApp({ storyService, authVerifier, corsOrigin = '*' }) {
  assertPort('authVerifier', authVerifier);

  const app = express();
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: '5mb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'litale-backend' });
  });

  // Family-scoped auth middleware for all /api/* routes
  app.use(
    '/api',
    asyncRoute(async (req, _res, next) => {
      req.user = await authVerifier.verifyRequest(req);
      next();
    }),
  );

  // ── Auth / Storyteller profile ──────────────────────────────
  app.get('/api/auth/me', (req, res) => {
    res.json(req.user);
  });

  // ── Stories & Recordings (Family Story Tree) ────────────────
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

  // ── Private File Storage (short-lived signed URLs) ──────────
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

  // Accepts encoded "<bucket>/<familyId>/..." key and returns a short-lived signed URL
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
