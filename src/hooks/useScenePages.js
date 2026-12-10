import { useEffect, useState } from 'react';
import { useAppServices } from '../adapters/inbound/AppServicesContext';
import { scenePagesKey, scenePagesView } from '../domain/scenePagesView';

/**
 * Fresh links to a story's kept coloring pages: { pages: { [sceneId]: pageUrl }, isLoading }.
 * `isLoading` is true from the first render, so callers show a spinner, not a placeholder.
 * Scenes without a page are simply missing, so callers show them as "no picture yet".
 */
export function useScenePages(story) {
  const { storyUseCases } = useAppServices();
  const [state, setState] = useState({ key: null, pages: {} });
  const key = scenePagesKey(story);

  useEffect(() => {
    if (!key) return undefined;
    let active = true;
    storyUseCases
      .loadScenePages({ story })
      .then((pages) => active && setState({ key, pages }))
      .catch(() => active && setState({ key, pages: {} }));
    return () => {
      active = false;
    };
  }, [storyUseCases, key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Demo books ship their pages with the app: no backend call, nothing to wait for.
  if (story?.demoPages) return { pages: story.demoPages, isLoading: false };
  return scenePagesView(state, key);
}
