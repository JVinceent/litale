import { useEffect, useRef, useState } from 'react';
import { CheckIcon, CloseIcon, PaletteIcon, SaveIcon } from '../icons';
import PillButton from '../ui/PillButton';
import { CoverFace, CoverSticker } from './BookCover';
import { COVER_STICKERS, COVER_THEMES } from '../../constants/covers';

const MAX_TITLE = 60;

/**
 * Kid-friendly "Customize Cover" pop-up: rename the book, pick a binding
 * colour and a sticker, with a live preview. Uses a native <dialog>, so focus
 * stays inside it and Esc closes it.
 *
 * Props
 *  - story: the book being customized (null = closed)
 *  - focusTitle: open with the title box selected (the shelf's rename pencil)
 *  - onClose()
 *  - onSave({ title, cover: { theme, sticker } }) => Promise
 */
export default function CustomizeCoverDialog({ story, focusTitle = false, onClose, onSave }) {
  const dialogRef = useRef(null);
  const [title, setTitle] = useState('');
  const [theme, setTheme] = useState(null);
  const [sticker, setSticker] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const isOpen = Boolean(story);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      setTitle(story.title);
      setTheme(story.cover?.theme ?? null);
      setSticker(story.cover?.sticker ?? null);
      setError('');
      if (!dialog.open) dialog.showModal();
      if (focusTitle) {
        requestAnimationFrame(() => {
          const input = document.getElementById('cover-title');
          input?.focus();
          input?.select();
        });
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = async (event) => {
    event.preventDefault();
    setError('');
    setIsSaving(true);
    try {
      await onSave({ title: title.trim() || story.title, cover: { theme, sticker } });
      onClose();
    } catch (err) {
      setError(err?.message || "Couldn't save your cover right now. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const preview = story ? { ...story, title: title.trim() || story.title, cover: { theme, sticker } } : null;

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onCancel={(e) => {
        if (isSaving) e.preventDefault();
        else onClose();
      }}
      onClick={(e) => e.target === dialogRef.current && !isSaving && onClose()}
      aria-labelledby="cover-dialog-title"
      className="w-[calc(100%-2rem)] max-w-3xl rounded-3xl border border-litale-line bg-litale-card p-0 text-litale-ink shadow-xl backdrop:bg-[#1E2923]/50"
    >
      {story && (
        <form onSubmit={handleSave} className="max-h-[90vh] overflow-y-auto p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <h2 id="cover-dialog-title" className="flex items-center gap-3 text-2xl font-bold">
              <PaletteIcon aria-hidden="true" className="h-7 w-7 text-litale-forest" strokeWidth={2.25} />
              Customize Cover
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[1.5px] border-litale-forest text-litale-forest hover:bg-litale-mint"
            >
              <CloseIcon aria-hidden="true" className="h-6 w-6" strokeWidth={2.5} />
            </button>
          </div>

          <div className="mt-6 grid gap-8 sm:grid-cols-[180px_minmax(0,1fr)]">
            {/* live preview */}
            <div className="mx-auto w-40 sm:mx-0 sm:w-full">
              <p className="mb-2 text-base font-semibold text-litale-forest-muted">Preview</p>
              <CoverFace story={preview} />
            </div>

            <div className="flex flex-col gap-6">
              {/* 1 · title */}
              <div>
                <label htmlFor="cover-title" className="text-lg font-bold">
                  Book title
                </label>
                <input
                  id="cover-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={MAX_TITLE}
                  autoComplete="off"
                  className="mt-2 min-h-[56px] w-full rounded-2xl border-2 border-litale-forest bg-litale-card px-4 text-xl font-medium text-litale-ink focus:outline-none"
                />
              </div>

              {/* 2 · colour */}
              <fieldset>
                <legend className="text-lg font-bold">Cover color</legend>
                <div role="radiogroup" aria-label="Cover color" className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-5">
                  {COVER_THEMES.map((t) => {
                    const isActive = t.id === theme;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="radio"
                        aria-checked={isActive}
                        onClick={() => setTheme(t.id)}
                        className={`flex flex-col items-center gap-1.5 rounded-2xl p-2 text-sm font-semibold leading-tight transition-colors duration-200 ${
                          isActive ? 'border-2 border-litale-forest bg-litale-mint' : 'border border-litale-line hover:bg-litale-mint'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[#1E2923]/20 text-base font-bold"
                          style={{ backgroundColor: t.bg, color: t.text }}
                        >
                          {isActive ? <CheckIcon className="h-5 w-5" strokeWidth={3} /> : 'Aa'}
                        </span>
                        {t.name}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* 3 · sticker */}
              <fieldset>
                <legend className="text-lg font-bold">Sticker</legend>
                <div role="radiogroup" aria-label="Sticker" className="mt-2 grid grid-cols-4 gap-3 sm:grid-cols-7">
                  {[{ id: null, name: 'No sticker' }, ...COVER_STICKERS].map((s) => {
                    const isActive = s.id === sticker;
                    return (
                      <button
                        key={s.id ?? 'none'}
                        type="button"
                        role="radio"
                        aria-checked={isActive}
                        onClick={() => setSticker(s.id)}
                        className={`flex min-h-[88px] flex-col items-center justify-center gap-1.5 rounded-2xl p-2 text-sm font-semibold leading-tight transition-colors duration-200 ${
                          isActive ? 'border-2 border-litale-forest bg-litale-mint' : 'border border-litale-line hover:bg-litale-mint'
                        }`}
                      >
                        {s.id ? (
                          <CoverSticker stickerId={s.id} className="h-11 w-11" />
                        ) : (
                          <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-dashed border-litale-line">
                            <CloseIcon className="h-5 w-5 text-litale-ink/60" strokeWidth={2.5} />
                          </span>
                        )}
                        {s.name}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </div>
          </div>

          {error && (
            <p role="alert" className="mt-5 text-base font-semibold text-litale-ink">
              {error}
            </p>
          )}

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <PillButton variant="secondary" size="md" icon={CloseIcon} onClick={onClose} disabled={isSaving}>
              Cancel
            </PillButton>
            <PillButton type="submit" variant="primary" size="md" icon={SaveIcon} busy={isSaving}>
              {isSaving ? 'Saving…' : 'Save Cover'}
            </PillButton>
          </div>
        </form>
      )}
    </dialog>
  );
}
