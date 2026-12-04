/**
 * In-memory FileStoragePort adapter for offline demos and tests.
 */
export function createMockFileStorage() {
  const urls = new Map();

  return {
    async uploadFile({ familyId = 'local-family', storyId = 'unassigned', sceneId = null, kind = 'other', file }) {
      const suffix = sceneId ? `${sceneId}-${Date.now()}` : String(Date.now());
      const key = `${familyId}/${storyId}/${kind}/${suffix}`;
      const url =
        file && typeof URL !== 'undefined' && URL.createObjectURL
          ? URL.createObjectURL(file)
          : `mock://files/${key}`;
      urls.set(key, url);
      return { key, url };
    },

    async getFileUrl({ key }) {
      return urls.get(key) ?? `mock://files/${key}`;
    },
  };
}
