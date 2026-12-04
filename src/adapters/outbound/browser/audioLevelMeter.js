import { levelFromSamples } from '../../../domain/audioLevel.js';

/**
 * Listens to a microphone stream with the Web Audio API. Returns { read(), close() }, or
 * null where audio analysis is not available; recording works without it.
 */
export function createAudioLevelMeter(stream) {
  const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Context) return null;
  try {
    const context = new Context();
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(analyser);
    // A context can start suspended, for example after the permission prompt.
    context.resume().catch(() => {});
    const samples = new Float32Array(analyser.fftSize);
    return {
      read() {
        analyser.getFloatTimeDomainData(samples);
        return levelFromSamples(samples);
      },
      close() {
        context.close().catch(() => {});
      },
    };
  } catch {
    return null;
  }
}
