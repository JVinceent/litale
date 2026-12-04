import { formatTime } from './formatTime.js';

/** The popup shown before a recording in progress is thrown away. */
export function restartWarning(elapsedSeconds) {
  return {
    title: 'Start over?',
    message: `Your recording so far (${formatTime(elapsedSeconds)}) will be lost.`,
    confirmLabel: 'Start over',
    cancelLabel: 'Keep recording',
    tone: 'danger',
  };
}

/**
 * Asks before starting a new tale over the current one.
 * Returns what `start()` returned, or null when the parent keeps the recording.
 */
export async function restartTale({ elapsedSeconds, confirm, start }) {
  const confirmed = await confirm(restartWarning(elapsedSeconds));
  if (!confirmed) return null;
  return start();
}
