import { COLORING_PAGE_STATUS } from '../../../domain/story.js';
import { presetPageUrl } from '../../../constants/demoPresets.js';

const wait = (ms) => (ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve());
const makeId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `gen-${Date.now()}-${Math.round(Math.random() * 1e6)}`;

// A plain landscape placeholder so the Pictures step can be tried offline.
const placeholderPage = (label) => {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 768">' +
    '<rect width="1024" height="768" fill="#fff"/>' +
    '<rect x="24" y="24" width="976" height="720" rx="32" fill="none" stroke="#000" stroke-width="6"/>' +
    '<circle cx="820" cy="190" r="80" fill="none" stroke="#000" stroke-width="6"/>' +
    '<path d="M60 620 Q300 470 520 600 T980 560" fill="none" stroke="#000" stroke-width="6"/>' +
    `<text x="512" y="400" font-family="sans-serif" font-size="56" text-anchor="middle">${label}</text>` +
    '</svg>';
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

/**
 * In-memory ColoringPagesPort for offline demos and tests. Every call makes a new version;
 * nothing is overwritten. Resets on page reload.
 */
export function createMockColoringPages({ delayMs = 900 } = {}) {
  const pages = new Map(); // `${storyId}/${sceneId}` -> newest first

  const key = (storyId, sceneId) => `${storyId}/${sceneId}`;
  const find = (storyId, sceneId, generationId) => {
    const page = (pages.get(key(storyId, sceneId)) ?? []).find((p) => p.generationId === generationId);
    if (!page) throw new Error(`Coloring page "${generationId}" was not found.`);
    return page;
  };

  return {
    // `preset` is set on the demo story's scenes: they get their saved page, not a placeholder.
    async generate({ storyId, sceneId, cast = [], preset = null }) {
      await wait(delayMs);
      const history = pages.get(key(storyId, sceneId)) ?? [];
      const page = {
        generationId: makeId(),
        sceneId,
        status: COLORING_PAGE_STATUS.READY_FOR_REVIEW,
        raw_path: null,
        page_path: null,
        pageUrl: preset ? presetPageUrl(preset) : placeholderPage(`Sample page · version ${history.length + 1}`),
        width: 1024,
        height: 768,
        model: preset ? 'demo-preset' : 'mock',
        seed: Math.floor(Math.random() * 1e9),
        characters: cast.map((c) => ({ characterId: `builtin:${c.design}`, lifeStage: c.lifeStage })),
        created_at: new Date().toISOString(),
        error_message: null,
      };
      pages.set(key(storyId, sceneId), [page, ...history]);
      return { ...page };
    },

    async list({ storyId, sceneId }) {
      return (pages.get(key(storyId, sceneId)) ?? []).map((p) => ({ ...p }));
    },

    async review({ storyId, sceneId, generationId, status }) {
      if (status !== COLORING_PAGE_STATUS.ACCEPTED && status !== COLORING_PAGE_STATUS.REJECTED) {
        throw new Error('A coloring page can only be accepted or rejected.');
      }
      const page = find(storyId, sceneId, generationId);
      page.status = status;
      return { ...page };
    },
  };
}
