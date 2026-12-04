import { useEffect, useRef, useState } from 'react';
import { createAutosaver } from './autosaver.js';

/**
 * Saves `value` 3 seconds after it last changed, and once more when the screen closes.
 * The value the screen opened with is not saved again.
 * Returns { status: 'idle' | 'saving' | 'saved' | 'error', flush }. `flush()` saves what is waiting
 * and resolves when no save is running, so a final save (Done) can safely come last.
 */
export function useAutosave(value, save, { delayMs = 3000, enabled = true } = {}) {
  const [status, setStatus] = useState('idle');
  const saveRef = useRef(save);
  saveRef.current = save;
  const mounted = useRef(true);
  const saverRef = useRef(null);
  saverRef.current ??= createAutosaver({
    save: (v) => saveRef.current(v),
    delayMs,
    onStatus: (s) => {
      if (mounted.current) setStatus(s);
    },
  });

  // The value the screen opened with is already saved, so only later values are saved.
  const loaded = useRef(value);
  useEffect(() => {
    if (enabled && value !== loaded.current) saverRef.current.change(value);
  }, [value, enabled]);

  // Leaving the screen saves what is still waiting.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      saverRef.current.flush();
    };
  }, []);

  return { status, flush: () => saverRef.current.flush() };
}
