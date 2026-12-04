// How loud the microphone is, for the recording indicator. Tune these two if a noisy room
// moves the bars (raise the floor) or soft voices barely do (lower the ceiling).
const FLOOR_DB = -50; // at or below this is silence: the indicator stays flat
const CEILING_DB = -15; // at or above this is full height

/** 0 (silent) to 1 (loud) for one slice of audio samples, each between -1 and 1. */
export function levelFromSamples(samples) {
  if (!samples?.length) return 0;
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  const decibels = 20 * Math.log10(Math.sqrt(sum / samples.length));
  if (decibels <= FLOOR_DB) return 0;
  return Math.min(1, (decibels - FLOOR_DB) / (CEILING_DB - FLOOR_DB));
}
