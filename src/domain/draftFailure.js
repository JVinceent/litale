/**
 * What the storyteller is told when a recording cannot be turned into a draft.
 * `suggest` says which way out to offer first: 'record' (the same audio would fail again)
 * or 'retry'.
 */
export function describeDraftFailure(err, name = 'Lola') {
  const code = err?.body?.code;
  const details = err?.body?.details ?? {};
  const failure = (suggest, title, message) => ({ suggest, title, message, transcript: details.transcript ?? [] });

  if (code === 'NO_SPEECH' || (code === 'STORY_TOO_SHORT' && details.sentenceCount === 0)) {
    return failure('record', "I couldn't hear a story", `Check that the microphone is on, ${name}, then record again.`);
  }
  if (code === 'STORY_TOO_SHORT') {
    return failure(
      'record',
      "Let's hear a little more",
      `A story needs at least ${details.minSentences ?? 4} sentences to fill its pictures. Record it again and tell a bit more, ${name}.`,
    );
  }
  if (code === 'RATE_LIMITED') {
    return failure('retry', "Let's take a short break", `${err.body.error} Your recording is saved.`);
  }
  if (err?.status === 404) {
    return failure('record', "I can't find that recording", `Please record the story again, ${name}.`);
  }
  if (err?.name === 'TimeoutError') {
    return failure('retry', 'That took too long', 'Your recording is saved. Please try again.');
  }
  // fetch() rejects with a TypeError when the server cannot be reached.
  if (err?.name === 'TypeError') {
    return failure('retry', "I can't reach Litale", 'Check the connection, then try again.');
  }
  return failure('retry', "I couldn't shape the story", 'Something went wrong on our side. Please try again.');
}
