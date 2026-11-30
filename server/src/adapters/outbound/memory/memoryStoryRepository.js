const clone = (v) => structuredClone(v);

/**
 * In-memory StoryRepository adapter for zero-setup local dev and automated tests.
 */
export function createMemoryStoryRepository() {
  const stories = new Map();
  const coloringPages = new Map(); // storyId -> ColoringPage[]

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
  };
}
