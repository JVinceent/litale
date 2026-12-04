export const MAX_TOASTS = 4;

export const DEFAULT_TOAST_DURATIONS = Object.freeze({
  success: 4500,
  info: 4500,
  warning: 6000,
  error: 7000,
});

/**
 * Pure helper for managing visible notification toasts:
 * deduplicates identical type+message entries and caps the visible stack.
 */
export function enqueueToast(list, toast, max = MAX_TOASTS) {
  const deduped = list.filter((t) => !(t.type === toast.type && t.message === toast.message));
  const next = [...deduped, toast];
  return next.length > max ? next.slice(next.length - max) : next;
}
