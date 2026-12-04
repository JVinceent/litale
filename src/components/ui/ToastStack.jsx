import { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { CloseIcon } from '../icons';

const STYLES = {
  success: {
    box: 'border-litale-forest bg-litale-mint text-litale-mint-ink',
    icon: CheckCircle2,
    role: 'status',
    live: 'polite',
  },
  error: {
    box: 'border-litale-stop bg-litale-card text-litale-ink',
    icon: AlertCircle,
    iconColor: 'text-litale-stop',
    role: 'alert',
    live: 'assertive',
  },
  warning: {
    box: 'border-litale-cream-line bg-litale-cream text-litale-cream-ink',
    icon: AlertTriangle,
    role: 'status',
    live: 'polite',
  },
  info: {
    box: 'border-litale-card-line bg-litale-card text-litale-ink',
    icon: Info,
    iconColor: 'text-litale-forest',
    role: 'status',
    live: 'polite',
  },
};

/**
 * One toast with a gentle lifecycle: it fades in and settles up 300ms after mounting, and
 * when `toast.leaving` is set it dissolves over 500ms (letting clicks through) before the
 * provider removes it. Reduced motion keeps the opacity fade without any movement.
 */
function Toast({ toast, onDismiss }) {
  const [entered, setEntered] = useState(false);

  // Two frames: the first paints the hidden start state, the second starts the transition.
  useEffect(() => {
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setEntered(true));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, []);

  const style = STYLES[toast.type] ?? STYLES.info;
  const Icon = style.icon;
  const motion = toast.leaving
    ? 'toast-fade pointer-events-none translate-y-2 scale-[0.98] opacity-0 duration-500'
    : entered
      ? 'toast-fade pointer-events-auto translate-y-0 opacity-100 duration-300'
      : 'toast-fade pointer-events-auto translate-y-2 opacity-0 duration-300';

  return (
    <div
      role={style.role}
      aria-live={style.live}
      aria-hidden={toast.leaving ? 'true' : undefined}
      className={`flex w-full items-start gap-3 rounded-2xl border-2 border-b-4 px-4 py-3.5 shadow-lg transition-[opacity,transform] ease-out motion-reduce:translate-y-0 motion-reduce:scale-100 ${motion} ${style.box}`}
    >
      <Icon aria-hidden="true" className={`mt-0.5 h-6 w-6 shrink-0 ${style.iconColor ?? ''}`} strokeWidth={2.25} />
      <div className="min-w-0 flex-1">
        {toast.title && <p className="text-base font-bold leading-snug">{toast.title}</p>}
        <p className="text-base leading-snug">{toast.message}</p>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        tabIndex={toast.leaving ? -1 : undefined}
        aria-label="Dismiss notification"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full opacity-75 transition-opacity hover:opacity-100"
      >
        <CloseIcon aria-hidden="true" className="h-5 w-5" strokeWidth={2.25} />
      </button>
    </div>
  );
}

/**
 * Calm, accessible floating notification stack (uses Litale's shared tokens for easy restyling).
 */
export default function ToastStack({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div
      aria-label="Notifications"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-3 sm:left-auto sm:right-6 sm:bottom-6 sm:w-full sm:max-w-md"
    >
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
