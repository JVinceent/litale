/**
 * What the app says while it checks the session. On the free server plan the backend sleeps when
 * nobody uses it, and waking it can take up to a minute, so the words change as the wait grows.
 *
 *   sessionWaitStage(elapsedMs) -> { title, message, showRetry }
 */

export const SESSION_WAIT = Object.freeze({
  WAKING_MS: 5000, // after this, explain that the server is waking up
  RETRY_MS: 60000, // after this, offer "Try again"
});

export function sessionWaitStage(elapsedMs) {
  const elapsed = Number.isFinite(elapsedMs) ? elapsedMs : 0;
  if (elapsed >= SESSION_WAIT.RETRY_MS) {
    return {
      title: 'Still waking up…',
      message: 'This is taking longer than usual. You can keep waiting or try again.',
      showRetry: true,
    };
  }
  if (elapsed >= SESSION_WAIT.WAKING_MS) {
    return {
      title: 'Waking up Litale…',
      message: 'The first visit can take up to a minute. Toto is getting ready!',
      showRetry: false,
    };
  }
  return { title: 'Checking your session…', message: null, showRetry: false };
}
