/**
 * What the screens may show while a story's coloring pages are fetched.
 * Pages are tagged with the story they belong to, so switching books never shows
 * another book's pictures, or a placeholder before the real one arrives.
 */

/** Identifies a story's kept pages; '' when it has none to fetch. */
export function scenePagesKey(story) {
  const ids = Object.values(story?.coloringPages ?? {})
    .map((p) => p?.generationId)
    .filter(Boolean)
    .sort();
  return ids.length ? `${story.id}:${ids.join(',')}` : '';
}

/** state: { key, pages } of the last fetch -> { pages, isLoading } for `key`. */
export function scenePagesView(state, key) {
  if (!key) return { pages: {}, isLoading: false };
  if (state?.key !== key) return { pages: {}, isLoading: true };
  return { pages: state.pages, isLoading: false };
}
