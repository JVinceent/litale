const clone = (v) => structuredClone(v);

/**
 * In-memory StoryRepository adapter for zero-setup local dev and automated tests.
 */
export function createMemoryStoryRepository() {
  const stories = new Map();
  const coloringPages = new Map(); // storyId -> ColoringPage[]
  const artworks = new Map(); // sceneId -> Artwork[]

  return {
    async listStories({ familyId }) {
      return clone(
        [...stories.values()]
          .filter((s) => s.familyId === familyId)
          .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')),
      );
    },

    async getStoryById({ familyId, storyId }) {
      const story = stories.get(storyId);
      if (!story || story.familyId !== familyId) return null;
      return clone(story);
    },

    async createStory(story) {
      const copy = clone(story);
      stories.set(copy.id, copy);
      return clone(copy);
    },

    async saveStory(story) {
      const copy = clone(story);
      stories.set(copy.id, copy);
      return clone(copy);
    },

    async deleteStory({ familyId, storyId }) {
      const existing = stories.get(storyId);
      if (!existing || existing.familyId !== familyId) return;
      stories.delete(storyId);
      coloringPages.delete(storyId);
      for (const scene of existing.scenes ?? []) {
        artworks.delete(scene.id);
      }
    },

    async saveColoringPage({ storyId, page }) {
      const list = coloringPages.get(storyId) ?? [];
      list.push(clone(page));
      coloringPages.set(storyId, list);
      return clone(page);
    },

    async listColoringPages({ storyId, sceneId }) {
      const list = coloringPages.get(storyId) ?? [];
      return clone(sceneId ? list.filter((p) => p.sceneId === sceneId) : list);
    },

    async updateColoringPageStatus({ storyId, sceneId, generationId, status }) {
      const list = coloringPages.get(storyId) ?? [];
      const target = list.find((p) => p.generationId === generationId && p.sceneId === sceneId);
      if (!target) return null;
      target.status = status;
      return clone(target);
    },

    async saveArtwork(artwork) {
      const list = artworks.get(artwork.sceneId) ?? [];
      const copy = clone(artwork);
      list.unshift(copy);
      artworks.set(artwork.sceneId, list);
      return clone(copy);
    },

    async listArtworks({ familyId, sceneId }) {
      const list = artworks.get(sceneId) ?? [];
      return clone(list.filter((a) => a.familyId === familyId));
    },

    countFamilyArtworks(familyId) {
      let total = 0;
      for (const list of artworks.values()) {
        total += list.filter((a) => a.familyId === familyId).length;
      }
      return total;
    },
  };
}
