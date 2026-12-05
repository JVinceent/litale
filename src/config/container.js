import { createStoryUseCases } from '../application/storyUseCases.js';
import { createAuthUseCases } from '../application/authUseCases.js';
import { createFamilyUseCases } from '../application/familyUseCases.js';
import { createMockStoryRepository } from '../adapters/outbound/mock/mockStoryRepository.js';
import { createMockAuthAdapter } from '../adapters/outbound/mock/mockAuthAdapter.js';
import { createMockFamilyAdapter } from '../adapters/outbound/mock/mockFamilyAdapter.js';
import { createMockFileStorage } from '../adapters/outbound/mock/mockFileStorage.js';
import { createMockVoiceNarrator } from '../adapters/outbound/mock/mockVoiceNarrator.js';
import { createHttpClient } from '../adapters/outbound/http/httpClient.js';
import { createHttpStoryRepository } from '../adapters/outbound/http/httpStoryRepository.js';
import { createHttpAuthAdapter } from '../adapters/outbound/http/httpAuthAdapter.js';
import { createHttpFamilyAdapter } from '../adapters/outbound/http/httpFamilyAdapter.js';
import { createHttpFileStorage } from '../adapters/outbound/http/httpFileStorage.js';
import { createHttpVoiceNarrator } from '../adapters/outbound/http/httpVoiceNarrator.js';
import { createHttpStoryPipelineAdapters } from '../adapters/outbound/http/httpStoryPipelineAdapter.js';
import { createHttpColoringPages } from '../adapters/outbound/http/httpColoringPages.js';
import { createMockColoringPages } from '../adapters/outbound/mock/mockColoringPages.js';
import { createHttpSceneAssistant } from '../adapters/outbound/http/httpSceneAssistant.js';
import { createMockSceneAssistant } from '../adapters/outbound/mock/mockSceneAssistant.js';
import { createMediaRecorderAdapter } from '../adapters/outbound/browser/mediaRecorderAdapter.js';
import { createSessionStore } from '../adapters/outbound/browser/sessionStore.js';
import {
  createFakeFamilyCharacters,
  createFakeIllustrationGenerator,
  createFakeImageCleaner,
  createFakeSceneDivider,
  createFakeSpeechToText,
} from '../adapters/outbound/fake/fakeAiAdapters.js';

function readEnv(env) {
  return {
    apiMode: env.VITE_API_MODE ?? 'mock',
    apiBaseUrl: env.VITE_API_BASE_URL ?? '',
    recorderMode: env.VITE_RECORDER_MODE ?? 'auto',
  };
}

/**
 * Composition root: wires outbound adapters into application use cases.
 *
 * - Owned backend ports (`storyRepository`, `auth`, `fileStorage`) switch mock ↔ http via `VITE_API_MODE`.
 * - AI & character ports (`speechToText`, `sceneDivider`, `familyCharacters`,
 *   `illustrationGenerator`, `imageCleaner`) use backend-proxied or fake adapters by mode.
 * - Optional `overrides` lets tests or future integrations swap any individual port cleanly.
 */
export function createAppServices({
  env = import.meta.env ?? {},
  getAuthToken = null,
  sessionStore = null,
  fetchImpl,
  overrides = {},
} = {}) {
  const config = readEnv(env);
  const useHttp = config.apiMode === 'http';
  const activeSessionStore = sessionStore ?? createSessionStore();
  const resolveAuthToken = getAuthToken ?? (() => activeSessionStore.get()?.accessToken ?? null);

  const backendHttp = createHttpClient({
    baseUrl: config.apiBaseUrl,
    getAuthToken: resolveAuthToken,
    fetchImpl,
  });

  const pipelineHttp = useHttp ? createHttpStoryPipelineAdapters(backendHttp) : null;

  const mockAuth = useHttp ? null : createMockAuthAdapter();

  const ports = {
    // Owned by main repo
    storyRepository: useHttp ? createHttpStoryRepository(backendHttp) : createMockStoryRepository(),
    auth: useHttp
      ? createHttpAuthAdapter(backendHttp, { sessionStore: activeSessionStore })
      : mockAuth,
    family: useHttp
      ? createHttpFamilyAdapter(backendHttp, { sessionStore: activeSessionStore })
      : createMockFamilyAdapter({
          onFamilyLinked: ({ family, member }) =>
            mockAuth.linkFamily?.({ familyId: family.id, displayName: member.displayName }),
        }),
    fileStorage: useHttp ? createHttpFileStorage(backendHttp) : createMockFileStorage(),
    voiceNarrator: useHttp ? createHttpVoiceNarrator(backendHttp) : createMockVoiceNarrator(),
    coloringPages: useHttp ? createHttpColoringPages(backendHttp) : createMockColoringPages(),
    sceneAssistant: useHttp ? createHttpSceneAssistant(backendHttp) : createMockSceneAssistant(),

    // Backend-proxied AI workflow in http mode; fake adapters in offline mock mode
    speechToText: pipelineHttp ? pipelineHttp.speechToText : createFakeSpeechToText(),
    sceneDivider: pipelineHttp ? pipelineHttp.sceneDivider : createFakeSceneDivider(),
    familyCharacters: createFakeFamilyCharacters(),
    illustrationGenerator: createFakeIllustrationGenerator(),
    imageCleaner: createFakeImageCleaner(),

    ...overrides,
  };

  const storyUseCases = createStoryUseCases(ports);
  const authUseCases = createAuthUseCases({ auth: ports.auth });
  const familyUseCases = createFamilyUseCases({ family: ports.family });
  const createRecorder = () => createMediaRecorderAdapter({ mode: config.recorderMode });

  return {
    config,
    storyUseCases,
    authUseCases,
    familyUseCases,
    createRecorder,
  };
}
