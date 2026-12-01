/**
 * ColoringPages over REST: the backend builds the prompt, draws the scene and cleans it into
 * black lines on white. See server/API.md, "Coloring Pages".
 */
export function createHttpColoringPages(httpClient) {
  const pagesPath = (storyId, sceneId) =>
    `/api/stories/${encodeURIComponent(storyId)}/scenes/${encodeURIComponent(sceneId)}/coloring-pages`;

  return {
    async generate({ storyId, sceneId, cast }) {
      return httpClient.postJson(pagesPath(storyId, sceneId), { cast });
    },

    async list({ storyId, sceneId }) {
      return httpClient.get(pagesPath(storyId, sceneId));
    },

    async review({ storyId, sceneId, generationId, status }) {
      return httpClient.patchJson(`${pagesPath(storyId, sceneId)}/${encodeURIComponent(generationId)}`, { status });
    },
  };
}
