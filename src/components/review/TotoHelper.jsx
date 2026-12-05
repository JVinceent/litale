import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LoaderCircle, Send } from 'lucide-react';
import { CloseIcon, WandIcon } from '../icons';
import PillButton from '../ui/PillButton';
import PagongMascot from '../mascot/PagongMascot';
import { TOTO_REVIEW } from '../../constants/mascotMessages';

const fieldClass =
  'min-h-[48px] w-full rounded-2xl border-2 border-litale-forest bg-litale-card px-4 text-lg text-litale-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-litale-forest';

/** A text box with a Send button; Enter sends too. */
function TypeAnswer({ id, label, placeholder, disabled, onSend }) {
  const [text, setText] = useState('');
  const send = async () => {
    if (!text.trim()) return;
    if (await onSend(text.trim())) setText('');
  };
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-base font-semibold text-litale-forest-muted">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          className={fieldClass}
          value={text}
          maxLength={200}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
        />
        <PillButton size="sm" icon={Send} onClick={send} disabled={disabled || !text.trim()} aria-label="Send">
          Send
        </PillButton>
      </div>
    </div>
  );
}

/**
 * Toto floats in the bottom-left corner of Review and asks the questions that make the pictures
 * right, one at a time: tap an answer, type one, or skip. After the questions he offers to change
 * anything else in a picture, and "Draw scene N now" when the parent came from the nudge.
 *
 * Props
 *  - asks: open questions, first one asked now (see src/domain/totoAsks.js)
 *  - mood: 'asking' | 'sad' | 'welcome' · open, onOpenChange(open) · disabled: while editing or drawing
 *  - onChoose(ask, value) · onSkip(ask)
 *  - onType(ask, text) => Promise: throws when the change could not be made
 *  - onAskChange(sceneNumber, text) => Promise · sceneCount
 *  - drawSceneNumber: number | null · onDrawNow()
 */
