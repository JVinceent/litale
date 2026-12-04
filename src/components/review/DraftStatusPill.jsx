import { CircleAlert, LoaderCircle } from 'lucide-react';
import { CheckIcon } from '../icons';

const LABELS = {
  working: 'AI is shaping the story...',
  ready: 'Story draft ready!',
  failed: 'Story draft not ready',
};

/** Butter-yellow badge telling the storyteller how the AI draft is doing: working, ready or failed. */
export default function DraftStatusPill({ status }) {
  return (
    <p
      role="status"
      className="inline-flex min-h-[48px] items-center gap-2 rounded-full border-2 border-litale-forest bg-litale-butter px-5 text-lg font-semibold text-litale-ink"
    >
      {status === 'ready' ? (
        <CheckIcon aria-hidden="true" className="h-5 w-5 shrink-0 text-litale-forest" strokeWidth={3} />
      ) : status === 'failed' ? (
        <CircleAlert aria-hidden="true" className="h-5 w-5 shrink-0 text-litale-stop" strokeWidth={2.5} />
      ) : (
        <LoaderCircle
          aria-hidden="true"
          className="h-5 w-5 shrink-0 animate-[spin_2s_linear_infinite] text-litale-forest"
          strokeWidth={2.5}
        />
      )}
      <span key={status} className="animate-fade-in">
        {LABELS[status]}
      </span>
    </p>
  );
}
