import { BookOpen, Mic } from 'lucide-react';
import curiousStill from '../../assets/mascot/turle-curious.png';

const COPY = {
  record: { title: 'No story yet', message: 'Tell one first!', action: 'Record a story', Icon: Mic },
  review: {
    title: 'Check your story first',
    message: 'Review makes the scenes, then you can color them.',
    action: 'Go to Review',
    Icon: BookOpen,
  },
};

/**
 * Review or Illustrate with nothing to show yet.
 *
 * Props: reason ('record' | 'review', see missingStory), onRecord, onReview
 */
export default function NoStoryYet({ reason, onRecord, onReview }) {
  const { title, message, action, Icon } = COPY[reason] ?? COPY.record;
  return (
    <div className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-litale-card-line bg-litale-card px-6 py-10 text-center shadow-sm">
      <img src={curiousStill} alt="" aria-hidden="true" className="h-36 w-36 object-contain" />
      <h1 className="mt-4 text-2xl font-bold text-litale-ink">{title}</h1>
      <p className="mt-2 text-lg text-litale-ink/75">{message}</p>
      <button
        type="button"
        onClick={reason === 'review' ? onReview : onRecord}
        className="mt-6 inline-flex h-12 items-center gap-2 rounded-full border-[1.5px] border-litale-forest bg-litale-card px-6 text-lg font-semibold text-litale-forest transition-colors duration-200 hover:bg-litale-mint"
      >
        <Icon aria-hidden="true" className="h-5 w-5" strokeWidth={2.25} />
        {action}
      </button>
    </div>
  );
}
