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
 * Asks before throwing the current recording away. On "Start over" the recording is cleared and
 * the screen goes back to "Start New Tale"; a new recording only begins when that is pressed.
 * Returns true when the recording was cleared.
 */
export async function restartTale({ elapsedSeconds, confirm, reset }) {
  const confirmed = await confirm(restartWarning(elapsedSeconds));
  if (!confirmed) return false;
  reset();
  return true;
}
