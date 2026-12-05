import { useEffect, useMemo, useRef, useState } from 'react';
import { CircleAlert } from 'lucide-react';
import { ArrowRightIcon, CheckIcon, WandIcon } from '../components/icons';
import Eyebrow from '../components/ui/Eyebrow';
import PillButton from '../components/ui/PillButton';
import DraftFailed from '../components/review/DraftFailed';
import DraftStatusPill from '../components/review/DraftStatusPill';
import TranscriptCard from '../components/review/TranscriptCard';
import DraftCard from '../components/review/DraftCard';
import Storyboard from '../components/review/Storyboard';
import ScenePopup from '../components/review/ScenePopup';
import TotoHelper from '../components/review/TotoHelper';
import { applyChoice, openAsks, scenesForAsk, typedPlace } from '../domain/totoAsks';
import { DEFAULT_LANGUAGE } from '../constants/languages';
import {
  COLORING_PAGE_STATUS,
  canGenerateColoringPages,
  listStoryPeople,
  sceneCastProblem,
  validateScenes,
} from '../domain/story';
import { describeDraftFailure } from '../domain/draftFailure';
import { flaggedFrom, flaggedSceneId, remindOnOpen } from '../domain/contentSafety';
import { useAppServices } from '../adapters/inbound/AppServicesContext';
import { usePopup } from '../adapters/inbound/PopupContext';

const EMPTY_PICTURE = { state: 'empty' };

// Transcript <-> textarea: a blank line separates paragraphs.
const transcriptToText = (paragraphs = []) => paragraphs.join('\n\n');
const textToTranscript = (text) =>
  text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

const cleanScenes = (scenes) =>
  scenes.map((scene) => ({
    ...scene,
    text: scene.text.trim(),
    ...(typeof scene.textTl === 'string' ? { textTl: scene.textTl.trim() } : {}),
  }));

// The language that is missing words, or null when every scene is filled in.
const findEmptyLanguage = (scenes) => {
  if (scenes.some((scene) => !scene.text)) return 'en';
  if (scenes.some((scene) => scene.textTl === '')) return 'tl';
  return null;
};

const EMPTY_SCENE_ERROR = {
  en: 'Every scene needs a few words before we draw the pictures.',
  tl: 'Every scene needs a few Tagalog words too.',
};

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
 *  - preset: demo story id when started with "Try a demo story" (no recording to process)
 *  - onSaveDraft({ story, transcript, scenes }) => Promise<Story>
 *      Called by "Save Transcript" / "Save Changes" so later steps see the edits.
 *  - onPrepareForPictures({ story, draft }) => Promise<Story>
 *      Saves and approves the draft so a scene's picture can be made from the popup.
 *  - onApprove({ story, transcript, transcriptData, scenes, pages }) => Promise
 *      Called by "Approve & Generate". The parent saves it and moves to Illustrate.
 *  - onRecordAgain()
 *      Offered when the recording could not be turned into a draft.
 */
