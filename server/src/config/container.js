import { createStoryService } from '../application/storyService.js';
import { createFamilyService } from '../application/familyService.js';
import { createMemoryStoryRepository } from '../adapters/outbound/memory/memoryStoryRepository.js';
import { createMemoryFamilyRepository } from '../adapters/outbound/memory/memoryFamilyRepository.js';
import { createMemoryFileStorage } from '../adapters/outbound/memory/memoryFileStorage.js';
import { createMemoryAuthVerifier } from '../adapters/outbound/memory/memoryAuthVerifier.js';
import { createSupabaseAdminClient } from '../adapters/outbound/supabase/supabaseClient.js';
import { createSupabaseStoryRepository } from '../adapters/outbound/supabase/supabaseStoryRepository.js';
import { createSupabaseFamilyRepository } from '../adapters/outbound/supabase/supabaseFamilyRepository.js';
import { createSupabaseFileStorage } from '../adapters/outbound/supabase/supabaseFileStorage.js';
import { createSupabaseAuthVerifier } from '../adapters/outbound/supabase/supabaseAuthVerifier.js';
import {
  createFakeIllustrationGenerator,
  createFakeImageCleaner,
  createFakeSceneDivider,
  createFakeSpeechToText,
} from '../adapters/outbound/fake/doriaFakeAdapters.js';

/**
 * Backend Composition Root.
 *
 * - STORAGE_MODE=memory (default): zero-setup local dev & automated tests.
 * - STORAGE_MODE=supabase: real Supabase Postgres + Auth + private Storage signed URLs.
 * - Doria's 4 pure data/bytes AI adapters plug in here via `overrides` or direct swap
 *   once Doria's ES modules are merged into this repo.
 */
export function createBackendContainer({ env = process.env, overrides = {} } = {}) {
  const storageMode = env.STORAGE_MODE ?? 'memory';
  const port = Number(env.PORT ?? 3000);
  const corsOrigin = env.CORS_ORIGIN ?? '*';
  const signedUrlTtlSeconds = Number(env.SIGNED_URL_TTL_SECONDS ?? 3600);

  let storyRepository;
  let familyRepository;
  let fileStorage;
  let authVerifier;

  if (storageMode === 'supabase') {
    const supabase = createSupabaseAdminClient({
      url: env.SUPABASE_URL,
      serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
    });
    storyRepository = createSupabaseStoryRepository(supabase);
    familyRepository = createSupabaseFamilyRepository(supabase);
    fileStorage = createSupabaseFileStorage(supabase);
    authVerifier = createSupabaseAuthVerifier(supabase);
  } else {
    storyRepository = createMemoryStoryRepository();
    familyRepository = createMemoryFamilyRepository();
    fileStorage = createMemoryFileStorage({ baseUrl: env.PUBLIC_BASE_URL ?? `http://localhost:${port}` });
    authVerifier = createMemoryAuthVerifier({ familyRepository });
  }

  const ports = {
    storyRepository,
    familyRepository,
    fileStorage,
    authVerifier,

    // Doria-owned AI ports (fake adapters until Doria plugs in his ES modules)
    speechToText: createFakeSpeechToText(),
    sceneDivider: createFakeSceneDivider(),
    illustrationGenerator: createFakeIllustrationGenerator(),
    imageCleaner: createFakeImageCleaner(),

    ...overrides,
  };

  const storyService = createStoryService({
    storyRepository: ports.storyRepository,
    fileStorage: ports.fileStorage,
    speechToText: ports.speechToText,
    sceneDivider: ports.sceneDivider,
    illustrationGenerator: ports.illustrationGenerator,
    imageCleaner: ports.imageCleaner,
    signedUrlTtlSeconds,
  });

  const familyService = createFamilyService({
    familyRepository: ports.familyRepository,
  });

  return {
    config: { storageMode, port, corsOrigin },
    storyService,
    familyService,
    authVerifier: ports.authVerifier,
  };
}
