import { PauseIcon, PlayIcon, RestartIcon } from '../icons';
import PillButton from '../ui/PillButton';
import PagongMascot from '../mascot/PagongMascot';

/** Read-aloud button, narrator label, and a calm progress bar with Pagong at the end. */
export default function AudioControlBar({ isPlaying, isFinished, progress, narratorName, languageLabel, onToggle }) {
  const percent = Math.round(progress * 100);
  const icon = isPlaying ? PauseIcon : isFinished ? RestartIcon : PlayIcon;
  const inLanguage = languageLabel ? ` (${languageLabel})` : '';
  const label = isPlaying ? 'Pause' : isFinished ? 'Read again' : 'Read aloud';

  return (
    <section
      aria-label="Read aloud"
      className="flex flex-col gap-5 rounded-3xl border border-b-4 border-litale-card-line bg-litale-card p-5 sm:flex-row sm:items-center sm:gap-8 sm:p-6"
    >
      <PillButton variant="primary" icon={icon} onClick={onToggle} aria-pressed={isPlaying} className="sm:min-w-[220px]">
        {label}
      </PillButton>

      <div className="flex min-w-0 flex-1 items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold text-litale-ink" aria-live="polite">
            {isPlaying
              ? `Reading in ${narratorName}'s voice${inLanguage}`
              : isFinished
                ? languageLabel === 'Tagalog'
                  ? 'Wakas! (The end!)'
                  : 'The end!'
                : `Ready to read in ${narratorName}'s voice${inLanguage}`}
          </p>
          <div
            role="progressbar"
            aria-label="Story progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="mt-3 h-4 w-full overflow-hidden rounded-full bg-litale-mint"
          >
            <div
              className="h-full rounded-full bg-litale-forest transition-[width] duration-300 ease-out"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
        <PagongMascot mood="reading" isPlaying={isPlaying} size="xs" />
      </div>
    </section>
  );
}
