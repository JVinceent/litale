/**
 * SceneAssistant over REST: the backend applies the parent's request to one scene's picture
 * details and returns a proposal. See server/API.md, "Scene Revision".
 */
export function createHttpSceneAssistant(httpClient) {
  return {
    async reviseScene({ storyId, scene, request }) {
      return httpClient.postJson(
        `/api/stories/${encodeURIComponent(storyId)}/scenes/${encodeURIComponent(scene.id)}/revise`,
        { scene, request },
      );
    },
  };
}
