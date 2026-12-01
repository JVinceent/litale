import { Check, ImageOff, LoaderCircle, RefreshCw, WandSparkles } from 'lucide-react';
import Card from '../ui/Card';
import PillButton from '../ui/PillButton';

/**
 * One scene's picture in Step 3: make it, then Accept or Try again.
 *
 * Props
 *  - scene: { id, position, text }
 *  - entry: { state: 'empty'|'working'|'ready'|'failed'|'accepted', page?, error? }
 *  - problem: why the picture cannot be made yet (from the cast), or null
 *  - busy: another picture is being made
 *  - onMake(), onAccept()
 */
export default function ScenePictureCard({ scene, entry, problem, busy, onMake, onAccept }) {
  const { state, page, error } = entry;
  const number = scene.position;
  const hasImage = (state === 'ready' || state === 'accepted') && page?.pageUrl;

  return (
    <Card as="li" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xl font-bold">Scene {number}</h3>
        {state === 'accepted' && (
          <span className="inline-flex items-center gap-1 rounded-full bg-litale-mint px-3 py-1 text-base font-semibold text-litale-forest">
            <Check aria-hidden="true" className="h-5 w-5" strokeWidth={2.5} /> Accepted
          </span>
        )}
      </div>
      <p className="line-clamp-3 text-lg">{scene.text}</p>

      <div
        className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl border border-litale-border bg-litale-wash"
        aria-live="polite"
      >
        {hasImage && (
          <img
            src={page.pageUrl}
            alt={`Coloring page for scene ${number}`}
            className="h-full w-full bg-white object-contain"
          />
        )}
        {state === 'working' && (
          <span className="flex flex-col items-center gap-2 text-lg font-semibold text-litale-forest">
            <LoaderCircle aria-hidden="true" className="h-10 w-10 animate-spin" strokeWidth={2.25} />
            Drawing… this takes about 20 seconds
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

      {problem && state !== 'accepted' && (
        <p role="alert" className="text-base font-medium">
          {problem}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        {state === 'empty' ? (
          <PillButton size="md" icon={WandSparkles} onClick={onMake} disabled={busy || Boolean(problem)}>
            Make picture
          </PillButton>
        ) : (
          <PillButton
            size="md"
            variant="secondary"
            icon={RefreshCw}
            onClick={onMake}
            disabled={busy || state === 'working' || Boolean(problem)}
          >
            Try again
          </PillButton>
        )}
        {state === 'ready' && (
          <PillButton size="md" icon={Check} onClick={onAccept} disabled={busy}>
            Accept
          </PillButton>
        )}
      </div>
    </Card>
  );
}
