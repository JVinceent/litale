/**
 * Whether a step has what it needs, so no screen ever fills in with a made-up story.
 *
 *   missingStory({ step, story }) -> null | 'record' | 'review'   (where to send them first)
 */
export function missingStory({ step, story } = {}) {
  if (step !== 'review' && step !== 'illustrate') return null;
  if (!story) return 'record';
  // A just recorded story has no scenes yet: Review makes them, Illustrate needs them.
  if (step === 'illustrate' && !story.scenes?.length) return 'review';
  return null;
}
