import { useEffect, useState } from 'react';
import { RotateCw } from 'lucide-react';
import thinkingStill from '../../assets/mascot/turle-thinking.png';
import { sessionWaitStage } from '../../domain/sessionWait';

/**
 * Shown while the app checks the session. Toto, a looping loading bar, and words that change
 * as the wait grows (see sessionWaitStage), so a sleeping server never looks like a frozen app.
 *
 * Props:
 *  - onRetry: called by "Try again" (shown after a minute)
 */
export default function SessionLoading({ onRetry }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => setElapsed(Date.now() - started), 1000);
    return () => clearInterval(timer);
  }, []);

  const { title, message, showRetry } = sessionWaitStage(elapsed);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-12 text-center animate-fade-in">
      <img src={thinkingStill} alt="" aria-hidden="true" className="h-36 w-36 object-contain" />

      <div role="status" aria-live="polite" className="mt-4">
        <p className="text-xl font-semibold text-litale-ink">{title}</p>
        {message && <p className="mt-2 text-base text-litale-ink/75">{message}</p>}
      </div>

      {/* Looping bar: we can't know how long the server takes, so it shows activity, not a percentage. */}
      <div aria-hidden="true" className="mt-6 h-2 w-64 max-w-full overflow-hidden rounded-full bg-litale-card-line">
        <div className="h-full w-1/3 rounded-full bg-litale-forest motion-safe:animate-loading-slide motion-reduce:w-full motion-reduce:opacity-60" />
      </div>

      {showRetry && onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 inline-flex h-11 items-center gap-2 rounded-full border-[1.5px] border-litale-forest bg-litale-card px-5 text-base font-semibold text-litale-forest transition-colors duration-200 hover:bg-litale-mint"
        >
          <RotateCw aria-hidden="true" className="h-5 w-5" strokeWidth={2.25} />
          Try again
        </button>
      )}
    </div>
  );
}
