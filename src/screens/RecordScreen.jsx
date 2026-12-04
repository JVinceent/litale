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
  const [confirmingRestart, setConfirmingRestart] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  // A tale is under way (recording, or paused with something captured).
  const isActive = recorder.isRecording || recorder.hasRecording;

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
    setConfirmingRestart(false);
    const wasRecording = recorder.isRecording;
    const result = await recorder.toggle();
    if (!wasRecording && result?.fallbackReason === 'permission-denied') {
      popup.notifyWarning('Microphone access is blocked. Allow microphone access in your browser, or upload an audio file.');
    } else if (!wasRecording && result?.fallbackReason) {
      popup.notifyWarning('No microphone detected — recording in demo mode, or upload an audio file instead.');
    }
    setMascotMessage(wasRecording ? MASCOT_MESSAGES.paused(userName) : startedMessage(result));
  };

  // Starting over throws away the current recording, so ask once — gently,
  // through Pagong rather than a pop-up — before discarding anything.
  const handleStartNewTale = async () => {
    if (recorder.hasRecording && !confirmingRestart) {
      setConfirmingRestart(true);
      setMascotMessage(MASCOT_MESSAGES.confirmRestart(userName));
      return;
    }
    setConfirmingRestart(false);
    setMascotMessage(startedMessage(await recorder.start()));
  };

  const handleSelectPrompt = (promptId) => {
    setSelectedPromptId(promptId);
    setMascotMessage(getPrompt(promptId)?.message ?? MASCOT_MESSAGES.idle(userName));
  };

  const handleStopAndSave = async () => {
    setConfirmingRestart(false);
    if (!recorder.hasRecording) {
      setMascotMessage(MASCOT_MESSAGES.nothingToSave(userName));
      return;
    }
    setIsSaving(true);
    setMascotMessage(MASCOT_MESSAGES.saving(userName));
    try {
      const { durationSeconds, audioBlob } = await recorder.finish();
      await onSaveRecording({ durationSeconds, audioBlob, promptId: selectedPromptId });
    } catch (err) {
      const msg = err?.message || `Couldn't save that recording right now, ${userName}. Please try again.`;
      setMascotMessage(`Hmm, I couldn't save that right now, ${userName}. Please try again.`);
      popup.notifyError(msg, 'Save failed');
    } finally {
      setIsSaving(false);
    }
  };

  // An uploaded audio file takes the place of a microphone recording.
  const handleUseUpload = async ({ file, durationSeconds }) => {
    setConfirmingRestart(false);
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
            disabled={isSaving}
          />
          <div className="flex w-full flex-col items-center gap-4">
            <Waveform active={recorder.isRecording} getLevel={recorder.getLevel} />
            <RecordingStatus status={recorder.status} elapsedSeconds={recorder.elapsedSeconds} />
          </div>
        </div>

        {/* Progressive disclosure: before recording there is ONE action (start).
            Once a tale is going, "Stop & Save" appears as the primary action and
            starting over steps back to a secondary "Restart". */}
        {isActive ? (
          <div className="grid animate-fade-in gap-4 sm:grid-cols-2">
            <PillButton
              variant="secondary"
              icon={RestartIcon}
              onClick={handleStartNewTale}
              disabled={isSaving}
            >
              {confirmingRestart ? 'Yes, start over' : 'Restart'}
            </PillButton>
            <PillButton
              variant={recorder.isRecording ? 'stop' : 'primary'}
              icon={recorder.isRecording ? Square : SaveIcon}
              id="stop-save"
              onClick={handleStopAndSave}
              busy={isSaving}
            >
              {isSaving ? 'Saving…' : 'Stop & Save'}
            </PillButton>
          </div>
        ) : (
          <div className="flex justify-center">
            <PillButton variant="primary" icon={SparkleIcon} onClick={handleStartNewTale} className="w-full sm:w-auto sm:min-w-[320px]">
              Start New Tale
            </PillButton>
          </div>
        )}

        <div className="mt-6 border-t border-litale-border pt-6">
          <UploadRecording disabled={recorder.isRecording} isSaving={isSaving} onUse={handleUseUpload} />
        </div>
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
