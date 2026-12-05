import { createStoryService } from '../application/storyService.js';
import { createFamilyService } from '../application/familyService.js';
import { createAuthService } from '../application/authService.js';
import { createNarrationService } from '../application/narrationService.js';
import { createMemoryStoryRepository } from '../adapters/outbound/memory/memoryStoryRepository.js';
import { createMemoryFamilyRepository } from '../adapters/outbound/memory/memoryFamilyRepository.js';
import { createMemoryFileStorage } from '../adapters/outbound/memory/memoryFileStorage.js';
import { createMemoryAuthVerifier } from '../adapters/outbound/memory/memoryAuthVerifier.js';
import { createMemoryAuthProvider } from '../adapters/outbound/memory/memoryAuthProvider.js';
import { createSupabaseAdminClient } from '../adapters/outbound/supabase/supabaseClient.js';
import { createSupabaseStoryRepository } from '../adapters/outbound/supabase/supabaseStoryRepository.js';
import { createSupabaseFamilyRepository } from '../adapters/outbound/supabase/supabaseFamilyRepository.js';
import { createSupabaseFileStorage } from '../adapters/outbound/supabase/supabaseFileStorage.js';
import { createSupabaseAuthVerifier } from '../adapters/outbound/supabase/supabaseAuthVerifier.js';
import { createSupabaseAuthProvider } from '../adapters/outbound/supabase/supabaseAuthProvider.js';
import { createDevFamilyAuthVerifier, DEFAULT_DEV_FAMILY } from '../adapters/outbound/supabase/devFamilyAuthVerifier.js';
import {
  createFakeIllustrationGenerator,
  createFakeImageCleaner,
  createFakeSceneDivider,
  createFakeSceneReviser,
  createFakeSpeechToText,
  createFakeVoiceNarrator,
} from '../adapters/outbound/fake/fakeAiAdapters.js';
import { createEdgeVoiceNarrator } from '../adapters/outbound/ai/edgeVoiceNarrator.js';
import { createGroqSceneReviser } from '../adapters/outbound/ai/groqSceneReviser.js';
import { createGroqSpeechToText } from '../adapters/outbound/ai/groqSpeechToText.js';
import { createGroqSceneDivider } from '../adapters/outbound/ai/groqSceneDivider.js';
import { createCloudflareIllustrationGenerator } from '../adapters/outbound/ai/cloudflareIllustrationGenerator.js';
import { createScenePromptBuilder } from '../adapters/outbound/ai/scenePromptBuilder.js';
import { createSharpImageCleaner } from '../adapters/outbound/ai/sharpImageCleaner.js';
import { createBuiltinCharacterFaces } from '../adapters/outbound/ai/builtinCharacterFaces.js';
import { createOpenAiIllustrationGenerator } from '../adapters/outbound/ai/openaiIllustrationGenerator.js';
import { createFallbackIllustrationGenerator } from '../adapters/outbound/ai/fallbackIllustrationGenerator.js';
import { createStoryWordsPromptBuilder } from '../adapters/outbound/ai/storyWordsPromptBuilder.js';
import { createAssetStylePages } from '../adapters/outbound/ai/assetStylePages.js';
import { createAssetDemoPages } from '../adapters/outbound/ai/assetDemoPages.js';
import { createContentSafety } from '../adapters/outbound/ai/openaiContentSafety.js';
import { createCloudflareSpeechToText } from '../adapters/outbound/ai/cloudflareSpeechToText.js';
import {
  cloudflareChatUrl,
  createFallbackSceneDivider,
  createFallbackSceneReviser,
  createFallbackSpeechToText,
} from '../adapters/outbound/ai/aiFallbacks.js';

// gpt-oss-120b on Cloudflare Workers AI: the backup for Groq's copy of the same model.
const CLOUDFLARE_STORY_MODEL = '@cf/openai/gpt-oss-120b';
// It reasons longer there than on Groq: at Groq's 4200 tokens 2 of 3 test runs were cut off; at 8000, 3 of 3 finished.
const CLOUDFLARE_MAX_TOKENS = 8000;

// The approved line thickness of a coloring page, in pixels on a 1024 px wide page.
const PAGE_LINE_WIDTH = 7;

