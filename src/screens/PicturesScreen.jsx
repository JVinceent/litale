import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, WandSparkles } from 'lucide-react';
import Eyebrow from '../components/ui/Eyebrow';
import Card from '../components/ui/Card';
import PillButton from '../components/ui/PillButton';
import CastPicker from '../components/pictures/CastPicker';
import ScenePictureCard from '../components/pictures/ScenePictureCard';
import { COLORING_PAGE_STATUS, canGenerateColoringPages, listStoryPeople, sceneCastProblem } from '../domain/story';
import { useAppServices } from '../adapters/inbound/AppServicesContext';

const EMPTY = { state: 'empty' };

const initialCast = (people) =>
  Object.fromEntries(
    people.map((p) => [p.id, { design: p.suggestedDesign, lifeStage: p.suggestedLifeStage }]),
  );

/** The entry for a page the backend already has: accepted first, else the newest to review. */
const entryFromHistory = (history = []) => {
  const accepted = history.find((p) => p.status === COLORING_PAGE_STATUS.ACCEPTED);
  if (accepted) return { state: 'accepted', page: accepted };
  const ready = history.find((p) => p.status === COLORING_PAGE_STATUS.READY_FOR_REVIEW);
  return ready ? { state: 'ready', page: ready } : null;
};

/**
 * STEP 3 · PICTURES — the parent says who is who, Litale draws each scene as a coloring
 * page, and the parent accepts each page or asks for another before the child sees it.
 *
 * Props
 *  - story: the active, reviewed story
 *  - onApproveCharacters() => Promise<Story>   marks the cast as approved, returns the story
 *  - onDone({ [sceneId]: page }) => Promise    keeps the accepted pages, moves to Illustrate
 *  - onSkip()                                  continue without pictures (sample drawings)
 */
