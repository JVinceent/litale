import test from 'node:test';
import assert from 'node:assert/strict';
import { levelFromSamples } from '../src/domain/audioLevel.js';
import { createMediaRecorderAdapter } from '../src/adapters/outbound/browser/mediaRecorderAdapter.js';

/** A sine wave of the given peak amplitude (1 = the loudest a microphone sample can be). */
const tone = (amplitude) => Float32Array.from({ length: 1024 }, (_, i) => amplitude * Math.sin(i / 5));

test('silence and quiet room noise leave the indicator flat', () => {
  assert.equal(levelFromSamples(new Float32Array(1024)), 0);
  assert.equal(levelFromSamples(tone(0.003)), 0);
  assert.equal(levelFromSamples(new Float32Array(0)), 0);
});

test('speech moves it, louder moves it more, and it never goes past 1', () => {
  const soft = levelFromSamples(tone(0.03));
  const normal = levelFromSamples(tone(0.1));
  assert.ok(soft > 0.1, `soft ${soft}`);
  assert.ok(normal > soft, `normal ${normal}`);
  assert.equal(levelFromSamples(tone(1)), 1);
});

/** Stand-ins for the browser's microphone, recorder and audio analysis. */
function fakeBrowser(t, { amplitude }) {
  const closed = [];
  class Recorder {
    state = 'inactive';
    start() { this.state = 'recording'; }
    pause() { this.state = 'paused'; }
    resume() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; this.onstop?.(); }
  }
  class Context {
    createAnalyser() {
      return { fftSize: 2048, getFloatTimeDomainData: (out) => out.set(tone(amplitude).subarray(0, out.length)) };
    }
    createMediaStreamSource() { return { connect() {} }; }
    async resume() {}
    async close() { closed.push(true); }
  }
  const originals = ['navigator', 'MediaRecorder', 'AudioContext'].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  const define = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  define('navigator', { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [] }) } });
  define('MediaRecorder', Recorder);
  define('AudioContext', Context);
  t.after(() => originals.forEach(([name, descriptor]) => {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }));
  return { closed };
}

test('recorder: the level follows the microphone only while recording', async (t) => {
  const { closed } = fakeBrowser(t, { amplitude: 0.1 });
  const recorder = createMediaRecorderAdapter({ mode: 'auto' });
  assert.equal(recorder.getLevel(), 0);

  await recorder.start();
  assert.ok(recorder.getLevel() > 0.3);
  recorder.pause();
  assert.equal(recorder.getLevel(), 0);
  recorder.resume();
  assert.ok(recorder.getLevel() > 0.3);

  await recorder.stop();
  assert.equal(recorder.getLevel(), 0);
  assert.equal(closed.length, 1);
});

test('recorder: mock mode stays flat', async () => {
  const recorder = createMediaRecorderAdapter({ mode: 'mock' });
  await recorder.start();
  assert.equal(recorder.getLevel(), 0);
});
