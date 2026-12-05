import { useEffect, useState } from 'react';
import { Square } from 'lucide-react';
import { RestartIcon, SaveIcon, SparkleIcon } from '../components/icons';
import Card from '../components/ui/Card';
import Eyebrow from '../components/ui/Eyebrow';
import PillButton from '../components/ui/PillButton';
import MicButton from '../components/record/MicButton';
import Waveform from '../components/record/Waveform';
import RecordingStatus from '../components/record/RecordingStatus';
import StoryPromptsCard from '../components/record/StoryPromptsCard';
import UploadRecording from '../components/record/UploadRecording';
import MascotCard from '../components/mascot/MascotCard';
import { useRecorder } from '../hooks/useRecorder';
import { usePopup } from '../adapters/inbound/PopupContext';
import { MASCOT_MESSAGES, allRecordMessages, getPrompt } from '../constants/mascotMessages';
import { restartTale } from '../utils/restartTale';
import { takeToSave } from '../utils/recordingTake';

// "Failed to fetch" means nothing to a parent: say what happened and what to do.
const saveErrorMessage = (err, userName) =>
  /failed to fetch|network/i.test(err?.message ?? '')
    ? "Couldn't reach Litale. Check your internet connection, then tap Try saving again."
    : err?.message || `Couldn't save that recording right now, ${userName}. Please try again.`;

/**
 * STEP 1 · RECORD
 *
 * Props
 *  - userName: storyteller's name shown in greetings ("Lola")
 *  - onSaveRecording({ durationSeconds, audioBlob, promptId }) => Promise
 *      Called by "Stop & Save". The parent persists it and moves to Review.
 */