export default function TotoHelper({
  asks,
  mood,
  open,
  onOpenChange,
  disabled = false,
  onChoose,
  onSkip,
  onType,
  onAskChange,
  sceneCount,
  drawSceneNumber,
  onDrawNow,
}) {
  const panelRef = useRef(null);
  const [isWorking, setIsWorking] = useState(false);
  const [message, setMessage] = useState('');
  const [changeScene, setChangeScene] = useState(1);
  const ask = asks[0] ?? null;

  // A non-modal dialog: the page stays usable, Esc closes it.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    if (open && !panel.open) panel.show();
    if (!open && panel.open) panel.close();
  }, [open]);

  useEffect(() => setMessage(''), [ask?.id]);

  // Runs a typed change; true when it worked, so the text box can clear.
  const run = async (work) => {
    setIsWorking(true);
    setMessage('');
    try {
      await work();
      setMessage(TOTO_REVIEW.changed);
      return true;
    } catch {
      setMessage(TOTO_REVIEW.typeFailed);
      return false;
    } finally {
      setIsWorking(false);
    }
  };

  const busy = isWorking || disabled;

  // In <body>: a screen's page-turn animation would otherwise carry a fixed element with it.
  return createPortal(
    // The same width and padding as the page (App.jsx), so Toto's left edge lines up with the cards.
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 sm:bottom-6">
    <div className="mx-auto flex max-w-7xl flex-col items-start gap-3 px-5 sm:px-8 [&>*]:pointer-events-auto">
      <dialog
        ref={panelRef}
        aria-labelledby="toto-heading"
        onCancel={(e) => {
          e.preventDefault();
          onOpenChange(false);
        }}
        // theme-invert: dark on a light page, light on a dark page, like Toto's button.
        className="theme-invert relative m-0 w-[min(92vw,26rem)] rounded-3xl border-2 border-b-4 border-litale-card-line bg-litale-card p-5 text-litale-ink shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="toto-heading" className="text-lg font-bold text-litale-forest">
            {ask ? `Toto's question · ${asks.length} left` : 'Toto'}
          </h2>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-litale-forest text-litale-forest hover:bg-litale-mint"
          >
            <CloseIcon aria-hidden="true" className="h-5 w-5" strokeWidth={2.5} />
          </button>
        </div>

        {ask ? (
          <div className="mt-3 flex flex-col gap-4">
            <p className="text-xl font-semibold leading-snug">{ask.text}</p>
            {ask.choices?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {ask.choices.map((choice) => (
                  <PillButton key={choice.value} size="md" variant="secondary" disabled={busy} onClick={() => onChoose(ask, choice.value)}>
                    {choice.label}
                  </PillButton>
                ))}
              </div>
            )}
            <TypeAnswer
              key={ask.id}
              id={`toto-type-${ask.id}`}
              label={ask.choices?.length ? 'Or type something else' : 'Type your answer'}
              placeholder={ask.kind === 'place' ? 'For example: sa dagat sa Quezon' : 'Type here'}
              disabled={busy}
              onSend={(text) => run(() => onType(ask, text))}
            />
            {ask.skippable && (
              <button
                type="button"
                onClick={() => onSkip(ask)}
                disabled={busy}
                className="min-h-[44px] self-start rounded-full px-2 text-base font-semibold text-litale-forest underline-offset-4 hover:underline disabled:opacity-60"
              >
                Skip this question
              </button>
            )}
          </div>
        ) : (
          <div className="mt-3 flex flex-col gap-4">
            <p className="text-xl font-semibold leading-snug">{TOTO_REVIEW.allSet}</p>
            {drawSceneNumber && (
              <PillButton icon={WandIcon} onClick={onDrawNow} disabled={busy}>
                Draw scene {drawSceneNumber} now
              </PillButton>
            )}
            {sceneCount > 0 && (
              <div className="flex flex-col gap-3 border-t border-litale-border pt-4">
                <p className="text-lg">{TOTO_REVIEW.anythingElse}</p>
                {sceneCount > 1 && (
                  <div role="radiogroup" aria-label="Which scene" className="flex flex-wrap gap-2">
                    {Array.from({ length: sceneCount }, (_, i) => i + 1).map((n) => (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={changeScene === n}
                        onClick={() => setChangeScene(n)}
                        className={`min-h-[44px] rounded-full border-2 border-litale-forest px-4 text-base font-semibold ${
                          changeScene === n ? 'bg-litale-forest text-litale-on-forest' : 'bg-litale-card text-litale-forest hover:bg-litale-mint'
                        }`}
                      >
                        Scene {n}
                      </button>
                    ))}
                  </div>
                )}
                <TypeAnswer
                  id="toto-change"
                  label={sceneCount > 1 ? `What should change in scene ${changeScene}?` : 'What should change?'}
                  placeholder="For example: Lolo should be driving the jeep"
                  disabled={busy}
                  onSend={(text) => run(() => onAskChange(sceneCount > 1 ? changeScene : 1, text))}
                />
              </div>
            )}
          </div>
        )}

        <p role="status" aria-live="polite" className="mt-3 flex items-center gap-2 text-base font-medium empty:hidden">
          {isWorking && <LoaderCircle aria-hidden="true" className="h-5 w-5 animate-spin" strokeWidth={2.25} />}
          {isWorking ? TOTO_REVIEW.thinking : message}
        </p>
      </dialog>

      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-expanded={open}
        aria-label={asks.length ? `Toto has ${asks.length} question${asks.length === 1 ? '' : 's'}` : 'Talk to Toto'}
        // A solid circle that stands out from the page: dark in light mode, white in dark mode.
        className="relative flex h-20 w-20 items-center justify-center rounded-full bg-[#1E2923] shadow-[0_8px_24px_rgba(0,0,0,0.35)] transition-transform duration-150 hover:scale-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-litale-forest dark:bg-white"
      >
        <PagongMascot mood={mood} size="fab" />
        {asks.length > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 flex h-8 min-w-8 items-center justify-center rounded-full border-2 border-white bg-litale-stop px-2 text-base font-bold text-white dark:border-[#1E2923]"
          >
            {asks.length}
          </span>
        )}
      </button>
    </div>
    </div>,
    document.body,
  );
}
