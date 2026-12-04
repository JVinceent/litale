import { SAMPLE_STORIES } from '../../../constants/sampleStories.js';
import { STORY_STATUS, sortStoriesNewestFirst } from '../../../domain/story.js';

const wait = (ms) => (ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve());
const clone = (value) =>
  typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));
const makeId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `story-${Date.now()}-${Math.round(Math.random() * 1e6)}`;

/**
 * In-memory StoryRepositoryPort adapter for offline demos and tests.
 * Resets on page reload.
 */
export function createMockStoryRepository({ seedStories = SAMPLE_STORIES, delayMs = 400, defaultFamilyId = 'local-family' } = {}) {
  const table = new Map(
    seedStories.map((story) => [story.id, clone({ familyId: defaultFamilyId, ...story })]),
  );

  return {
    async listStories({ familyId } = {}) {
      await wait(Math.round(delayMs * 0.75));
      const all = [...table.values()].filter((s) => !familyId || s.familyId === familyId);
      return clone(sortStoriesNewestFirst(all));
    },

    async createStoryFromRecording({
      familyId = defaultFamilyId,
      audioBlob = null,
      durationSeconds,
      promptId = null,
      title,
      narratorName = 'Lola',
    }) {
      await wait(delayMs);
      const story = {
        id: makeId(),
        familyId,
        title: title || 'Untitled Tale',
        narratorName,
        promptId,
        durationSeconds,
        audioUrl: audioBlob && typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(audioBlob) : null,
        status: STORY_STATUS.RECORDED,
        storyApproved: false,
        charactersApproved: false,
        createdAt: new Date().toISOString(),
      };
      table.set(story.id, story);
      return clone(story);
    },

    async saveStory(story) {
      await wait(delayMs);
      const saved = { ...clone(story), updatedAt: new Date().toISOString() };
      table.set(saved.id, saved);
      return clone(saved);
    },

    async deleteStory({ storyId }) {
      await wait(Math.round(delayMs * 0.5));
      table.delete(storyId);
      return { deleted: true, id: storyId };
    },
  };
}
