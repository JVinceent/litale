import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Pencil, WandSparkles } from 'lucide-react';
import Eyebrow from '../components/ui/Eyebrow';
import PillButton from '../components/ui/PillButton';
import DraftStatusPill from '../components/review/DraftStatusPill';
import TranscriptCard from '../components/review/TranscriptCard';
import DraftCard from '../components/review/DraftCard';
import Storyboard from '../components/review/Storyboard';
import ScenePopup from '../components/review/ScenePopup';
import {
  COLORING_PAGE_STATUS,
  canGenerateColoringPages,
  listStoryPeople,
  sceneCastProblem,
  validateScenes,
} from '../domain/story';
import { useAppServices } from '../adapters/inbound/AppServicesContext';

const EMPTY_PICTURE = { state: 'empty' };

/** The entry for a page the backend already has: accepted first, else the newest to review. */
const entryFromHistory = (history = []) => {
  const accepted = history.find((p) => p.status === COLORING_PAGE_STATUS.ACCEPTED);
  if (accepted) return { state: 'accepted', page: accepted };
  const ready = history.find((p) => p.status === COLORING_PAGE_STATUS.READY_FOR_REVIEW);
  return ready ? { state: 'ready', page: ready } : null;
};

/**
 * STEP 2 · REVIEW & GENERATE
 *
 * Props
 *  - story: the active story (null if the user jumped here from the nav)
 *  - userName: storyteller's name ("Lola")
 *  - onPrepareForPictures({ story, draft }) => Promise<Story>
 *      Saves and approves the draft so a scene's picture can be made from the popup.
 *  - onApprove({ story, transcript, transcriptData, scenes, pages }) => Promise
 *      Called by "Approve & Generate". The parent saves it and moves to Illustrate.
 */
