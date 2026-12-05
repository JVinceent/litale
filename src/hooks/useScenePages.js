import { useEffect, useState } from 'react';
import { useAppServices } from '../adapters/inbound/AppServicesContext';

/**
 * Fresh links to a story's kept coloring pages: { pages: { [sceneId]: pageUrl }, isLoading }.
 * Scenes without a page are simply missing, so callers fall back to the sample drawing.
 */
export function useScenePages(story) {
  const { storyUseCases } = useAppServices();
  const [state, setState] = useState({ pages: {}, isLoading: Boolean(story?.coloringPages) });
  const storyId = story?.id ?? null;
  const keptIds = Object.values(story?.coloringPages ?? {})
    .map((p) => p?.generationId)
    .join(',');

  useEffect(() => {
    let active = true;
    if (!keptIds) {
      setState({ pages: {}, isLoading: false });
      return undefined;
    }
    setState((prev) => ({ ...prev, isLoading: true }));
    storyUseCases
      .loadScenePages({ story })
      .then((pages) => active && setState({ pages, isLoading: false }))
      .catch(() => active && setState({ pages: {}, isLoading: false }));
    return () => {
      active = false;
    };
  }, [storyUseCases, storyId, keptIds]); // eslint-disable-line react-hooks/exhaustive-deps

  // Demo books ship their pages with the app: no backend call, nothing to wait for.
  if (story?.demoPages) return { pages: story.demoPages, isLoading: false };
  return state;
}
