import { MicIcon } from '../icons';

/**
 * The big yellow microphone — an alternative way to start (and pause/resume) recording.
 * While recording it shows a calm static mint halo (no pulsing).
 */
export default function MicButton({ isRecording, hasRecording, onToggle, disabled }) {
  const label = isRecording
    ? 'Pause recording'
    : hasRecording
      ? 'Continue recording'
      : 'Start recording';

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={isRecording}
      aria-label={label}
      className={`flex h-40 w-40 items-center justify-center rounded-full border-2 border-litale-forest bg-litale-butter shadow-sm transition-colors duration-200 hover:bg-litale-butter-hover disabled:cursor-not-allowed disabled:opacity-60 sm:h-48 sm:w-48 ${
        isRecording ? 'ring-[14px] ring-litale-mint' : ''
      }`}
    >
      <MicIcon aria-hidden="true" className="h-20 w-20 text-litale-forest" strokeWidth={2.25} />
    </button>
  );
}
