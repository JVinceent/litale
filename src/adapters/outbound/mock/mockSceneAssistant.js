const wait = (ms) => (ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve());

/**
 * Offline SceneAssistant: keeps the scene and notes the request in `visual`, so "Ask" can be
 * tried without the backend.
 */
export function createMockSceneAssistant({ delayMs = 700 } = {}) {
  return {
    async reviseScene({ scene, request }) {
      await wait(delayMs);
      return { ...scene, visual: `${scene.visual ?? ''} (Requested: ${request})`.trim() };
    },
  };
}
