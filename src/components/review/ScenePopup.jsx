import { useEffect, useRef, useState } from 'react';
import { ImageOff, LoaderCircle, MessageCircleQuestion, RefreshCw } from 'lucide-react';
import { CheckIcon, CloseIcon, PencilIcon, WandIcon } from '../icons';
import PillButton from '../ui/PillButton';
import WhoIsWho from './WhoIsWho';
import { hasPictureDetails, isBackupPage } from '../../domain/story';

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

/** Who does what, place, time and things: the details the drawing is made from. */
function PictureDetails({ scene, labelOf }) {
  return (
    <dl className="grid gap-2 text-lg sm:grid-cols-[10rem_1fr]">
      {scene.characters.map((c) => (
        <div key={c.character_id} className="contents">
          <dt className="font-semibold capitalize">{labelOf(c.character_id)}</dt>
          <dd>{c.action}</dd>
        </div>
      ))}
      <dt className="font-semibold">Place</dt>
      <dd>{scene.setting || '—'}</dd>
      <dt className="font-semibold">Time</dt>
      <dd>{scene.time || '—'}</dd>
      <dt className="font-semibold">Things</dt>
      <dd>{scene.objects?.length ? scene.objects.join(', ') : '—'}</dd>
    </dl>
  );
}

function PictureDetailsForm({ scene, labelOf, onChange }) {
  const [objectsText, setObjectsText] = useState((scene.objects ?? []).join(', '));
  const setAction = (id, action) =>
    onChange({ characters: scene.characters.map((c) => (c.character_id === id ? { ...c, action } : c)) });

  return (
    <div className="flex flex-col gap-4">
      {scene.characters.map((c) => (
        <label key={c.character_id} className="flex flex-col gap-1">
          <span className="text-base font-semibold capitalize">What {labelOf(c.character_id)} does</span>
          <input className={fieldClass} value={c.action} onChange={(e) => setAction(c.character_id, e.target.value)} />
        </label>
      ))}
      <label className="flex flex-col gap-1">
        <span className="text-base font-semibold">Place</span>
        <input className={fieldClass} value={scene.setting} onChange={(e) => onChange({ setting: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-base font-semibold">Time (optional)</span>
        <input
          className={fieldClass}
          value={scene.time ?? ''}
          onChange={(e) => onChange({ time: e.target.value.trim() ? e.target.value : null })}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-base font-semibold">Things, separated by commas</span>
        <input
          className={fieldClass}
          value={objectsText}
          onChange={(e) => {
            setObjectsText(e.target.value);
            onChange({ objects: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) });
          }}
        />
      </label>
    </div>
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

/**
 * One scene of the Review storyboard, in a popup over a blurred page: read and edit it, ask
 * for a change, choose who is who, then generate its coloring page and accept or retry it.
 *
 * Props
 *  - scene, number: the scene being worked on and its 1-based number
 *  - people: [{ id, label }] in this scene · cast, onCastChange: shared who-is-who choices
 *  - entry: { state: 'empty'|'working'|'ready'|'failed'|'accepted', page?, error? }
 *  - problem: why the picture cannot be made yet, or null · busy: a picture is being made
 *  - onChangeScene(patch), onAsk(request) => Promise<Scene>, onGenerate(), onAccept(), onClose()
 */
export default function ScenePopup({
  scene,
  number,
  people,
  cast,
  onCastChange,
  entry,
  problem,
  busy,
  onChangeScene,
  onAsk,
  onGenerate,
  onAccept,
  onClose,
}) {
  const dialogRef = useRef(null);
  const [isEditing, setIsEditing] = useState(false);
  const [request, setRequest] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [proposal, setProposal] = useState(null);
  const [askError, setAskError] = useState('');

  const details = hasPictureDetails(scene);
  const labelOf = (id) => people.find((p) => p.id === id)?.label ?? id;
  const working = entry.state === 'working';

  // A native modal dialog: focus stays inside, Esc closes, the page behind is blurred.
  // No close() on cleanup: its "close" event would shut the popup again under strict mode,
  // and removing the element ends the modal state anyway.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const handleAsk = async () => {
    setIsAsking(true);
    setAskError('');
    setProposal(null);
    try {
      setProposal(await onAsk(request));
    } catch (err) {
      setAskError(err?.message || 'Could not change the scene right now. Please try again.');
    } finally {
      setIsAsking(false);
    }
  };

  const applyProposal = () => {
    const { visual, characters, setting, time, objects } = proposal;
    onChangeScene({ visual, characters, setting, time, objects });
    setProposal(null);
    setRequest('');
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="scene-popup-title"
      onClose={onClose}
      onCancel={(e) => {
        if (isAsking) e.preventDefault();
      }}
      onClick={(e) => e.target === dialogRef.current && !isEditing && !isAsking && onClose()}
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

        {/* 1 · Words and 2 · Picture details */}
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

        {details && (
          <Section title="Picture details">
            {isEditing ? (
              <PictureDetailsForm scene={scene} labelOf={labelOf} onChange={onChangeScene} />
            ) : (
              <PictureDetails scene={scene} labelOf={labelOf} />
            )}
          </Section>
        )}

        {/* 3 · Who is who */}
        {details && (
          <Section title="Who is who">
            <WhoIsWho people={people} cast={cast} disabled={working} onChange={onCastChange} />
          </Section>
        )}

        {/* 4 · Ask */}
        {details && (
          <Section title="Ask for a change">
            <label htmlFor="scene-ask" className="text-lg">
              What should change in the picture?
            </label>
            <textarea
              id="scene-ask"
              rows={2}
              maxLength={300}
              placeholder="For example: Lolo should be driving the jeep"
              className={fieldClass}
              value={request}
              onChange={(e) => setRequest(e.target.value)}
            />
            <div>
              <PillButton
                size="md"
                variant="idea"
                icon={isAsking ? LoaderCircle : MessageCircleQuestion}
                onClick={handleAsk}
                disabled={isAsking || !request.trim()}
              >
                {isAsking ? 'Thinking…' : 'Ask'}
              </PillButton>
            </div>
            <p role="alert" className="text-base font-medium empty:hidden">
              {askError}
            </p>
            {proposal && (
              <div className="flex flex-col gap-3 rounded-2xl border-2 border-litale-sage bg-litale-wash p-4">
                <p className="font-semibold">Suggested change</p>
                <PictureDetails scene={proposal} labelOf={labelOf} />
                <div className="flex flex-wrap gap-3">
                  <PillButton size="md" icon={CheckIcon} onClick={applyProposal}>
                    Use this
                  </PillButton>
                  <PillButton size="md" variant="secondary" onClick={() => setProposal(null)}>
                    Discard
                  </PillButton>
                </div>
              </div>
            )}
          </Section>
        )}

        {/* 5 · Picture */}
        <Section title="Coloring page">
          <Picture entry={entry} number={number} />
          {problem && entry.state !== 'accepted' && (
            <p role="alert" className="text-base font-medium">
              {problem}
            </p>
          )}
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
        </Section>
      </div>
    </dialog>
  );
}
