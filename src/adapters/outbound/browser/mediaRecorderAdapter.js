import { createAudioLevelMeter } from './audioLevelMeter.js';

const PREFERRED_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
];

function pickMimeType() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  return PREFERRED_MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
}

function supportsRealMic() {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

/**
 * Browser AudioRecorderPort adapter.
 * Uses real MediaRecorder when mode !== 'mock' and mic is available;
 * gracefully falls back to mock mode if unsupported or permission is denied.
 *
 * @param {{ mode?: 'auto'|'mic'|'mock' }} [options]
 * @returns {import('../../../domain/ports').AudioRecorderPort}
 */
export function createMediaRecorderAdapter({ mode = 'auto' } = {}) {
  let mediaRecorder = null;
  let stream = null;
  let meter = null;
  let chunks = [];
  let activeMode = 'mock';

  const cleanup = () => {
    meter?.close();
    meter = null;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      stream = null;
    }
    mediaRecorder = null;
    chunks = [];
  };

  return {
    async start() {
      cleanup();

      if (mode === 'mock') {
        activeMode = 'mock';
        return { mode: 'mock' };
      }

      if (!supportsRealMic()) {
        activeMode = 'mock';
        return { mode: 'mock', fallbackReason: 'unsupported' };
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mimeType = pickMimeType();
        mediaRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
        chunks = [];
        mediaRecorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) chunks.push(event.data);
        };
        mediaRecorder.start(250);
        meter = createAudioLevelMeter(stream);
        activeMode = 'mic';
        return { mode: 'mic' };
      } catch (err) {
        cleanup();
        activeMode = 'mock';
        const reason = err?.name === 'NotAllowedError' ? 'permission-denied' : 'mic-unavailable';
        return { mode: 'mock', fallbackReason: reason };
      }
    },

    /** How loud the microphone is right now, 0 to 1; 0 unless a real recording is running. */
    getLevel() {
      if (activeMode !== 'mic' || mediaRecorder?.state !== 'recording') return 0;
      return meter?.read() ?? 0;
    },

    pause() {
      if (activeMode === 'mic' && mediaRecorder?.state === 'recording') {
        mediaRecorder.pause();
      }
    },

    resume() {
      if (activeMode === 'mic' && mediaRecorder?.state === 'paused') {
        mediaRecorder.resume();
      }
    },

    async stop() {
      if (activeMode !== 'mic' || !mediaRecorder || mediaRecorder.state === 'inactive') {
        cleanup();
        return null;
      }

      const recorder = mediaRecorder;
      const mimeType = recorder.mimeType || 'audio/webm';

      const blob = await new Promise((resolve) => {
        recorder.onstop = () => {
          resolve(chunks.length ? new Blob(chunks, { type: mimeType }) : null);
        };
        recorder.onerror = () => resolve(null);
        recorder.stop();
      });

      cleanup();
      return blob;
    },

    reset() {
      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        try {
          mediaRecorder.onstop = null;
          mediaRecorder.stop();
        } catch {
          // Ignore state errors on reset.
        }
      }
      cleanup();
      activeMode = 'mock';
    },
  };
}
