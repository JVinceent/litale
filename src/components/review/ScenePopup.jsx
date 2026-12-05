import { useEffect, useRef, useState } from 'react';
import { ImageOff, LoaderCircle, RefreshCw } from 'lucide-react';
import { CheckIcon, CloseIcon, PencilIcon, WandIcon } from '../icons';
import PillButton from '../ui/PillButton';
import PagongMascot from '../mascot/PagongMascot';
import { isBackupPage } from '../../domain/story';
import { TOTO_REVIEW } from '../../constants/mascotMessages';

const fieldClass =
  'w-full rounded-2xl border-2 border-litale-forest bg-litale-card px-4 py-3 text-lg leading-relaxed text-litale-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-litale-forest';

function Section({ title, children }) {
  return (
    <section className="flex flex-col gap-3 border-t border-litale-border pt-5">
      <h3 className="text-base font-semibold text-litale-forest-muted">{title}</h3>
      {children}
    </section>
  );
}

function Picture({ entry, number }) {
  const { state, page, error } = entry;
  const hasImage = (state === 'ready' || state === 'accepted') && page?.pageUrl;
  return (
    <div className="flex flex-col gap-2">
      <div
        className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl border border-litale-border bg-litale-wash"
        aria-live="polite"
      >
        {hasImage && (
          <img src={page.pageUrl} alt={`Coloring page for scene ${number}`} className="h-full w-full bg-white object-contain" />
        )}
        {state === 'working' && (
          <span className="flex flex-col items-center gap-2 text-lg font-semibold text-litale-forest">
            <LoaderCircle aria-hidden="true" className="h-10 w-10 animate-spin" strokeWidth={2.25} />
            Drawing… about 20 seconds
          </span>
        )}
        {state === 'failed' && (
          <span className="flex flex-col items-center gap-2 px-6 text-center text-lg font-medium">
            <ImageOff aria-hidden="true" className="h-10 w-10 text-litale-forest" strokeWidth={2.25} />
            {error || 'This picture did not work.'} Please try again.
          </span>
        )}
        {state === 'empty' && <span className="px-6 text-center text-lg text-litale-forest-muted">No picture yet</span>}
      </div>
      {hasImage && isBackupPage(page) && (
        <p className="text-base text-litale-forest-muted">
          Drawn with the backup model, so the style may look different. Try again for the usual style.
        </p>
      )}
    </div>
  );
}

/** Toto, asking once before the first picture while he still has questions. */
function TotoNudge({ count, onAnswer, onSkip }) {
  return (
    <div role="alert" className="flex flex-col gap-4 rounded-2xl border-2 border-litale-sage bg-litale-wash p-4 sm:flex-row sm:items-center">
      <div className="flex items-center gap-3">
        <PagongMascot mood="asking" size="xs" />
        <p className="text-lg font-semibold leading-snug">{TOTO_REVIEW.nudge(count)}</p>
      </div>
      <div className="flex shrink-0 gap-2 sm:ml-auto">
        <PillButton size="md" onClick={onAnswer}>
          Answer
        </PillButton>
        <PillButton size="md" variant="secondary" onClick={onSkip}>
          Skip
        </PillButton>
      </div>
    </div>
  );
}

/**
 * One scene of the Review storyboard, in a popup over a blurred page: its words (with Edit), its
 * coloring page, and Generate. The picture details are Toto's job (see TotoHelper), so they are
 * not shown here.
 *
 * Props
 *  - scene, number: the scene being worked on and its 1-based number
 *  - entry: { state: 'empty'|'working'|'ready'|'failed'|'accepted', page?, error? }
 *  - problem: why the picture cannot be made yet (two people would look the same), or null
 *  - busy: a picture is being made
 *  - nudge: { count } while Toto asks before the first picture, else null
 *  - onNudgeAnswer(), onNudgeSkip(), onAskToto()
 *  - onChangeScene(patch), onGenerate(), onAccept(), onClose()
 */
export default function ScenePopup({
  scene,
  number,
  entry,
  problem,
  busy,
  nudge = null,
  onNudgeAnswer,
  onNudgeSkip,
  onAskToto,
  onChangeScene,
  onGenerate,
  onAccept,
  onClose,
}) {
  const dialogRef = useRef(null);
  const [isEditing, setIsEditing] = useState(false);

  // A native modal dialog: focus stays inside, Esc closes, the page behind is blurred.
  // No close() on cleanup: its "close" event would shut the popup again under strict mode,
  // and removing the element ends the modal state anyway.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="scene-popup-title"
      onClose={onClose}
      onClick={(e) => e.target === dialogRef.current && !isEditing && onClose()}
      className="m-auto max-h-[92vh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-3xl border border-litale-line bg-litale-card p-0 text-litale-ink shadow-xl backdrop:bg-[#1E2923]/50 backdrop:backdrop-blur-sm"
    >
      <div className="flex flex-col gap-5 p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <h2 id="scene-popup-title" className="text-2xl font-bold sm:text-3xl">
            Scene {number}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-litale-forest text-litale-forest hover:bg-litale-mint"
          >
            <CloseIcon aria-hidden="true" className="h-6 w-6" strokeWidth={2.5} />
          </button>
        </div>

        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-litale-forest-muted">Words</h3>
            <PillButton
              size="md"
              variant="secondary"
              icon={isEditing ? CheckIcon : PencilIcon}
              aria-pressed={isEditing}
              onClick={() => setIsEditing((v) => !v)}
            >
              {isEditing ? 'Done' : 'Edit'}
            </PillButton>
          </div>
          {isEditing ? (
            <textarea
              aria-label={`Words for scene ${number}`}
              rows={3}
              className={fieldClass}
              value={scene.text}
              onChange={(e) => onChangeScene({ text: e.target.value })}
            />
          ) : (
            <p className="rounded-2xl bg-litale-wash px-4 py-3 text-xl font-medium leading-relaxed">{scene.text}</p>
          )}
        </section>

        <Section title="Coloring page">
          <Picture entry={entry} number={number} />
          {problem && entry.state !== 'accepted' && (
            <div role="alert" className="flex flex-wrap items-center gap-3">
              <p className="text-base font-medium">{TOTO_REVIEW.lookAlike}</p>
              <PillButton size="sm" variant="secondary" onClick={onAskToto}>
                Ask Toto
              </PillButton>
            </div>
          )}
          {nudge ? (
            <TotoNudge count={nudge.count} onAnswer={onNudgeAnswer} onSkip={onNudgeSkip} />
          ) : (
            <div className="flex flex-wrap gap-3">
              {entry.state === 'empty' ? (
                <PillButton size="md" icon={WandIcon} onClick={onGenerate} disabled={busy || Boolean(problem)}>
                  Generate
                </PillButton>
              ) : (
                <PillButton
                  size="md"
                  variant="secondary"
                  icon={RefreshCw}
                  onClick={onGenerate}
                  disabled={busy || Boolean(problem)}
                >
                  Try again
                </PillButton>
              )}
              {entry.state === 'ready' && (
                <PillButton size="md" icon={CheckIcon} onClick={onAccept} disabled={busy}>
                  Accept
                </PillButton>
              )}
              {entry.state === 'accepted' && (
                <span className="inline-flex items-center gap-1 self-center rounded-full bg-litale-mint px-4 py-2 text-base font-semibold text-litale-mint-ink">
                  <CheckIcon aria-hidden="true" className="h-5 w-5" strokeWidth={2.5} /> Accepted
                </span>
              )}
            </div>
          )}
        </Section>
      </div>
    </dialog>
  );
}
