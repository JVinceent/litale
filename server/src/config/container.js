import { createStoryService } from '../application/storyService.js';
import { createFamilyService } from '../application/familyService.js';
import { createCharacterService } from '../application/characterService.js';
import { createMemoryStoryRepository } from '../adapters/outbound/memory/memoryStoryRepository.js';
import { createMemoryFamilyRepository } from '../adapters/outbound/memory/memoryFamilyRepository.js';
import { createMemoryCharacterRepository } from '../adapters/outbound/memory/memoryCharacterRepository.js';
import { createMemoryFileStorage } from '../adapters/outbound/memory/memoryFileStorage.js';
import { createMemoryAuthVerifier } from '../adapters/outbound/memory/memoryAuthVerifier.js';
import { createSupabaseAdminClient } from '../adapters/outbound/supabase/supabaseClient.js';
import { createSupabaseStoryRepository } from '../adapters/outbound/supabase/supabaseStoryRepository.js';
import { createSupabaseFamilyRepository } from '../adapters/outbound/supabase/supabaseFamilyRepository.js';
import { createSupabaseCharacterRepository } from '../adapters/outbound/supabase/supabaseCharacterRepository.js';
import { createSupabaseFileStorage } from '../adapters/outbound/supabase/supabaseFileStorage.js';
import { createSupabaseAuthVerifier } from '../adapters/outbound/supabase/supabaseAuthVerifier.js';
import {
  createFakeIllustrationGenerator,
  createFakeImageCleaner,
  createFakeSceneDivider,
  createFakeSpeechToText,
} from '../adapters/outbound/fake/doriaFakeAdapters.js';
import { createGroqSpeechToText } from '../adapters/outbound/doria/groqSpeechToText.js';
import { createGroqSceneDivider } from '../adapters/outbound/doria/groqSceneDivider.js';
import { createCloudflareIllustrationGenerator } from '../adapters/outbound/doria/cloudflareIllustrationGenerator.js';
import { createScenePromptBuilder } from '../adapters/outbound/doria/scenePromptBuilder.js';

/**
 * Backend Composition Root.
 *
 * - STORAGE_MODE=memory (default): zero-setup local dev & automated tests.
 * - STORAGE_MODE=supabase: real Supabase Postgres + Auth + private Storage signed URLs.
 * - Doria's pure data/bytes AI adapters are used when their API keys are set
 *   (GROQ_API_KEY; CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN). Without keys the fake
 *   adapters stay in place, so local dev and tests run offline. `overrides` still wins.
 */
export function createBackendContainer({ env = process.env, overrides = {} } = {}) {
  const storageMode = env.STORAGE_MODE ?? 'memory';
  const port = Number(env.PORT ?? 3000);
  const corsOrigin = env.CORS_ORIGIN ?? '*';
  const signedUrlTtlSeconds = Number(env.SIGNED_URL_TTL_SECONDS ?? 3600);

  let storyRepository;
  let familyRepository;
  let characterRepository;
  let fileStorage;
  let authVerifier;

  if (storageMode === 'supabase') {
    const supabase = createSupabaseAdminClient({
      url: env.SUPABASE_URL,
      serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
    });
    storyRepository = createSupabaseStoryRepository(supabase);
    familyRepository = createSupabaseFamilyRepository(supabase);
    characterRepository = createSupabaseCharacterRepository(supabase);
    fileStorage = createSupabaseFileStorage(supabase);
    authVerifier = createSupabaseAuthVerifier(supabase);
  } else {
    storyRepository = createMemoryStoryRepository();
    familyRepository = createMemoryFamilyRepository();
    characterRepository = createMemoryCharacterRepository();
    fileStorage = createMemoryFileStorage({ baseUrl: env.PUBLIC_BASE_URL ?? `http://localhost:${port}` });
    authVerifier = createMemoryAuthVerifier({ familyRepository });
  }

  const ports = {
    storyRepository,
    familyRepository,
    characterRepository,
    fileStorage,
    authVerifier,

    // Doria-owned AI ports: real adapters when keys are configured, fakes otherwise.
    speechToText: env.GROQ_API_KEY
      ? createGroqSpeechToText({ apiKey: env.GROQ_API_KEY })
      : createFakeSpeechToText(),
    sceneDivider: env.GROQ_API_KEY
      ? createGroqSceneDivider({ apiKey: env.GROQ_API_KEY })
      : createFakeSceneDivider(),
    illustrationGenerator: env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_API_TOKEN
      ? createCloudflareIllustrationGenerator({
        accountId: env.CLOUDFLARE_ACCOUNT_ID,
        token: env.CLOUDFLARE_API_TOKEN,
      })
      : createFakeIllustrationGenerator(),
    imageCleaner: createFakeImageCleaner(), // real cleanup not ported yet
    scenePromptBuilder: createScenePromptBuilder(), // no API, so no fake needed

    ...overrides,
  };

  const storyService = createStoryService({
    storyRepository: ports.storyRepository,
    fileStorage: ports.fileStorage,
    speechToText: ports.speechToText,
    sceneDivider: ports.sceneDivider,
    illustrationGenerator: ports.illustrationGenerator,
    imageCleaner: ports.imageCleaner,
    scenePromptBuilder: ports.scenePromptBuilder,
    signedUrlTtlSeconds,
  });

  const familyService = createFamilyService({
    familyRepository: ports.familyRepository,
  });

  const characterService = createCharacterService({
    characterRepository: ports.characterRepository,
    fileStorage: ports.fileStorage,
    signedUrlTtlSeconds,
  });

  return {
    config: { storageMode, port, corsOrigin },
    storyService,
    familyService,
    characterService,
    authVerifier: ports.authVerifier,
  };
}