export default function ReviewScreen({
  story,
  preset = null,
  userName,
  onSaveDraft,
  onPrepareForPictures,
  onApprove,
  onRecordAgain,
  onDirtyChange = null,
}) {
  const { storyUseCases } = useAppServices();
  const popup = usePopup();
  // { flagged, category, where } when the story has words that are not okay for young readers.
  const [safety, setSafety] = useState(() => story?.storyNotes?.safety ?? null);

  // A previously approved draft is shown straight away; otherwise ask the AI.
  const [draft, setDraft] = useState(() =>
    story?.scenes
      ? {
          transcript: story.transcript ?? [],
          transcriptData: story.transcriptData ?? null,
          scenes: story.scenes,
          storyCharacters: story.storyCharacters ?? [],
          storyNotes: story.storyNotes ?? null,
        }
      : null,
  );
  const [language, setLanguage] = useState(DEFAULT_LANGUAGE);
  const [transcriptEdit, setTranscriptEdit] = useState(null); // string while editing
  const [scenesBeforeEdit, setScenesBeforeEdit] = useState(null); // snapshot for Cancel
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState(null); // why there is no draft
  const [attempt, setAttempt] = useState(0); // "Try again" starts another one

  useEffect(() => {
    const dirty = transcriptEdit !== null || scenesBeforeEdit !== null;
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [transcriptEdit, scenesBeforeEdit, onDirtyChange]);

  useEffect(() => {
    if (error) popup.notifyError(error);
  }, [error, popup]);

  // Scene popup and pictures
  const [openSceneId, setOpenSceneId] = useState(null);
  const [cast, setCast] = useState({});
  const [pictures, setPictures] = useState({});
  const [busySceneId, setBusySceneId] = useState(null);

  // Toto's questions: ids answered or skipped, his panel, and the nudge before the first picture.
  const [handled, setHandled] = useState(() => new Set());
  const [totoOpen, setTotoOpen] = useState(false);
  const [ignored, setIgnored] = useState(false); // a question or the nudge was skipped: Toto is sad
  const [nudgeDone, setNudgeDone] = useState(false); // the nudge shows once per visit
  const [nudgeSceneId, setNudgeSceneId] = useState(null);
  const [drawSceneId, setDrawSceneId] = useState(null); // "Draw scene N now" after answering
  const [pendingDrawId, setPendingDrawId] = useState(null);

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

  // An already-made draft that still has words to change: say so once when it opens.
  useEffect(() => {
    if (story?.scenes && remindOnOpen(story?.storyNotes?.safety)) popup.notifyUnsafe({ where: story.storyNotes.safety.where });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Runs once per mount (the parent remounts this screen for each story) and once per retry.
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
          preset,
        });
        if (!cancelled) {
          if (result.storyNotes?.safety?.flagged) {
            setSafety(result.storyNotes.safety);
            popup.notifyUnsafe({ where: result.storyNotes.safety.where });
          }
          setDraft({
            transcript: result.transcript,
            transcriptData: result.transcriptData,
            scenes: result.scenes,
            storyCharacters: result.storyCharacters ?? [],
            storyNotes: result.storyNotes ?? null,
          });
        }
      } catch (err) {
        if (!cancelled) setFailure(describeDraftFailure(err, userName));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const isEditingScenes = scenesBeforeEdit !== null;
  const isEditingTranscript = transcriptEdit !== null;
  // While an editor is open, saving is the next step — Approve steps back to secondary.
  const isEditingAnything = isEditingScenes || isEditingTranscript;
  const isDrawing = Boolean(busySceneId);
  const emptyTranscriptError = `${userName}'s words can't be empty. Type them back in, or press Cancel.`;

  // Warn before accidentally closing/reloading while edits are unsaved or a page is being drawn.
  useEffect(() => {
    if (!isEditingAnything && !isDrawing) return undefined;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isEditingAnything, isDrawing]);

  const say = (message, isError = false) => {
    setError(isError ? message : '');
    setNotice(isError ? '' : message);
  };

  const entryOf = (sceneId) => pictures[sceneId] ?? EMPTY_PICTURE;
  const setEntry = (sceneId, entry) => {
    if (mounted.current) setPictures((prev) => ({ ...prev, [sceneId]: entry }));
  };

  // Severe words: one kind popup, and the scene card says it needs a change.
  const showUnsafe = (flag) => {
    if (!mounted.current) return;
    setSafety({ flagged: true, ...flag });
    popup.notifyUnsafe({ where: flag.where });
  };

  const changeScene = (sceneId, patch) => {
    setError('');
    setDraft((prev) => ({
      ...prev,
      scenes: prev.scenes.map((scene) => (scene.id === sceneId ? { ...scene, ...patch } : scene)),
    }));
  };

  const handleChangeScene = (sceneId, field, text) => changeScene(sceneId, { [field]: text });

  // Saves the words; an editor only closes once they are stored.
  const persist = async (next, message) => {
    setIsSaving(true);
    say('');
    try {
      storyRef.current = await onSaveDraft({ story: storyRef.current, transcript: next.transcript, scenes: next.scenes });
      if (!mounted.current) return false;
      setDraft(next);
      // The server says whether the saved words still need a change.
      const notes = storyRef.current?.storyNotes;
      if (notes && 'safety' in notes) setSafety(notes.safety);
      say(message);
      return true;
    } catch (err) {
      const flag = flaggedFrom(err);
      if (flag) showUnsafe(flag);
      else if (mounted.current) say(err?.message || 'Could not save your changes right now. Please try again.', true);
      return false;
    } finally {
      if (mounted.current) setIsSaving(false);
    }
  };

  /* ── Transcript editing ─────────────────────────────── */
  const startTranscriptEdit = () => {
    say('');
    setTranscriptEdit(transcriptToText(draft.transcript));
  };

  const cancelTranscriptEdit = () => {
    setTranscriptEdit(null);
    say('');
  };

  const saveTranscript = async () => {
    const transcript = textToTranscript(transcriptEdit);
    if (!transcript.length) {
      say(emptyTranscriptError, true);
      return;
    }
    // An open story editor keeps its unsaved words; only the transcript is stored.
    const scenes = isEditingScenes ? scenesBeforeEdit : draft.scenes;
    const openScenes = draft.scenes;
    if (await persist({ ...draft, transcript, scenes }, 'Transcript saved.')) {
      if (isEditingScenes) setDraft((prev) => ({ ...prev, scenes: openScenes }));
      setTranscriptEdit(null);
    }
  };

  /* ── Story editing ──────────────────────────────────── */
  const startSceneEdit = () => {
    say('');
    setScenesBeforeEdit(draft.scenes);
  };

  const cancelSceneEdit = () => {
    setDraft((prev) => ({ ...prev, scenes: scenesBeforeEdit }));
    setScenesBeforeEdit(null);
    say('');
  };

  // Cleaned scenes, or null (after pointing at the empty language) if any are blank.
  const checkScenes = () => {
    const scenes = cleanScenes(draft.scenes);
    const emptyLanguage = findEmptyLanguage(scenes);
    if (!emptyLanguage) return scenes;
    setLanguage(emptyLanguage);
    if (!isEditingScenes) setScenesBeforeEdit(draft.scenes);
    say(EMPTY_SCENE_ERROR[emptyLanguage], true);
    return null;
  };

  const saveScenes = async () => {
    const scenes = checkScenes();
    if (scenes && (await persist({ ...draft, scenes }, 'Story changes saved.'))) setScenesBeforeEdit(null);
  };

  /* ── Toto's questions ───────────────────────────────── */
  const asks = useMemo(
    () => (draft ? openAsks({ asks: draft.storyNotes?.asks, scenes: draft.scenes, cast, people, handled }) : []),
    [draft, cast, people, handled],
  );
  const totoMood = asks.length === 0 ? 'welcome' : ignored ? 'sad' : 'asking';
  const markHandled = (ask) => setHandled((prev) => new Set(prev).add(ask.id));

  // A changed draft is shown at once and saved, so later steps see the answer.
  const saveAnswer = (next) => {
    setDraft(next);
    draftRef.current = next;
    return persist(next, 'Saved.');
  };

  const handleChoose = (ask, value) => {
    const out = applyChoice({ ask, value, draft: draftRef.current, cast });
    setCast(out.cast);
    if (out.draft !== draftRef.current) saveAnswer(out.draft);
    markHandled(ask);
  };

  const handleSkip = (ask) => {
    markHandled(ask);
    setIgnored(true);
  };

  // The change the language model proposes for one scene, put into the draft.
  const reviseInto = async (current, scene, request) => {
    let revised;
    try {
      revised = await storyUseCases.reviseScene({ story: storyRef.current, scene, request: request.slice(0, 300) });
    } catch (err) {
      if (flaggedFrom(err)) popup.notifyUnsafe({ where: 'request' });
      throw err;
    }
    const { visual, characters, setting, time, objects } = revised;
    return {
      ...current,
      scenes: current.scenes.map((s) => (s.id === scene.id ? { ...s, visual, characters, setting, time, objects } : s)),
    };
  };

  // A typed answer: a place is used as typed; anything else goes to the scene assistant. Throws on failure.
  const handleType = async (ask, text) => {
    let next = draftRef.current;
    if (ask.kind === 'place') {
      next = typedPlace(next, ask.scene, text);
    } else {
      for (const scene of scenesForAsk(ask, next.scenes)) {
        next = await reviseInto(next, scene, `${ask.text} Answer: ${text}`);
      }
    }
    if (!(await saveAnswer(next))) throw new Error('Not saved');
    markHandled(ask);
  };

  const handleAskChange = async (sceneNumber, text) => {
    const scene = draftRef.current.scenes.find((s) => s.position === sceneNumber) ?? draftRef.current.scenes[sceneNumber - 1];
    const next = await reviseInto(draftRef.current, scene, text);
    if (!(await saveAnswer(next))) throw new Error('Not saved');
  };

  // Generate asks once first while Toto still has questions.
  const requestGenerate = (scene) => {
    if (asks.length && !nudgeDone) {
      setNudgeSceneId(scene.id);
      return;
    }
    handleGenerate(scene);
  };

  const answerNudge = () => {
    setNudgeDone(true);
    setNudgeSceneId(null);
    setDrawSceneId(openSceneId);
    setOpenSceneId(null);
    setTotoOpen(true);
  };

  const skipNudge = (scene) => {
    setNudgeDone(true);
    setNudgeSceneId(null);
    setIgnored(true);
    handleGenerate(scene);
  };

  const askToto = () => {
    setOpenSceneId(null);
    setTotoOpen(true);
  };

  const drawNow = () => {
    setTotoOpen(false);
    setOpenSceneId(drawSceneId);
    setPendingDrawId(drawSceneId);
    setDrawSceneId(null);
  };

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
      // Approval passed the check, so any old "needs a change" badge goes away.
      if (mounted.current && ready?.storyNotes && 'safety' in ready.storyNotes) setSafety(ready.storyNotes.safety);
      if (previous?.generationId && previous.status !== COLORING_PAGE_STATUS.FAILED) {
        // The parent asked for another one.
        storyUseCases
          .reviewScenePicture({ story: ready, sceneId: scene.id, generationId: previous.generationId, status: 'rejected' })
          .catch(() => {});
      }
      const page = await storyUseCases.makeScenePicture({ story: ready, sceneId: scene.id, cast });
      setEntry(scene.id, page.status === COLORING_PAGE_STATUS.FAILED ? { state: 'failed' } : { state: 'ready', page });
    } catch (err) {
      const flag = flaggedFrom(err);
      if (flag) {
        setEntry(scene.id, previous ? { state: previous.status === COLORING_PAGE_STATUS.ACCEPTED ? 'accepted' : 'ready', page: previous } : EMPTY_PICTURE);
        showUnsafe(flag);
        return;
      }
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
    // Anything still open in an editor counts as saved.
    const transcript = isEditingTranscript ? textToTranscript(transcriptEdit) : draft.transcript;
    if (isEditingTranscript && !transcript.length) {
      say(emptyTranscriptError, true);
      return;
    }
    const scenes = checkScenes();
    if (!scenes) return;
    say('');
    setIsSaving(true);
    try {
      const pages = Object.fromEntries(
        Object.entries(pictures)
          .filter(([, entry]) => entry.state === 'accepted')
          .map(([sceneId, entry]) => [sceneId, entry.page]),
      );
      await onApprove({
        story: storyRef.current,
        transcript,
        transcriptData: draft.transcriptData ?? null,
        scenes,
        pages,
      });
    } catch (err) {
      const flag = flaggedFrom(err);
      if (flag) showUnsafe(flag);
      else if (mounted.current) say(err?.message || 'Could not save your draft right now. Please try again.', true);
    } finally {
      if (mounted.current) setIsSaving(false);
    }
  };

  const retryDraft = () => {
    setFailure(null);
    setAttempt((n) => n + 1);
  };

  const openIndex = draft?.scenes.findIndex((s) => s.id === openSceneId) ?? -1;
  const openScene = openIndex >= 0 ? draft.scenes[openIndex] : null;

  // "Draw scene N now": once that scene's popup is open again, start its picture with the new answers.
  useEffect(() => {
    if (!pendingDrawId || !openScene || openScene.id !== pendingDrawId) return;
    setPendingDrawId(null);
    handleGenerate(openScene);
  }, [pendingDrawId, openScene]); // eslint-disable-line react-hooks/exhaustive-deps

  const header = (status, title) => (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <Eyebrow>Step 2 · Review &amp; Generate</Eyebrow>
        <h1 className="mt-3 text-3xl font-bold leading-snug sm:text-4xl">{title}</h1>
      </div>
      <DraftStatusPill status={status} />
    </div>
  );

  if (failure && !draft) {
    return (
      <div className="flex flex-col gap-6 lg:gap-8">
        {header('failed', "Let's try that again")}
        <DraftFailed failure={failure} onRecordAgain={onRecordAgain} onRetry={retryDraft} />
      </div>
    );
  }

  return (
    // Bottom space so Toto, floating bottom-left, never covers the last line.
    <div className="flex flex-col gap-6 pb-24 lg:gap-8">
      {/* ── Header ───────────────────────────────────────────── */}
      {header(isReady ? 'ready' : 'working', "Here's your story draft")}

      {/* ── Transcript → Draft ───────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-5">
        <TranscriptCard
          userName={userName}
          paragraphs={draft?.transcript}
          editText={transcriptEdit}
          onEdit={startTranscriptEdit}
          onChangeEdit={setTranscriptEdit}
          onSave={saveTranscript}
          onCancel={cancelTranscriptEdit}
          disabled={isSaving || isDrawing}
        />
        <span
          aria-hidden="true"
          className="flex h-14 w-14 items-center justify-center self-center justify-self-center rounded-full border-2 border-litale-forest bg-litale-butter text-litale-forest"
        >
          <ArrowRightIcon className="h-7 w-7 rotate-90 lg:rotate-0" strokeWidth={2.5} />
        </span>
        <DraftCard
          scenes={draft?.scenes}
          language={language}
          onChangeLanguage={setLanguage}
          isEditing={isEditingScenes}
          onEdit={startSceneEdit}
          onSave={saveScenes}
          onCancel={cancelSceneEdit}
          onChangeScene={handleChangeScene}
          disabled={isSaving || isDrawing}
        />
      </div>

      <Storyboard
        scenes={draft?.scenes}
        pictures={pictures}
        onOpenScene={setOpenSceneId}
        isLocked={isEditingScenes}
        flaggedId={flaggedSceneId({ safety, scenes: draft?.scenes })}
      />

      {openScene && (
        <ScenePopup
          key={openScene.id}
          scene={openScene}
          number={openIndex + 1}
          entry={entryOf(openScene.id)}
          problem={sceneCastProblem(openScene, cast, people)}
          busy={Boolean(busySceneId) || isSaving}
          nudge={nudgeSceneId === openScene.id ? { count: asks.length } : null}
          onNudgeAnswer={answerNudge}
          onNudgeSkip={() => skipNudge(openScene)}
          onAskToto={askToto}
          onChangeScene={(patch) => changeScene(openScene.id, patch)}
          onGenerate={() => requestGenerate(openScene)}
          onAccept={() => handleAccept(openScene)}
          onClose={() => {
            setNudgeSceneId(null);
            setOpenSceneId(null);
          }}
        />
      )}

      {isReady && (
        <TotoHelper
          asks={asks}
          mood={totoMood}
          open={totoOpen && !openScene}
          onOpenChange={setTotoOpen}
          disabled={isEditingAnything || isDrawing || isSaving}
          onChoose={handleChoose}
          onSkip={handleSkip}
          onType={handleType}
          onAskChange={handleAskChange}
          sceneCount={draft.scenes.length}
          drawSceneNumber={drawSceneId ? draft.scenes.findIndex((s) => s.id === drawSceneId) + 1 : null}
          onDrawNow={drawNow}
        />
      )}

      {/* ── Actions ──────────────────────────────────────────── */}
      <div className="flex flex-col items-stretch gap-4 sm:flex-row sm:items-center sm:justify-end">
        <div className="sm:mr-auto">
          <p role="alert" className="flex items-center gap-2 text-lg font-semibold text-litale-ink empty:hidden">
            {error && <CircleAlert aria-hidden="true" className="h-6 w-6 shrink-0 text-litale-stop" strokeWidth={2.5} />}
            {error}
          </p>
          <p role="status" className="flex items-center gap-2 text-lg font-medium text-litale-forest empty:hidden">
            {notice && <CheckIcon aria-hidden="true" className="h-5 w-5 shrink-0" strokeWidth={3} />}
            {notice}
          </p>
        </div>
        <PillButton
          variant={isEditingAnything ? 'secondary' : 'primary'}
          icon={WandIcon}
          onClick={handleApprove}
          disabled={!isReady || isDrawing}
          busy={isSaving}
          className="sm:min-w-[260px]"
        >
          {isSaving ? 'Saving…' : 'Approve & Generate'}
        </PillButton>
      </div>
    </div>
  );
}
