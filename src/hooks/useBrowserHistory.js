import { useEffect, useRef } from 'react';
import { hashFor, historyAction, historyState, readEntry } from '../domain/navigation';

const write = (action, entry) => {
  const { pathname, search } = window.location;
  window.history[`${action}State`](historyState(entry), '', `${pathname}${search}${hashFor(entry.step)}`);
};

/** Changes the current history entry instead of adding one (for redirects, so Back is not trapped). */
export const replaceEntry = (entry) => write('replace', entry);

/** The screen the browser is on, for the app's first render (kept across a reload). */
export const currentEntry = () => readEntry(window.history.state, window.location.hash);

/**
 * Keeps browser history in step with the app, and the app with the browser's Back and Forward.
 * `onNavigate(entry)` shows the screen the browser moved to.
 */
export function useBrowserHistory({ step, storyId, onNavigate }) {
  const handler = useRef(onNavigate);
  useEffect(() => {
    handler.current = onNavigate;
  });

  useEffect(() => {
    const action = historyAction(window.history.state, { step, storyId });
    if (action) write(action, { step, storyId });
  }, [step, storyId]);

  useEffect(() => {
    // The app scrolls each screen to the top itself.
    window.history.scrollRestoration = 'manual';
    const onPopState = (event) => handler.current(readEntry(event.state, window.location.hash));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
}
