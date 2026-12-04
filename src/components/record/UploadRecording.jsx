import { useEffect, useRef, useState } from 'react';
import { FileAudio, Upload } from 'lucide-react';
import { CloseIcon } from '../icons';
import PillButton from '../ui/PillButton';
import { AUDIO_UPLOAD_EXTENSIONS, checkAudioUpload } from '../../domain/story';
import { formatTime } from '../../utils/formatTime';

const ACCEPT = ['audio/*', ...AUDIO_UPLOAD_EXTENSIONS.map((ext) => `.${ext}`)].join(',');

const formatSize = (bytes) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

/**
 * "Have a recording already? Upload an audio file": a quiet row under Start New Tale. Drop an
 * audio file on it or tap to choose one, listen to it, then use it instead of the microphone.
 *
 * Props
 *  - disabled: true while saving
 *  - isSaving: true while the chosen file is being saved
 *  - onUse({ file, durationSeconds }) => Promise
 */
export default function UploadRecording({ disabled, isSaving, onUse }) {
  const inputRef = useRef(null);
  const [chosen, setChosen] = useState(null); // { file, url, durationSeconds }
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  // Free the preview URL when another file is chosen or the screen closes.
  const previewUrl = chosen?.url;
  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);

  const choose = (file) => {
    setIsDragging(false);
    const check = checkAudioUpload(file);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setError('');
    // Send it with the corrected type, so the backend stores it as the right kind of audio.
    const typed = file.type === check.type ? file : new File([file], file.name, { type: check.type });
    const url = URL.createObjectURL(typed);
    setChosen({ file: typed, url, durationSeconds: 0 });

    // The length is only for display and the story record; 0 is fine if it cannot be read.
    const probe = new Audio();
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      const seconds = Number.isFinite(probe.duration) ? Math.round(probe.duration) : 0;
      setChosen((prev) => (prev?.url === url ? { ...prev, durationSeconds: seconds } : prev));
    };
    probe.src = url;
  };

  const clear = () => {
    setChosen(null);
    setError('');
    if (inputRef.current) inputRef.current.value = '';
  };

  if (chosen) {
    return (
      <div className="flex flex-col gap-4 rounded-2xl border-2 border-litale-forest bg-litale-wash p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <FileAudio aria-hidden="true" className="h-8 w-8 shrink-0 text-litale-forest" strokeWidth={2} />
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold">{chosen.file.name}</p>
              <p className="text-base text-litale-forest-muted">
                {formatSize(chosen.file.size)}
                {chosen.durationSeconds > 0 && ` · ${formatTime(chosen.durationSeconds)}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={clear}
            disabled={isSaving}
            aria-label="Remove this file"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-litale-forest text-litale-forest hover:bg-litale-mint disabled:opacity-60"
          >
            <CloseIcon aria-hidden="true" className="h-5 w-5" strokeWidth={2.5} />
          </button>
        </div>
        <audio controls src={chosen.url} aria-label={`Listen to ${chosen.file.name}`} className="w-full" />
        <PillButton
          icon={Upload}
          onClick={() => onUse({ file: chosen.file, durationSeconds: chosen.durationSeconds })}
          disabled={disabled}
          busy={isSaving}
        >
          {isSaving ? 'Saving…' : 'Use this recording'}
        </PillButton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor="upload-recording"
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          if (!disabled) choose(e.dataTransfer.files?.[0]);
        }}
        className={`flex min-h-[56px] cursor-pointer items-center justify-center gap-3 rounded-2xl border border-dashed px-4 py-3 text-center transition-colors duration-200 ${
          isDragging ? 'border-litale-forest bg-litale-mint' : 'border-litale-sage hover:bg-litale-wash'
        } ${disabled ? 'pointer-events-none opacity-60' : ''}`}
      >
        <Upload aria-hidden="true" className="h-5 w-5 shrink-0 text-litale-forest" strokeWidth={2.25} />
        <span className="flex flex-col">
          <span className="text-base">
            Have a recording already?{' '}
            <span className="font-semibold text-litale-forest underline underline-offset-4">Upload an audio file</span>
          </span>
          <span className="text-sm text-litale-forest-muted">MP3, M4A, WAV, OGG, WEBM or FLAC · up to 25 MB</span>
        </span>
      </label>
      <input
        ref={inputRef}
        id="upload-recording"
        type="file"
        accept={ACCEPT}
        disabled={disabled}
        onChange={(e) => choose(e.target.files?.[0])}
        className="sr-only"
      />
      <p role="alert" className="text-center text-base font-medium empty:hidden">
        {error}
      </p>
    </div>
  );
}
