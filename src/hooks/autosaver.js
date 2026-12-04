/**
 * Saves the latest value a short while after the last change, one save at a time.
 *
 *   const saver = createAutosaver({ save, delayMs: 3000, onStatus });
 *   saver.change(value)   // call on every change; the save waits until changes stop
 *   saver.flush()         // save now (for example when the screen closes)
 *
 * - Only the newest value is saved; changes made during a save are saved right after it.
 * - `onStatus` gets 'saving', 'saved' or 'error'. A failed save is tried again on the next change.
 */
export function createAutosaver({
  save,
  delayMs = 3000,
  onStatus = () => {},
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
}) {
  let timer = null;
  let pending = null; // { value } waiting to be saved
  let running = null; // the save in progress

  const run = async () => {
    if (running) return running; // the running save starts the next one when it ends
    if (!pending) return undefined;
    running = (async () => {
      while (pending) {
        const { value } = pending;
        pending = null;
        onStatus('saving');
        try {
          await save(value);
          if (!pending) onStatus('saved');
        } catch {
          onStatus('error');
        }
      }
    })();
    try {
      await running;
    } finally {
      running = null;
    }
    return undefined;
  };

  return {
    change(value) {
      pending = { value };
      if (timer) clearTimer(timer);
      timer = setTimer(() => {
        timer = null;
        run();
      }, delayMs);
    },
    flush() {
      if (timer) {
        clearTimer(timer);
        timer = null;
      }
      return run();
    },
  };
}
