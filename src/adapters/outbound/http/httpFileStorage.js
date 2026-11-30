/**
 * REST HTTP FileStoragePort adapter (draft boundary for general app file storage).
 * Confirm exact storage contract with Doria before locking backend routes.
 */
export function createHttpFileStorage(httpClient) {
  return {
    async uploadFile({ familyId, storyId = null, sceneId = null, kind = 'other', file }) {
      const formData = new FormData();
      formData.append('file', file);
      if (familyId) formData.append('familyId', familyId);
      if (storyId) formData.append('storyId', storyId);
      if (sceneId) formData.append('sceneId', sceneId);
      formData.append('kind', kind);

      return httpClient.postForm('/api/files', formData);
    },

    async getFileUrl({ key }) {
      const data = await httpClient.get(`/api/files/${encodeURIComponent(key)}`);
      return data?.url ?? '';
    },
  };
}
