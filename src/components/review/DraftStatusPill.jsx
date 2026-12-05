import { CircleAlert, LoaderCircle } from 'lucide-react';

const LABELS = {
  working: 'AI is shaping the story...',
  failed: 'Story draft not ready',
};

/** Butter-yellow badge telling the storyteller how the AI draft is doing. Hidden once the draft is ready: the draft itself says so. */
export default function DraftStatusPill({ status }) {
  if (status === 'ready') return null;
  return (
    <p
      role="status"
      className="inline-flex min-h-[48px] items-center gap-2 rounded-full border-2 border-litale-forest bg-litale-butter px-5 text-lg font-semibold text-litale-ink"
    >
      {status === 'failed' ? (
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
