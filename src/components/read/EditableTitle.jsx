import { useEffect, useRef, useState } from 'react';
import { CheckIcon, CloseIcon, PencilIcon } from '../icons';

const MAX_TITLE = 60;

/**
 * A book title that turns into a text box when you tap it (or the pencil).
 * Enter or the check button saves; Esc or the X button cancels.
 *
 * Props
 *  - title
 *  - onSave(newTitle) => Promise
 *  - as: heading tag for the title ("h2" by default)
 */
export default function EditableTitle({ title, onSave, as: Heading = 'h2', className = '' }) {
  const [draft, setDraft] = useState(null); // string while editing
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const isEditing = draft !== null;

  useEffect(() => {
    if (isEditing) inputRef.current?.select();
  }, [isEditing]);

  const cancel = () => {
    setDraft(null);
    setError('');
  };

  const save = async () => {
    const next = draft.trim();
    if (!next || next === title) {
      cancel();
      return;
    }
    setError('');
    setIsSaving(true);
    try {
      await onSave(next);
      setDraft(null);
    } catch (err) {
      setError(err?.message || "Couldn't rename this book right now. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isEditing) {
    return (
      <div className={`flex flex-col gap-2 ${className}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <label htmlFor="book-title-input" className="sr-only">
            Book title
          </label>
          <input
            id="book-title-input"
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (error) setError('');
            }}
            onKeyDown={(e) => e.key === 'Escape' && cancel()}
            maxLength={MAX_TITLE}
            autoComplete="off"
            disabled={isSaving}
            className="min-h-[56px] min-w-0 flex-1 rounded-2xl border-2 border-litale-forest bg-litale-card px-4 text-2xl font-bold text-litale-ink focus:outline-none sm:text-3xl"
          />
          <button
            type="submit"
            aria-label="Save title"
            disabled={isSaving}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-litale-forest bg-litale-forest text-litale-on-forest shadow-sm hover:bg-litale-forest-hover disabled:opacity-60"
          >
            <CheckIcon aria-hidden="true" className="h-6 w-6" strokeWidth={3} />
          </button>
          <button
            type="button"
            aria-label="Cancel renaming"
            disabled={isSaving}
            onClick={cancel}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[1.5px] border-litale-forest bg-litale-card text-litale-forest hover:bg-litale-mint disabled:opacity-60"
          >
            <CloseIcon aria-hidden="true" className="h-6 w-6" strokeWidth={2.5} />
          </button>
        </form>
        {error && (
          <p role="alert" className="text-base font-medium text-litale-ink">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={`flex min-w-0 items-center gap-2 ${className}`}>
      <Heading className="min-w-0 text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
        <button
          type="button"
          onClick={() => setDraft(title)}
          title="Tap to rename this book"
          className="rounded-lg text-left decoration-litale-forest/40 decoration-2 underline-offset-8 hover:underline"
        >
          {title}
        </button>
      </Heading>
      <button
        type="button"
        onClick={() => setDraft(title)}
        aria-label={`Rename “${title}”`}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-litale-forest bg-litale-card text-litale-forest transition-colors duration-200 hover:bg-litale-mint"
      >
        <PencilIcon aria-hidden="true" className="h-5 w-5" strokeWidth={2.25} />
      </button>
    </div>
  );
}
