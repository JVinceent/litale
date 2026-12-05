import { useEffect, useRef } from 'react';
import PillButton from './PillButton';

/**
 * Accessible native `<dialog>` confirmation popup for destructive or interrupting actions
 * (Delete Story, Sign Out, Leave with unsaved work).
 */
export default function ConfirmDialog({ request, onResolve }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (request) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [request]);

  if (!request) return null;

  const {
    title = 'Are you sure?',
    message = '',
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    tone = 'primary', // 'primary' | 'danger'
  } = request;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="confirm-dialog-title"
      aria-describedby={message ? 'confirm-dialog-message' : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onResolve(false);
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onResolve(false);
      }}
      className="m-auto w-[min(92vw,28rem)] rounded-3xl border-2 border-b-4 border-litale-card-line bg-litale-card p-6 text-litale-ink shadow-2xl backdrop:bg-black/45 backdrop:backdrop-blur-[2px] sm:p-8"
    >
      <h2 id="confirm-dialog-title" className="text-2xl font-bold leading-snug text-litale-ink">
        {title}
      </h2>
      {message && (
        <p id="confirm-dialog-message" className="mt-3 text-base leading-relaxed text-litale-muted">
          {message}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        {/* `cancelLabel: null` makes a one-button notice (for example the safety popup). */}
        {cancelLabel !== null && (
          <PillButton type="button" variant="secondary" size="sm" onClick={() => onResolve(false)}>
            {cancelLabel}
          </PillButton>
        )}
        <PillButton
          type="button"
          variant={tone === 'danger' ? 'stop' : 'primary'}
          size="sm"
          onClick={() => onResolve(true)}
        >
          {confirmLabel}
        </PillButton>
      </div>
    </dialog>
  );
}
