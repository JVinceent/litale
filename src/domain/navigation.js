import { HOME, STEPS } from '../constants/steps.js';

/**
 * How screens map onto browser history, so Back and Forward move between them.
 * An entry is { step, storyId }: the screen and the story open on it.
 */

const isScreen = (step) => step === HOME || STEPS.some((s) => s.id === step);

export const hashFor = (step) => (step === HOME ? '' : `#/${step}`);

/** What is kept in `history.state`; `litale` marks the entries this app wrote. */
export const historyState = ({ step, storyId }) => ({ litale: true, step, storyId: storyId ?? null });

/** The entry the browser is on: from its history state, else its address, else the landing page. */
export function readEntry(state, hash = '') {
  if (state?.litale && isScreen(state.step)) return { step: state.step, storyId: state.storyId ?? null };
  const step = hash.replace(/^#\/?/, '');
  return { step: isScreen(step) ? step : HOME, storyId: null };
}

/**
 * How history should record that the app now shows `next`:
 * 'push' for a new screen, 'replace' to update the current entry, null to leave it.
 */
export function historyAction(state, next) {
  if (!state?.litale) return 'replace';
  if (state.step !== next.step) return 'push';
  return state.storyId === (next.storyId ?? null) ? null : 'replace';
}