export default function ReviewScreen({ story, userName, onPrepareForPictures, onApprove }) {
  const { storyUseCases } = useAppServices();

  // A previously approved draft is shown straight away; otherwise ask the AI.
  const [draft, setDraft] = useState(() =>
    story?.scenes
      ? {
          transcript: story.transcript,
          transcriptData: story.transcriptData ?? null,
          scenes: story.scenes,
          storyCharacters: story.storyCharacters ?? [],
        }
      : null,
  );
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  // Scene popup and pictures
  const [openSceneId, setOpenSceneId] = useState(null);
  const [cast, setCast] = useState({});
  const [pictures, setPictures] = useState({});
  const [busySceneId, setBusySceneId] = useState(null);

  // Latest values for async handlers.
  const storyRef = useRef(story);
  const draftRef = useRef(draft);
  const mounted = useRef(true);
  useEffect(() => {
    storyRef.current = story;
  }, [story]);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);
  useEffect(() => {
    // Set on every mount: React's strict mode mounts, unmounts and mounts again in development.
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Runs once per mount — the parent remounts this screen for each story.
  useEffect(() => {
    if (draft) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const result = await storyUseCases.generateDraft({
          familyId: story?.familyId ?? null,
          storyId: story?.id ?? null,
          audioUrl: story?.audioUrl ?? null,
          narratorName: userName,
        });
        if (!cancelled) {
          setDraft({
            transcript: result.transcript,
            transcriptData: result.transcriptData,
            scenes: result.scenes,
            storyCharacters: result.storyCharacters ?? [],
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || 'Could not generate your story draft right now. Please try again.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Pages made earlier for this story (for example after coming back to Review).
  useEffect(() => {
    if (!story?.scenes || !canGenerateColoringPages(story)) return;
    story.scenes.forEach((scene) => {
      storyUseCases
        .listScenePictures({ story, sceneId: scene.id })
        .then((history) => {
          const entry = entryFromHistory(history);
          if (entry && mounted.current) setPictures((prev) => (prev[scene.id] ? prev : { ...prev, [scene.id]: entry }));
        })
        .catch(() => {});
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const people = useMemo(
    () => (draft ? listStoryPeople({ storyCharacters: draft.storyCharacters, scenes: draft.scenes }) : []),
    [draft],
  );

  // First guesses for anyone not chosen yet; the parent's choices are never overwritten.
  useEffect(() => {
    setCast((prev) => {
      const missing = people.filter((p) => !prev[p.id]);
      if (!missing.length) return prev;
      const next = { ...prev };
      missing.forEach((p) => {
        next[p.id] = { design: p.suggestedDesign, lifeStage: p.suggestedLifeStage };
      });
      return next;
    });
  }, [people]);

  const isReady = Boolean(draft);
  const entryOf = (sceneId) => pictures[sceneId] ?? EMPTY_PICTURE;
  const setEntry = (sceneId, entry) => {
    if (mounted.current) setPictures((prev) => ({ ...prev, [sceneId]: entry }));
  };

  const changeScene = (sceneId, patch) => {
    setError('');
    setDraft((prev) => ({
      ...prev,
      scenes: prev.scenes.map((scene) => (scene.id === sceneId ? { ...scene, ...patch } : scene)),
    }));
  };

  const handleChangeScene = (sceneId, text) => changeScene(sceneId, { text });

  const handleCastChange = (personId, change) =>
    setCast((prev) => ({ ...prev, [personId]: { ...prev[personId], ...change } }));

  const handleAsk = (scene, request) => storyUseCases.reviseScene({ story: storyRef.current, scene, request });

  // Generate approves first: the current draft is saved as the approved story, then drawn.
  const handleGenerate = async (scene) => {
    const previous = entryOf(scene.id).page ?? null;
    const check = validateScenes(draftRef.current.scenes);
    if (!check.valid) {
      setEntry(scene.id, { state: 'failed', error: check.error });
      return;
    }
    setBusySceneId(scene.id);
    setEntry(scene.id, { state: 'working' });
    try {
      const { transcript, transcriptData } = draftRef.current;
      const ready = await onPrepareForPictures({
        story: storyRef.current,
        draft: { transcript, transcriptData, scenes: check.scenes },
      });
      storyRef.current = ready;
      if (previous?.generationId && previous.status !== COLORING_PAGE_STATUS.FAILED) {
        // The parent asked for another one.
        storyUseCases
          .reviewScenePicture({ story: ready, sceneId: scene.id, generationId: previous.generationId, status: 'rejected' })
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

  const handleAccept = async (scene) => {
    const { page } = entryOf(scene.id);
    setBusySceneId(scene.id);
    try {
      const reviewed = await storyUseCases.reviewScenePicture({
        story: storyRef.current,
        sceneId: scene.id,
        generationId: page.generationId,
        status: 'accepted',
      });
      setEntry(scene.id, { state: 'accepted', page: { ...page, ...reviewed, pageUrl: reviewed.pageUrl ?? page.pageUrl } });
    } catch (err) {
      setEntry(scene.id, { state: 'ready', page, error: err?.message });
    } finally {
      if (mounted.current) setBusySceneId(null);
    }
  };

  const handleApprove = async () => {
    const check = validateScenes(draft.scenes);
    if (!check.valid) {
      setIsEditing(true);
      setError(check.error);
      return;
    }
    setIsEditing(false);
    setIsSaving(true);
    setError('');
    try {
      const pages = Object.fromEntries(
        Object.entries(pictures)
          .filter(([, entry]) => entry.state === 'accepted')
          .map(([sceneId, entry]) => [sceneId, entry.page]),
      );
      await onApprove({
        story: storyRef.current,
        transcript: draft.transcript,
        transcriptData: draft.transcriptData ?? null,
        scenes: check.scenes,
        pages,
      });
    } catch (err) {
      setError(err?.message || 'Could not save your draft right now. Please try again.');
    } finally {
      if (mounted.current) setIsSaving(false);
    }
  };

  const openIndex = draft?.scenes.findIndex((s) => s.id === openSceneId) ?? -1;
  const openScene = openIndex >= 0 ? draft.scenes[openIndex] : null;
  const openScenePeople = openScene
    ? people.filter((p) => (openScene.characters ?? []).some((c) => c.character_id === p.id))
    : [];

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      {/* ── Header ───────────────────────────────────────────── */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Step 2 · Review &amp; Generate</Eyebrow>
          <h1 className="mt-3 text-3xl font-bold leading-snug sm:text-4xl">Here&apos;s your story draft</h1>
        </div>
        <DraftStatusPill isReady={isReady} />
      </div>

      {/* ── Transcript → Draft ───────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-5">
        <TranscriptCard userName={userName} paragraphs={draft?.transcript} />
        <span
          aria-hidden="true"
          className="flex h-14 w-14 items-center justify-center self-center justify-self-center rounded-full border-2 border-litale-forest bg-litale-butter text-litale-forest"
        >
          <ArrowRight className="h-7 w-7 rotate-90 lg:rotate-0" strokeWidth={2.5} />
        </span>
        <DraftCard scenes={draft?.scenes} isEditing={isEditing} onChangeScene={handleChangeScene} />
      </div>

      <Storyboard scenes={draft?.scenes} pictures={pictures} onOpenScene={setOpenSceneId} />

      {openScene && (
        <ScenePopup
          key={openScene.id}
          scene={openScene}
          number={openIndex + 1}
          people={openScenePeople}
          cast={cast}
          onCastChange={handleCastChange}
          entry={entryOf(openScene.id)}
          problem={sceneCastProblem(openScene, cast, people)}
          busy={Boolean(busySceneId) || isSaving}
          onChangeScene={(patch) => changeScene(openScene.id, patch)}
          onAsk={(request) => handleAsk(openScene, request)}
          onGenerate={() => handleGenerate(openScene)}
          onAccept={() => handleAccept(openScene)}
          onClose={() => setOpenSceneId(null)}
        />
      )}

      {/* ── Actions ──────────────────────────────────────────── */}
      <div className="flex flex-col items-stretch gap-4 sm:flex-row sm:items-center sm:justify-end">
        <p role="alert" className="text-lg font-medium text-litale-ink empty:hidden sm:mr-auto">
          {error}
        </p>
        <PillButton
          variant="secondary"
          icon={isEditing ? Check : Pencil}
          onClick={() => setIsEditing((editing) => !editing)}
          disabled={!isReady || isSaving}
          aria-pressed={isEditing}
          className="sm:min-w-[220px]"
        >
          {isEditing ? 'Done editing' : 'Edit words'}
        </PillButton>
        <PillButton
          variant="primary"
          icon={WandSparkles}
          onClick={handleApprove}
          disabled={!isReady || isSaving || Boolean(busySceneId)}
          className="sm:min-w-[260px]"
        >
          {isSaving ? 'Saving…' : 'Approve & Generate'}
        </PillButton>
      </div>
    </div>
  );
}
