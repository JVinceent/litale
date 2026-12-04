import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppServices } from '../adapters/inbound/AppServicesContext';

/**
 * Recording hook backed by AudioRecorderPort (real MediaRecorder with mock fallback).
 *
 * status: 'idle' | 'recording' | 'paused'
 */
export function useRecorder() {
  const { createRecorder } = useAppServices();
  const [status, setStatus] = useState('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [recorderMode, setRecorderMode] = useState(null);
  const [fallbackReason, setFallbackReason] = useState(null);

  const statusRef = useRef('idle');
  const elapsedRef = useRef(0);
  const adapterRef = useRef(null);
  const intervalRef = useRef(null);

  const getAdapter = useCallback(() => {
    if (!adapterRef.current) adapterRef.current = createRecorder();
    return adapterRef.current;
  }, [createRecorder]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    elapsedRef.current = elapsedSeconds;
  }, [elapsedSeconds]);

  // Release mic stream if screen unmounts mid-recording.
  useEffect(() => () => adapterRef.current?.reset(), []);

  // Tick once per second while recording.
  useEffect(() => {
    if (status !== 'recording') return undefined;
    intervalRef.current = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(intervalRef.current);
  }, [status]);

  /**
   * Begin a brand-new recording, discarding any previous one. When the microphone cannot be
   * used (`fallbackReason`), nothing would be captured, so the recorder stays idle.
   */
  const start = useCallback(async () => {
    setElapsedSeconds(0);
    const adapter = getAdapter();
    const result = await adapter.start();
    setRecorderMode(result.mode);
    setFallbackReason(result.fallbackReason ?? null);
    if (result.fallbackReason) {
      adapter.reset();
      setStatus('idle');
    } else {
      setStatus('recording');
    }
    return result;
  }, [getAdapter]);

  /** Microphone loudness right now, 0 to 1. Read it from an animation loop, not during render. */
  const getLevel = useCallback(() => adapterRef.current?.getLevel() ?? 0, []);

  const pause = useCallback(() => {
    adapterRef.current?.pause();
    setStatus('paused');
  }, []);

  const resume = useCallback(() => {
    adapterRef.current?.resume();
    setStatus('recording');
  }, []);

  /** Mic button behaviour: idle → start; recording → pause; paused → resume */
  const toggle = useCallback(async () => {
    if (statusRef.current === 'idle') return start();
    if (statusRef.current === 'recording') {
      pause();
    } else {
      resume();
    }
    return undefined;
  }, [start, pause, resume]);

  /**
   * Stop recording and resolve captured audio.
   * Returns Promise<{ durationSeconds, audioBlob }>.
   */
  const finish = useCallback(async () => {
    const durationSeconds = elapsedRef.current;
    setStatus('idle');
    const audioBlob = adapterRef.current ? await adapterRef.current.stop() : null;
    return { durationSeconds, audioBlob };
  }, []);

  const reset = useCallback(() => {
    adapterRef.current?.reset();
    setStatus('idle');
    setElapsedSeconds(0);
    setRecorderMode(null);
    setFallbackReason(null);
  }, []);

  return {
    status,
    recorderMode,
    fallbackReason,
    isRecording: status === 'recording',
    hasRecording: elapsedSeconds > 0,
    elapsedSeconds,
    start,
    pause,
    resume,
    toggle,
    finish,
    reset,
    getLevel,
  };
}
