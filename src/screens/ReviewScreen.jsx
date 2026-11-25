import { useEffect, useState } from 'react';
import { ArrowRight, Check, CircleAlert, WandSparkles } from 'lucide-react';
import Eyebrow from '../components/ui/Eyebrow';
import PillButton from '../components/ui/PillButton';
import DraftStatusPill from '../components/review/DraftStatusPill';
import TranscriptCard from '../components/review/TranscriptCard';
import DraftCard from '../components/review/DraftCard';
import Storyboard from '../components/review/Storyboard';
import { DEFAULT_LANGUAGE } from '../constants/languages';
import { generateGradeLevelStory, transcribeAudio } from '../services/mockApiService';

// Transcript <-> textarea: a blank line separates paragraphs.
const transcriptToText = (paragraphs) => paragraphs.join('\n\n');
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
  en: 'Every scene needs a few English words before we draw the pictures.',
  tl: 'Every scene needs a few Tagalog words too.',
};

/**
 * STEP 2 · REVIEW & GENERATE
 *
 * Props
 *  - story: the active story (null if the user jumped here from the nav)
 *  - userName: storyteller's name ("Lola")
 *  - onSaveDraft({ transcript, scenes }) => Promise
 *      Called by "Save Transcript" / "Save Changes" so later steps see the edits.
 *  - onApprove({ transcript, scenes }) => Promise
 *      Called by "Approve & Generate". The parent saves it and moves to Illustrate.
 */
export default function ReviewScreen({ story, userName, onApprove, onSaveDraft }) {
  // A previously approved draft is shown straight away; otherwise ask the AI.
  const [draft, setDraft] = useState(() =>
    story?.scenes ? { transcript: story.transcript ?? [], scenes: story.scenes } : null,
  );
  const [language, setLanguage] = useState(DEFAULT_LANGUAGE);
  const [transcriptEdit, setTranscriptEdit] = useState(null); // string while editing
  const [scenesBeforeEdit, setScenesBeforeEdit] = useState(null); // snapshot for Cancel
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Runs once per mount — the parent remounts this screen for each story.
  useEffect(() => {
    if (draft) return undefined;
    let cancelled = false;
    (async () => {
      const { transcript } = await transcribeAudio({ storyId: story?.id ?? null, audioUrl: story?.audioUrl ?? null });
      const { scenes } = await generateGradeLevelStory({
        storyId: story?.id ?? null,
        transcript,
        narratorName: userName,
        sceneCount: 4,
      });
      if (!cancelled) setDraft({ transcript, scenes });
    })();
    return () => {
      cancelled = true;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const isReady = Boolean(draft);
  const isEditingScenes = scenesBeforeEdit !== null;
  const isEditingTranscript = transcriptEdit !== null;
  // While an editor is open, saving is the next step — Approve steps back to secondary.
  const isEditingAnything = isEditingScenes || isEditingTranscript;
  const emptyTranscriptError = `${userName}'s words can't be empty. Type them back in, or press Cancel.`;

  const say = (message, isError = false) => {
    setError(isError ? message : '');
    setNotice(isError ? '' : message);
  };

  const persist = async (next, message) => {
    setDraft(next);
    say(message);
    await onSaveDraft?.(next);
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
    setTranscriptEdit(null);
    await persist({ ...draft, transcript }, 'Transcript saved.');
  };

  /* ── Story editing (both languages) ─────────────────── */
  const startSceneEdit = () => {
    say('');
    setScenesBeforeEdit(draft.scenes);
  };

  const cancelSceneEdit = () => {
    setDraft((prev) => ({ ...prev, scenes: scenesBeforeEdit }));
    setScenesBeforeEdit(null);
    say('');
  };

  const handleChangeScene = (sceneId, field, text) => {
    setError('');
    setDraft((prev) => ({
      ...prev,
      scenes: prev.scenes.map((scene) => (scene.id === sceneId ? { ...scene, [field]: text } : scene)),
    }));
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
    if (!scenes) return;
    setScenesBeforeEdit(null);
    await persist({ ...draft, scenes }, 'Story changes saved.');
  };

  /* ── Approve ────────────────────────────────────────── */
  const handleApprove = async () => {
    // Anything still open in an editor counts as saved.
    const transcript = isEditingTranscript ? textToTranscript(transcriptEdit) : draft.transcript;
    if (isEditingTranscript && !transcript.length) {
      say(emptyTranscriptError, true);
      return;
    }
    const scenes = checkScenes();
    if (!scenes) return;
    setTranscriptEdit(null);
    setScenesBeforeEdit(null);
    say('');
    setIsSaving(true);
    try {
      await onApprove({ transcript, scenes });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Step 2 · Review &amp; Generate</Eyebrow>
          <h1 className="mt-3 text-3xl font-bold leading-snug sm:text-4xl">Here&apos;s your story draft</h1>
        </div>
        <DraftStatusPill isReady={isReady} />
      </div>

      {/* ── Transcript → Draft ─────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-5">
        <TranscriptCard
          userName={userName}
          paragraphs={draft?.transcript}
          editText={transcriptEdit}
          onEdit={startTranscriptEdit}
          onChangeEdit={setTranscriptEdit}
          onSave={saveTranscript}
          onCancel={cancelTranscriptEdit}
          disabled={isSaving}
        />
        <span
          aria-hidden="true"
          className="flex h-14 w-14 items-center justify-center self-center justify-self-center rounded-full border-2 border-litale-forest bg-litale-butter text-litale-forest"
        >
          <ArrowRight className="h-7 w-7 rotate-90 lg:rotate-0" strokeWidth={2.5} />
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
          disabled={isSaving}
        />
      </div>

      <Storyboard scenes={draft?.scenes} />

      {/* ── Actions ────────────────────────────────────────── */}
      <div className="flex flex-col items-stretch gap-4 sm:flex-row sm:items-center sm:justify-end">
        <div className="sm:mr-auto">
          <p role="alert" className="flex items-center gap-2 text-lg font-semibold text-litale-ink empty:hidden">
            {error && <CircleAlert aria-hidden="true" className="h-6 w-6 shrink-0 text-litale-stop" strokeWidth={2.5} />}
            {error}
          </p>
          <p role="status" className="flex items-center gap-2 text-lg font-medium text-litale-forest empty:hidden">
            {notice && <Check aria-hidden="true" className="h-5 w-5 shrink-0" strokeWidth={3} />}
            {notice}
          </p>
        </div>
        <PillButton
          variant={isEditingAnything ? 'secondary' : 'primary'}
          icon={WandSparkles}
          onClick={handleApprove}
          disabled={!isReady}
          busy={isSaving}
          className="sm:min-w-[260px]"
        >
          {isSaving ? 'Saving…' : 'Approve & Generate'}
        </PillButton>
      </div>
    </div>
  );
}