export default function PicturesScreen({ story, onApproveCharacters, onDone, onSkip }) {
  const { storyUseCases } = useAppServices();
  const scenes = useMemo(() => story?.scenes ?? [], [story]);
  const people = useMemo(() => listStoryPeople(story), [story]);

  const [cast, setCast] = useState(() => initialCast(people));
  const [entries, setEntries] = useState({});
  const [busySceneId, setBusySceneId] = useState(null);
  const [isMakingAll, setIsMakingAll] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  // The latest story, so long-running loops use the approved version.
  const storyRef = useRef(story);
  const mounted = useRef(true);
  useEffect(() => {
    storyRef.current = story;
  }, [story]);
  useEffect(() => {
    // Set on every mount: React's strict mode mounts, unmounts and mounts again in development.
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const setEntry = (sceneId, entry) => {
    if (mounted.current) setEntries((prev) => ({ ...prev, [sceneId]: entry }));
  };
  const entryOf = (sceneId) => entries[sceneId] ?? EMPTY;

  // Show pages made earlier for this story (for example after going back a step).
  useEffect(() => {
    if (!story || !canGenerateColoringPages(story)) return;
    scenes.forEach((scene) => {
      storyUseCases
        .listScenePictures({ story, sceneId: scene.id })
        .then((history) => {
          const entry = entryFromHistory(history);
          if (entry && mounted.current) setEntries((prev) => (prev[scene.id] ? prev : { ...prev, [scene.id]: entry }));
        })
        .catch(() => {});
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const problems = useMemo(
    () => Object.fromEntries(scenes.map((s) => [s.id, sceneCastProblem(s, cast, people)])),
    [scenes, cast, people],
  );

  const ensureReady = async () => {
    if (canGenerateColoringPages(storyRef.current)) return storyRef.current;
    storyRef.current = await onApproveCharacters();
    return storyRef.current;
  };

  const makePicture = async (scene, previousPage = null) => {
    setBusySceneId(scene.id);
    setError('');
    setEntry(scene.id, { state: 'working' });
    try {
      const ready = await ensureReady();
      if (previousPage?.generationId && previousPage.status !== COLORING_PAGE_STATUS.FAILED) {
        // Keep the history honest: the parent asked for another one.
        storyUseCases
          .reviewScenePicture({ story: ready, sceneId: scene.id, generationId: previousPage.generationId, status: 'rejected' })
          .catch(() => {});
      }
      const page = await storyUseCases.makeScenePicture({ story: ready, sceneId: scene.id, cast });
      setEntry(scene.id, page.status === COLORING_PAGE_STATUS.FAILED ? { state: 'failed' } : { state: 'ready', page });
    } catch (err) {
      setEntry(scene.id, { state: 'failed', error: err?.message });
    } finally {
      if (mounted.current) setBusySceneId(null);
    }
  };

  const handleMakeAll = async () => {
    setIsMakingAll(true);
    const todo = scenes.filter((s) => ['empty', 'failed'].includes(entryOf(s.id).state) && !problems[s.id]);
    for (const scene of todo) {
      if (!mounted.current) break;
      await makePicture(scene); // one at a time: the image service is slow and rate limited
    }
    if (mounted.current) setIsMakingAll(false);
  };

  const handleAccept = async (scene) => {
    const { page } = entryOf(scene.id);
    setBusySceneId(scene.id);
    setError('');
    try {
      const reviewed = await storyUseCases.reviewScenePicture({
        story: storyRef.current,
        sceneId: scene.id,
        generationId: page.generationId,
        status: 'accepted',
      });
      setEntry(scene.id, { state: 'accepted', page: { ...page, ...reviewed, pageUrl: reviewed.pageUrl ?? page.pageUrl } });
    } catch (err) {
      if (mounted.current) setError(err?.message || 'Could not accept this picture. Please try again.');
    } finally {
      if (mounted.current) setBusySceneId(null);
    }
  };

  const handleCastChange = (personId, change) =>
    setCast((prev) => ({ ...prev, [personId]: { ...prev[personId], ...change } }));

  const allAccepted = scenes.length > 0 && scenes.every((s) => entryOf(s.id).state === 'accepted');
  const anyToMake = scenes.some((s) => ['empty', 'failed'].includes(entryOf(s.id).state) && !problems[s.id]);
  const busy = Boolean(busySceneId) || isMakingAll || isSaving;

  const handleContinue = async () => {
    setIsSaving(true);
    setError('');
    try {
      await onDone(Object.fromEntries(scenes.map((s) => [s.id, entryOf(s.id).page])));
    } catch (err) {
      if (mounted.current) setError(err?.message || 'Could not save the pictures. Please try again.');
    } finally {
      if (mounted.current) setIsSaving(false);
    }
  };

  if (!story || scenes.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <Eyebrow>Step 3 · Pictures</Eyebrow>
        <Card>
          <p className="text-lg">Record a story and approve its scenes first. Then Litale can draw them here.</p>
        </Card>
        <div className="flex justify-end">
          <PillButton variant="secondary" icon={ArrowRight} iconPosition="end" onClick={onSkip}>
            Skip for now
          </PillButton>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <div>
        <Eyebrow>Step 3 · Pictures</Eyebrow>
        <h1 className="mt-3 text-3xl font-bold leading-snug sm:text-4xl">Make the coloring pages</h1>
        <p className="mt-2 max-w-3xl text-lg">
          Litale draws each scene as a coloring page. Check every page before your child sees it: accept it, or
          try again for a new one.
        </p>
      </div>

      <CastPicker people={people} cast={cast} disabled={busy} onChange={handleCastChange} />

      <div className="flex flex-wrap items-center gap-4">
        <PillButton icon={WandSparkles} onClick={handleMakeAll} disabled={busy || !anyToMake}>
          {isMakingAll ? 'Drawing the pictures…' : 'Make all pictures'}
        </PillButton>
        <p className="text-lg text-litale-forest-muted">One picture at a time, about 20 seconds each.</p>
      </div>

      <ul className="grid gap-5 md:grid-cols-2">
        {scenes.map((scene) => {
          const entry = entryOf(scene.id);
          return (
            <ScenePictureCard
              key={scene.id}
              scene={scene}
              entry={entry}
              problem={problems[scene.id]}
              busy={busy}
              onMake={() => makePicture(scene, entry.page ?? null)}
              onAccept={() => handleAccept(scene)}
            />
          );
        })}
      </ul>

      <div className="flex flex-col items-stretch gap-4 sm:flex-row sm:items-center sm:justify-end">
        <p role="alert" className="text-lg font-medium text-litale-ink empty:hidden sm:mr-auto">
          {error}
        </p>
        <PillButton variant="secondary" onClick={onSkip} disabled={busy}>
          Skip for now
        </PillButton>
        <PillButton
          icon={ArrowRight}
          iconPosition="end"
          onClick={handleContinue}
          disabled={!allAccepted || busy}
          className="sm:min-w-[260px]"
        >
          {isSaving ? 'Saving…' : 'Continue to Illustrate'}
        </PillButton>
      </div>
    </div>
  );
}
