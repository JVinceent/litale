import { CircleAlert } from 'lucide-react';
import { MicIcon, RestartIcon } from '../icons';
import Card from '../ui/Card';
import Eyebrow from '../ui/Eyebrow';
import PillButton from '../ui/PillButton';

/**
 * Shown instead of the draft when the recording could not be turned into a story: what
 * happened, what was heard, and two ways out. The suggested one is the primary button.
 *
 * `failure` comes from describeDraftFailure().
 */
export default function DraftFailed({ failure, onRecordAgain, onRetry }) {
  const recordFirst = failure.suggest === 'record';
  const record = (
    <PillButton key="record" variant={recordFirst ? 'primary' : 'secondary'} icon={MicIcon} onClick={onRecordAgain}>
      Record again
    </PillButton>
  );
  const retry = (
    <PillButton key="retry" variant={recordFirst ? 'secondary' : 'primary'} icon={RestartIcon} onClick={onRetry}>
      Try again
    </PillButton>
  );

  return (
    <Card aria-labelledby="draft-failed-heading" className="flex animate-fade-in flex-col gap-6">
      <div role="alert" className="flex items-start gap-4">
        <CircleAlert aria-hidden="true" className="h-8 w-8 shrink-0 text-litale-stop" strokeWidth={2.5} />
        <div>
          <h2 id="draft-failed-heading" className="text-2xl font-bold leading-snug">
            {failure.title}
          </h2>
          <p className="mt-2 text-lg leading-relaxed">{failure.message}</p>
        </div>
      </div>

      {failure.transcript.length > 0 && (
        <div className="rounded-2xl border border-litale-card-line bg-litale-wash p-5">
          <Eyebrow>What Pagong heard</Eyebrow>
          <div lang="fil" className="mt-3 flex flex-col gap-3 text-lg leading-relaxed text-litale-ink/85">
            {failure.transcript.map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:justify-end">
        {recordFirst ? [retry, record] : [record, retry]}
      </div>
    </Card>
  );
}
