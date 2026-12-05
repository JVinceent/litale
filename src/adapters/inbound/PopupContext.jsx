import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import ToastStack from '../../components/ui/ToastStack';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { DEFAULT_TOAST_DURATIONS, enqueueToast } from '../../domain/popups';
import { unsafeCopy } from '../../domain/contentSafety';

const FALLBACK_POPUP = {
  notify: () => {},
  notifySuccess: () => {},
  notifyError: () => {},
  notifyUnsafe: async () => {},
  notifyWarning: () => {},
  notifyInfo: () => {},
  dismiss: () => {},
  confirm: async ({ message, title }) =>
    typeof window !== 'undefined' && typeof window.confirm === 'function'
      ? window.confirm(message || title || 'Are you sure?')
      : true,
};

const PopupContext = createContext(FALLBACK_POPUP);

// How long a dismissed toast takes to fade out before it leaves the stack.
export const TOAST_EXIT_MS = 500;

export function PopupProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null); // { request, resolve }
  const toastsRef = useRef([]); // mirror of `toasts`, so timers can be settled outside state updaters
  const timersRef = useRef(new Map()); // id → auto-dismiss timer
  const exitTimersRef = useRef(new Map()); // id → fade-out-finished timer
  const nextIdRef = useRef(1);

  const commit = useCallback((next) => {
    toastsRef.current = next;
    setToasts(next);
  }, []);

  const clearTimers = useCallback((id) => {
    for (const timers of [timersRef.current, exitTimersRef.current]) {
      clearTimeout(timers.get(id));
      timers.delete(id);
    }
  }, []);

  // Both the auto-dismiss timer and the × button come here: the toast fades out
  // first (`leaving`), and is removed only once the fade has finished.
  const dismiss = useCallback(
    (id) => {
      const toast = toastsRef.current.find((t) => t.id === id);
      if (!toast || toast.leaving) return;
      clearTimers(id);
      commit(toastsRef.current.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
      exitTimersRef.current.set(
        id,
        setTimeout(() => {
          exitTimersRef.current.delete(id);
          commit(toastsRef.current.filter((t) => t.id !== id));
        }, TOAST_EXIT_MS),
      );
    },
    [clearTimers, commit],
  );

  useEffect(
    () => () => {
      for (const timers of [timersRef.current, exitTimersRef.current]) {
        for (const timer of timers.values()) clearTimeout(timer);
        timers.clear();
      }
    },
    [],
  );

  const notify = useCallback(
    ({ type = 'info', title = '', message, durationMs } = {}) => {
      if (!message) return null;
      const id = `toast-${nextIdRef.current++}`;
      const toast = { id, type, title, message };
      const next = enqueueToast(toastsRef.current, toast);
      // A repeat of the same message (e.g. saving twice quickly) replaces the old toast, and the
      // stack cap can push the oldest out: drop their timers so none of them fire on the new one.
      for (const old of toastsRef.current) if (!next.includes(old)) clearTimers(old.id);
      commit(next);

      const ttl = durationMs ?? DEFAULT_TOAST_DURATIONS[type] ?? DEFAULT_TOAST_DURATIONS.info;
      if (ttl > 0) timersRef.current.set(id, setTimeout(() => dismiss(id), ttl));
      return id;
    },
    [clearTimers, commit, dismiss],
  );

  const confirm = useCallback((request) => {
    return new Promise((resolve) => {
      setConfirmState((prev) => {
        prev?.resolve?.(false);
        return { request, resolve };
      });
    });
  }, []);

  const handleResolveConfirm = useCallback((accepted) => {
    setConfirmState((prev) => {
      prev?.resolve?.(accepted);
      return null;
    });
  }, []);

  const value = useMemo(
    () => ({
      notify,
      notifySuccess: (message, title = '') => notify({ type: 'success', title, message }),
      notifyError: (message, title = '') => notify({ type: 'error', title, message }),
      notifyWarning: (message, title = '') => notify({ type: 'warning', title, message }),
      notifyInfo: (message, title = '') => notify({ type: 'info', title, message }),
      dismiss,
      confirm,
      // The safety popup: one button, kind words (see src/domain/contentSafety.js).
      notifyUnsafe: ({ where, audience } = {}) =>
        confirm({ ...unsafeCopy({ where, audience }), cancelLabel: null }).then(() => undefined),
    }),
    [notify, dismiss, confirm],
  );

  return (
    <PopupContext.Provider value={value}>
      {children}
      <ToastStack toasts={toasts} onDismiss={dismiss} />
      <ConfirmDialog request={confirmState?.request ?? null} onResolve={handleResolveConfirm} />
    </PopupContext.Provider>
  );
}

export function usePopup() {
  return useContext(PopupContext);
}
