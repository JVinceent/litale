import { LoaderCircle } from 'lucide-react';
import { CheckIcon } from '../icons';
import Card from '../ui/Card';
import Eyebrow from '../ui/Eyebrow';
import { getSceneIcon } from '../../constants/sceneIcons';

const PLACEHOLDER_SCENES = [1, 2, 3, 4].map((n) => ({ id: `placeholder-${n}`, title: '' }));

const BADGES = {
  flagged: { text: 'Needs a change', className: 'bg-litale-butter text-litale-ink' },
  ready: { text: 'Check me', className: 'bg-litale-butter text-litale-ink' },
  accepted: { text: 'Accepted', className: 'bg-litale-mint text-litale-mint-ink', icon: CheckIcon },
};

function TileFace({ scene, index, entry, isLoaded, isFlagged = false }) {
  const Icon = getSceneIcon(scene.id);
  const pageUrl = (entry?.state === 'ready' || entry?.state === 'accepted') && entry.page?.pageUrl;
  const badge = isFlagged ? BADGES.flagged : BADGES[entry?.state];

  return (
    <>
      <span className="text-base font-semibold text-litale-forest-muted">
        Scene {index + 1}
      </span>
      {pageUrl ? (
        <img src={pageUrl} alt="" className="aspect-[4/3] w-full rounded-xl border border-litale-border bg-white object-contain" />
      ) : (
        <span
          aria-hidden="true"
          className="flex h-16 w-16 items-center justify-center rounded-full bg-litale-card text-litale-forest"
        >
          {entry?.state === 'working' ? (
            <LoaderCircle className="h-8 w-8 animate-spin" strokeWidth={2} />
          ) : (
            <Icon className="h-8 w-8" strokeWidth={2} />
          )}
        </span>
      )}
      {isLoaded ? (
        <span className="animate-fade-in text-lg font-semibold leading-snug">{scene.title}</span>
      ) : (
        <span aria-hidden="true" className="h-5 w-3/4 animate-pulse rounded-full bg-litale-mint" />
      )}
      {badge && (
        <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold ${badge.className}`}>
          {badge.icon && <badge.icon aria-hidden="true" className="h-4 w-4" strokeWidth={2.5} />}
          {badge.text}
        </span>
      )}
    </>
  );
}

/**
 * The four scenes of the draft. Once the draft is ready each tile is a button that opens the
 * scene popup, and shows the scene's coloring page when one exists.
 *
 * Props
 *  - scenes: the draft scenes, or null while loading
 *  - pictures: { [sceneId]: { state, page? } }
 *  - onOpenScene(sceneId)
 *  - isLocked: the story is being edited in the draft card, so scenes cannot be opened
 *  - flaggedId: the scene with words that are not okay for young readers (marked "Needs a change")
 */
export default function Storyboard({ scenes, pictures = {}, onOpenScene, isLocked = false, flaggedId = null }) {
  const items = scenes ?? PLACEHOLDER_SCENES;
  const tileClass =
    'flex min-h-[200px] w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-litale-sage bg-litale-wash p-5 text-center';

  return (
    <Card aria-labelledby="storyboard-heading">
      <Eyebrow>
        <span id="storyboard-heading">Interactive storyboard</span>
      </Eyebrow>
      {scenes && (
        <p className="mt-2 text-lg">
          {isLocked
            ? 'Save or cancel your story changes first, then tap a scene.'
            : 'Tap a scene to read it or make its coloring page.'}
        </p>
      )}
      <ol className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {items.map((scene, index) => (
          <li key={scene.id} className="flex">
            {scenes ? (
              <button
                type="button"
                onClick={() => onOpenScene(scene.id)}
                disabled={isLocked}
                aria-label={`Open scene ${index + 1}${scene.id === flaggedId ? ', needs a change' : ''}`}
                className={`${tileClass} ${scene.id === flaggedId ? '!border-solid !border-litale-stop' : ''} transition-colors duration-200 hover:border-litale-forest hover:bg-litale-mint focus-visible:border-litale-forest disabled:cursor-not-allowed disabled:opacity-60`}
              >
                <TileFace scene={scene} index={index} entry={pictures[scene.id]} isLoaded isFlagged={scene.id === flaggedId} />
              </button>
            ) : (
              <div className={tileClass}>
                <TileFace scene={scene} index={index} isLoaded={false} />
              </div>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}