export default function RecordScreen({ userName, onSaveRecording, onDirtyChange = null }) {
  const recorder = useRecorder();
  const popup = usePopup();
  const [selectedPromptId, setSelectedPromptId] = useState(null);
  const [mascotMessage, setMascotMessage] = useState(MASCOT_MESSAGES.idle(userName));
  const [isSaving, setIsSaving] = useState(false);
  // The audio of a save that failed, kept so it can be sent again: { durationSeconds, audioBlob }.
  const [unsaved, setUnsaved] = useState(null);
  // A tale is under way (recording, paused with something captured, or waiting to be saved again).
  const isActive = recorder.isRecording || recorder.hasRecording || Boolean(unsaved);

  useEffect(() => {
    onDirtyChange?.(isActive && !isSaving);
    return () => onDirtyChange?.(false);
  }, [isActive, isSaving, onDirtyChange]);

  // "Start New Tale" disappears once pressed — hand keyboard focus to the
  // newly revealed "Stop & Save" instead of dropping it on the page.
  useEffect(() => {
    if (isActive && document.activeElement === document.body) document.getElementById('stop-save')?.focus();
  }, [isActive]);

  // Warn before accidentally refreshing or closing the tab with an unsaved recording.
  useEffect(() => {
    if (!isActive || isSaving) return undefined;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isActive, isSaving]);

  // What Pagong says after trying to start: listening, or why the microphone is not.
  const startedMessage = (result) => {
    if (result?.fallbackReason === 'permission-denied') return MASCOT_MESSAGES.micBlocked(userName);
    if (result?.fallbackReason) return MASCOT_MESSAGES.micMissing(userName);
    return MASCOT_MESSAGES.recording(userName);
  };

  const handleMicToggle = async () => {
    const wasRecording = recorder.isRecording;
    const result = await recorder.toggle();
    if (!wasRecording && result?.fallbackReason === 'permission-denied') {
      popup.notifyWarning('Microphone access is blocked. Allow microphone access in your browser, or upload an audio file.');
    } else if (!wasRecording && result?.fallbackReason) {
      popup.notifyWarning('No microphone detected — recording in demo mode, or upload an audio file instead.');
    }
    setMascotMessage(wasRecording ? MASCOT_MESSAGES.paused(userName) : startedMessage(result));
  };

  const handleStartNewTale = async () => {
    setMascotMessage(startedMessage(await recorder.start()));
  };

  // Starting over throws away the current recording, so a popup asks first. Then the screen
  // goes back to "Start New Tale", ready for a fresh start.
  const handleRestart = async () => {
    const restarted = await restartTale({
      elapsedSeconds: recorder.elapsedSeconds,
      confirm: popup.confirm,
      reset: recorder.reset,
    });
    if (!restarted) return;
    setUnsaved(null);
    setMascotMessage(MASCOT_MESSAGES.idle(userName));
    // The Restart link is gone now: put keyboard focus on the button that replaced it.
    requestAnimationFrame(() => document.getElementById('start-new-tale')?.focus());
  };

  const handleSelectPrompt = (promptId) => {
    setSelectedPromptId(promptId);
    setMascotMessage(getPrompt(promptId)?.message ?? MASCOT_MESSAGES.idle(userName));
  };

  const handleStopAndSave = async () => {
    if (!recorder.hasRecording && !unsaved) {
      setMascotMessage(MASCOT_MESSAGES.nothingToSave(userName));
      return;
    }
    setIsSaving(true);
    setMascotMessage(MASCOT_MESSAGES.saving(userName));
    let take = null;
    try {
      take = await takeToSave({ unsaved, finish: recorder.finish });
      await onSaveRecording({ ...take, promptId: selectedPromptId });
      setUnsaved(null);
    } catch (err) {
      // Keep the audio, so "Try saving again" sends the same recording.
      if (take) setUnsaved(take);
      setMascotMessage(MASCOT_MESSAGES.saveFailed(userName));
      popup.notifyError(saveErrorMessage(err, userName), 'Not saved yet');
    } finally {
      setIsSaving(false);
    }
  };

  // An uploaded audio file takes the place of a microphone recording.
  const handleUseUpload = async ({ file, durationSeconds }) => {
    setIsSaving(true);
    setMascotMessage(MASCOT_MESSAGES.saving(userName));
    try {
      await onSaveRecording({ durationSeconds, audioBlob: file, promptId: selectedPromptId });
    } catch (err) {
      const msg = err?.message || `Couldn't save that audio file right now, ${userName}. Please try again.`;
      setMascotMessage(`Hmm, I couldn't save that file right now, ${userName}. Please try again.`);
      popup.notifyError(msg, 'Upload failed');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)] lg:gap-8">
      {/* ── Main recording card ─────────────────────────────── */}
      <Card aria-labelledby="record-heading" className="flex flex-col">
        <Eyebrow>Step 1 · Record</Eyebrow>
        <h1 id="record-heading" className="mt-3 text-3xl font-bold leading-snug sm:text-4xl">
          Hi, {userName}! Ready to tell a tale?
        </h1>

        <div className="flex flex-1 flex-col items-center justify-center gap-8 py-10 sm:py-14">
          <MicButton
            isRecording={recorder.isRecording}
            hasRecording={recorder.hasRecording}
            onToggle={handleMicToggle}
            // A take waiting to be saved again is finished: Restart is the way to record a new one.
            disabled={isSaving || Boolean(unsaved)}
          />
          <div className="flex w-full flex-col items-center gap-4">
            <Waveform active={recorder.isRecording} getLevel={recorder.getLevel} />
            <RecordingStatus
              status={unsaved && !isSaving ? 'unsaved' : recorder.status}
              elapsedSeconds={unsaved?.durationSeconds ?? recorder.elapsedSeconds}
            />
          </div>
        </div>

        {/* One big action at a time: "Start New Tale", then "Stop & Save".
            Restart is a small link under it, so it is hard to tap by accident,
            and it asks before throwing the recording away. */}
        {isActive ? (
          <div className="flex animate-fade-in flex-col items-center gap-2">
            <PillButton
              // After a failed save it stays the red-orange "stop" colour: green would read as done.
              variant={recorder.isRecording || unsaved ? 'stop' : 'primary'}
              icon={recorder.isRecording ? Square : SaveIcon}
              id="stop-save"
              onClick={handleStopAndSave}
              busy={isSaving}
              className="w-full"
            >
              {isSaving ? 'Saving…' : unsaved ? 'Try saving again' : 'Stop & Save'}
            </PillButton>
            <button
              type="button"
              onClick={handleRestart}
              disabled={isSaving}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-base font-semibold text-litale-forest underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RestartIcon aria-hidden="true" className="h-5 w-5" strokeWidth={2.25} />
              Restart
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <PillButton id="start-new-tale" variant="primary" icon={SparkleIcon} onClick={handleStartNewTale} className="w-full">
              Start New Tale
            </PillButton>
            {/* The other way in: quiet, so it never competes with recording. Hidden while a tale is under way. */}
            <UploadRecording disabled={isSaving} isSaving={isSaving} onUse={handleUseUpload} />
          </div>
        )}
      </Card>

      {/* ── Sidebar ─────────────────────────────────────────── */}
      <aside className="flex flex-col gap-6 lg:gap-8" aria-label="Helper">
        <MascotCard
          mood={recorder.isRecording ? 'listening' : isSaving ? 'thinking' : 'welcome'}
          message={mascotMessage}
          possibleMessages={allRecordMessages(userName)}
        />
        <StoryPromptsCard selectedPromptId={selectedPromptId} onSelectPrompt={handleSelectPrompt} />
      </aside>
    </div>
  );
}