/**
 * Backend Composition Root.
 *
 * - STORAGE_MODE=memory (default): zero-setup local dev & automated tests.
 * - STORAGE_MODE=supabase: real Supabase Postgres + Auth + private Storage signed URLs.
 * - Pure data/bytes AI adapters are used when their API keys are set
 *   (GROQ_API_KEY for speech, story understanding and scene edits). Groq always goes first; when
 *   it fails, speech tries Groq's Whisper turbo, and with Cloudflare keys both speech and the
 *   story model try the same models on Cloudflare Workers AI.
 * - Pictures: OPENAI_API_KEY draws with GPT Image 2.6 from the story's words, the checked facts
 *   and the style pages in server/assets/style. With CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN
 *   as well, FLUX is the backup when GPT Image fails. Without an OpenAI key, FLUX draws every
 *   page as before. Either one switches on the image cleaner.
 *   Without keys the fake adapters stay in place, so local dev and tests run offline.
 *   `overrides` still wins.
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
  let authProvider;

  if (storageMode === 'supabase') {
    const supabase = createSupabaseAdminClient({
      url: env.SUPABASE_URL,
      serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
    });
    storyRepository = createSupabaseStoryRepository(supabase);
    familyRepository = createSupabaseFamilyRepository(supabase);
    fileStorage = createSupabaseFileStorage(supabase);
    authProvider = createSupabaseAuthProvider({
      url: env.SUPABASE_URL,
      apiKey: env.SUPABASE_ANON_KEY || env.SUPABASE_SERVICE_ROLE_KEY,
    });
    // AUTH_MODE=dev: one test family and no login, until the login screen exists. Local use only.
    if (env.AUTH_MODE === 'dev') {
      if (env.NODE_ENV === 'production') {
        throw new Error('AUTH_MODE=dev has no login and must not run in production.');
      }
      authVerifier = createDevFamilyAuthVerifier({
        familyRepository,
        family: {
          id: env.DEV_FAMILY_ID || DEFAULT_DEV_FAMILY.id,
          name: env.DEV_FAMILY_NAME || DEFAULT_DEV_FAMILY.name,
        },
      });
    } else {
      authVerifier = createSupabaseAuthVerifier(supabase);
    }
  } else {
    storyRepository = createMemoryStoryRepository();
    familyRepository = createMemoryFamilyRepository({ storyRepository });
    fileStorage = createMemoryFileStorage({ baseUrl: env.PUBLIC_BASE_URL ?? `http://localhost:${port}` });
    authProvider = createMemoryAuthProvider();
    authVerifier = createMemoryAuthVerifier({ familyRepository, authProvider });
  }

  const useOpenAi = Boolean(env.OPENAI_API_KEY);
  const hasCloudflare = Boolean(env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_API_TOKEN);
  const realPictures = useOpenAi || hasCloudflare;

  const flux = () =>
    createCloudflareIllustrationGenerator({ accountId: env.CLOUDFLARE_ACCOUNT_ID, token: env.CLOUDFLARE_API_TOKEN });
  let pictures = 'fake';
  if (useOpenAi) pictures = hasCloudflare ? 'gpt-image, flux backup' : 'gpt-image';
  else if (hasCloudflare) pictures = 'flux';
  let illustrationGenerator = createFakeIllustrationGenerator();
  if (useOpenAi) {
    const gptImage = createOpenAiIllustrationGenerator({ apiKey: env.OPENAI_API_KEY });
    // With Cloudflare keys too, FLUX draws the page when GPT Image fails (outage, no credit).
    illustrationGenerator = hasCloudflare ? createFallbackIllustrationGenerator({ primary: gptImage, fallback: flux() }) : gptImage;
  } else if (hasCloudflare) {
    illustrationGenerator = flux();
  }

  // Speech and story models: Groq always goes first. Backups are asked only when it fails:
  // Groq's Whisper turbo, then (with Cloudflare keys) the same models on Cloudflare Workers AI.
  const groqKey = env.GROQ_API_KEY;
  const cloudflare = { accountId: env.CLOUDFLARE_ACCOUNT_ID, token: env.CLOUDFLARE_API_TOKEN };
  const cloudflareStory = {
    apiKey: cloudflare.token,
    url: cloudflareChatUrl(cloudflare.accountId),
    model: CLOUDFLARE_STORY_MODEL,
    maxTokens: CLOUDFLARE_MAX_TOKENS,
  };
  const speechChain = groqKey
    ? [
        { name: 'groq whisper-large-v3', port: createGroqSpeechToText({ apiKey: groqKey }) },
        { name: 'groq whisper-large-v3-turbo', port: createGroqSpeechToText({ apiKey: groqKey, model: 'whisper-large-v3-turbo' }) },
        ...(hasCloudflare ? [{ name: 'cloudflare whisper-large-v3-turbo', port: createCloudflareSpeechToText(cloudflare) }] : []),
      ]
    : [];
  const dividerChain = groqKey
    ? [
        { name: 'groq gpt-oss-120b', port: createGroqSceneDivider({ apiKey: groqKey }) },
        ...(hasCloudflare ? [{ name: 'cloudflare gpt-oss-120b', port: createGroqSceneDivider(cloudflareStory) }] : []),
      ]
    : [];
  const reviserChain = groqKey
    ? [
        { name: 'groq gpt-oss-120b', port: createGroqSceneReviser({ apiKey: groqKey }) },
        ...(hasCloudflare ? [{ name: 'cloudflare gpt-oss-120b', port: createGroqSceneReviser(cloudflareStory) }] : []),
      ]
    : [];
  const chainName = (providers) => providers.map((p) => p.name).join(' > ') || 'fake';

  const ports = {
    storyRepository,
    familyRepository,
    fileStorage,
    authVerifier,
    authProvider,

    // AI ports: real adapters when keys are configured, fakes otherwise.
    speechToText: groqKey ? createFallbackSpeechToText({ providers: speechChain }) : createFakeSpeechToText(),
    sceneDivider: groqKey ? createFallbackSceneDivider({ providers: dividerChain }) : createFakeSceneDivider(),
    sceneReviser: groqKey ? createFallbackSceneReviser({ providers: reviserChain }) : createFakeSceneReviser(),
    illustrationGenerator,
    // No API, but it needs a real image: the fake generator returns placeholder bytes.
    imageCleaner: realPictures ? createSharpImageCleaner({ lineWidth: PAGE_LINE_WIDTH }) : createFakeImageCleaner(),
    // No API, so no fake needed. GPT Image 2.6 reads the story's words; FLUX needs shorter prompts.
    scenePromptBuilder: useOpenAi ? createStoryWordsPromptBuilder() : createScenePromptBuilder(),
    builtinCharacterFaces: createBuiltinCharacterFaces(), // approved faces shipped in server/assets
    stylePages: createAssetStylePages(), // the family's style pages shipped in server/assets/style
    demoPages: createAssetDemoPages(), // the demo presets' saved pages in server/assets/demo
    // Severe words only: the phrase list, then OpenAI's free moderation model when its own key is set.
    // Not OPENAI_API_KEY: that one switches pictures to GPT Image.
    contentSafety: createContentSafety({ moderationKey: env.OPENAI_MODERATION_KEY || null }),
    voiceNarrator:
      env.TTS_MODE === 'fake'
        ? createFakeVoiceNarrator()
        : createEdgeVoiceNarrator({
            voiceEn: env.EDGE_TTS_VOICE_EN || undefined,
            voiceTl: env.EDGE_TTS_VOICE_TL || undefined,
          }),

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
    builtinCharacterFaces: ports.builtinCharacterFaces,
    sceneReviser: ports.sceneReviser,
    stylePages: ports.stylePages,
    demoPages: ports.demoPages,
    contentSafety: ports.contentSafety,
    // Off by default: the built-in faces are drawn in a different style from the page style.
    sendBuiltinFaces: env.SEND_BUILTIN_FACES === 'true',
    signedUrlTtlSeconds,
  });

  const familyService = createFamilyService({
    familyRepository: ports.familyRepository,
  });

  const authService = createAuthService({
    authProvider: ports.authProvider,
    familyRepository: ports.familyRepository,
  });

  const narrationService = createNarrationService({
    voiceNarrator: ports.voiceNarrator,
  });

  return {
    config: {
      storageMode,
      pictures,
      speech: chainName(speechChain),
      storyModel: chainName(dividerChain),
      ttsMode: env.TTS_MODE === 'fake' ? 'fake' : 'edge',
      safety: env.OPENAI_MODERATION_KEY ? 'list+openai' : 'list',
      authMode: storageMode === 'supabase' ? (env.AUTH_MODE === 'dev' ? 'dev' : 'supabase') : 'memory',
      port,
      corsOrigin,
    },
    storyService,
    familyService,
    authService,
    narrationService,
    authVerifier: ports.authVerifier,
    // Only memory storage can serve its own signed URLs (local development).
    signedFileReader: typeof ports.fileStorage.readSignedFile === 'function' ? ports.fileStorage : null,
  };
}
