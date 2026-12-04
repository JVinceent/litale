/**
 * REST HTTP StoryRepositoryPort adapter (owned by main backend).
 *
 * Backend contract:
 *  - GET  /api/stories?familyId=... → Story[]
 *  - POST /api/stories              → multipart/form-data (audio?, familyId?, durationSeconds, promptId?, title, narratorName) → 201 Story
 *  - PUT  /api/stories/:id          → JSON Story → 200 Story
 */
export function createHttpStoryRepository(httpClient) {
  return {
    async listStories({ familyId } = {}) {
      const query = familyId ? `?familyId=${encodeURIComponent(familyId)}` : '';
      const data = await httpClient.get(`/api/stories${query}`);
      return Array.isArray(data) ? data : (data?.stories ?? []);
    },

    async createStoryFromRecording({
      familyId = null,
      audioBlob = null,
      durationSeconds,
      promptId = null,
      title,
      narratorName = 'Lola',
    }) {
      const formData = new FormData();
      if (audioBlob) {
        // An uploaded file keeps its own extension; a browser recording is m4a or webm.
        const uploadedExt = typeof audioBlob.name === 'string' && audioBlob.name.includes('.')
          ? audioBlob.name.split('.').pop().toLowerCase()
          : null;
        const ext = uploadedExt ?? (audioBlob.type?.includes('mp4') ? 'm4a' : 'webm');
        formData.append('audio', audioBlob, `recording.${ext}`);
      }
      if (familyId) formData.append('familyId', familyId);
      formData.append('durationSeconds', String(durationSeconds ?? 0));
      if (promptId) formData.append('promptId', promptId);
      formData.append('title', title || 'Untitled Tale');
      formData.append('narratorName', narratorName);

      return httpClient.postForm('/api/stories', formData);
    },

    async saveStory(story) {
      return httpClient.putJson(`/api/stories/${encodeURIComponent(story.id)}`, story);
    },

    async deleteStory({ storyId }) {
      return httpClient.delete(`/api/stories/${encodeURIComponent(storyId)}`);
    },
  };
}
