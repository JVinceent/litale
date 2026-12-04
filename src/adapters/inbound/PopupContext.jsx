import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import ToastStack from '../../components/ui/ToastStack';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { DEFAULT_TOAST_DURATIONS, enqueueToast } from '../../domain/popups';

const FALLBACK_POPUP = {
  notify: () => {},
  notifySuccess: () => {},
  notifyError: () => {},
  notifyWarning: () => {},
  notifyInfo: () => {},
  dismiss: () => {},
  confirm: async ({ message, title }) =>
    typeof window !== 'undefined' && typeof window.confirm === 'function'
      ? window.confirm(message || title || 'Are you sure?')
      : true,
};

const PopupContext = createContext(FALLBACK_POPUP);

export function PopupProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null); // { request, resolve }
  const timersRef = useRef(new Map());
  const nextIdRef = useRef(1);

  const dismiss = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(
    () => () => {
      for (const timer of timersRef.current.values()) clearTimeout(timer);
      timersRef.current.clear();
    },
    [],
  );

  const notify = useCallback(
    ({ type = 'info', title = '', message, durationMs } = {}) => {
      if (!message) return null;
      const id = `toast-${nextIdRef.current++}`;
      const toast = { id, type, title, message };
      setToasts((prev) => enqueueToast(prev, toast));

      const ttl = durationMs ?? DEFAULT_TOAST_DURATIONS[type] ?? DEFAULT_TOAST_DURATIONS.info;
      if (ttl > 0) {
        const timer = setTimeout(() => dismiss(id), ttl);
        timersRef.current.set(id, timer);
      }
      return id;
    },
    [dismiss],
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
