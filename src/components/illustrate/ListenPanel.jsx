import { useEffect, useRef, useState } from 'react';
import { Square } from 'lucide-react';
import { PlayIcon } from '../icons';
import PagongMascot from '../mascot/PagongMascot';
import PillButton from '../ui/PillButton';
import { useAppServices } from '../../adapters/inbound/AppServicesContext';

const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

/**
 * Calm "listen" card: plays cloned narration via StoryAiPort when available,
 * falling back to browser speechSynthesis.
 */
export default function ListenPanel({ storyId = null, sceneId = null, voiceId = null, sceneNumber, text }) {
  const { storyUseCases } = useAppServices();
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef(null);
  const runRef = useRef(0);

  const stopAudio = () => {
    runRef.current += 1;
    if (canSpeak) window.speechSynthesis.cancel();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
  };

  // Stop talking when the child leaves this scene or mode.
  useEffect(() => stopAudio, []);

  const toggle = async () => {
    if (isPlaying) {
      stopAudio();
      setIsPlaying(false);
      return;
    }

    stopAudio();
    const run = runRef.current;
    setIsPlaying(true);

    try {
      const narration = await storyUseCases.narrateScene({ storyId, sceneId, text, voiceId });
      if (run !== runRef.current) return;

      if (narration?.audioUrl) {
        const audio = new Audio(narration.audioUrl);
        audioRef.current = audio;
        audio.onended = () => run === runRef.current && setIsPlaying(false);
        audio.onerror = () => run === runRef.current && setIsPlaying(false);
        await audio.play();
        return;
      }
    } catch {
      if (run !== runRef.current) return;
    }

    if (!canSpeak) {
      setIsPlaying(false);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.85;
    utterance.pitch = 1.05;
    utterance.onend = () => run === runRef.current && setIsPlaying(false);
    utterance.onerror = () => run === runRef.current && setIsPlaying(false);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 bg-litale-wash px-6 py-8 text-center">
      <PagongMascot mood="reading" isPlaying={isPlaying} size="sm" className="w-auto" />
      <p className="max-w-lg text-2xl font-semibold leading-relaxed text-litale-ink sm:text-3xl">{text}</p>
      <PillButton
        variant="primary"
        icon={isPlaying ? Square : PlayIcon}
        onClick={toggle}
        aria-pressed={isPlaying}
        className="min-w-[260px]"
      >
        {isPlaying ? 'Stop listening' : `Listen to Scene ${sceneNumber}`}
      </PillButton>
    </div>
  );
}
