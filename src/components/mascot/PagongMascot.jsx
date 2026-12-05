import { useEffect, useRef, useState } from 'react';
import SpeechBubble from './SpeechBubble';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import happyStill from '../../assets/mascot/turle-happy.png';
import curiousStill from '../../assets/mascot/turle-curious.png';
import thinkingStill from '../../assets/mascot/turle-thinking.png';

/**
 * What each screen asks Pagong to do, mapped onto the 3D rig in ./turle
 * (moods: happy, curious, amazed, sad, confident, thinking, frustrated, tired).
 *   - `turle`: the rig's mood
 *   - `listening`: the rig's listening layer (attentive head motion and a soft halo)
 *   - `still`: the pre-rendered frame shown while loading, with reduced motion or without WebGL
 */
export const PAGONG_MOODS = {
  welcome: { turle: 'happy', still: happyStill, title: 'Toto smiling hello' },
  listening: { turle: 'curious', listening: true, still: curiousStill, title: 'Toto listening', glow: true },
  thinking: { turle: 'thinking', still: thinkingStill, title: 'Toto thinking' },
  reading: { turle: 'happy', still: happyStill, title: 'Toto reading along' },
  // Review: Toto has questions about the pictures.
  asking: { turle: 'curious', still: curiousStill, title: 'Toto has a question' },
  // Review: the questions were skipped. There is no sad still yet, so the curious one holds the space.
  sad: { turle: 'sad', still: curiousStill, title: 'Toto looking a little sad' },
};

const SIZES = {
  xs: { aura: 'h-14 w-14', art: 'h-14 w-14' },
  fab: { aura: 'h-20 w-20', art: 'h-16 w-16' },
  sm: { aura: 'h-28 w-28', art: 'h-24 w-24' },
  md: { aura: 'h-44 w-44 sm:h-48 sm:w-48', art: 'h-36 w-36 sm:h-40 sm:w-40' },
  lg: { aura: 'h-56 w-56', art: 'h-48 w-48' },
};

/**
 * The animated 3D turtle in a fixed-size box. The Three.js code is loaded only
 * when a mascot is on screen, and the still frame holds the space until it is
 * ready, so nothing around it shifts. Reduced motion or no WebGL 2: the still
 * frame stays and no 3D is created.
 */
function TurleStage({ config, idlePaused, className }) {
  const hostRef = useRef(null);
  const turleRef = useRef(null);
  const [ready, setReady] = useState(false);
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

  useEffect(() => {
    if (reduceMotion || !hostRef.current) return undefined;
    let cancelled = false;
    let turle = null;
    import('./turle/TurleCharacter.js')
      .then(({ TurleCharacter, isWebGL2Available }) => {
        if (cancelled || !hostRef.current || !isWebGL2Available()) return;
        turle = new TurleCharacter(hostRef.current, {
          mood: config.turle,
          // Our wrapper carries the accessible name, so the rig labels a detached element.
          labelElement: document.createElement('span'),
        });
        turleRef.current = turle;
        setReady(true);
      })
      .catch(() => {}); // the still frame simply stays
    return () => {
      cancelled = true;
      turle?.dispose();
      turleRef.current = null;
      setReady(false);
    };
    // The rig is created once per mount; mood changes go through the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduceMotion]);

  useEffect(() => {
    const turle = turleRef.current;
    if (!turle) return;
    turle.setMood(config.turle);
    turle.setListening(Boolean(config.listening));
    turle.setIdlePaused(Boolean(idlePaused));
  }, [config, idlePaused, ready]);

  return (
    <div className={`relative ${className}`}>
      <img
        src={config.still}
        alt=""
        draggable="false"
        className={`absolute inset-0 h-full w-full select-none object-contain transition-opacity duration-300 ${
          ready ? 'opacity-0' : 'opacity-100'
        }`}
      />
      <div ref={hostRef} className="absolute inset-0" />
    </div>
  );
}

/**
 * Pagong the turtle, animated, inside a soft pastel aura.
 *
 * Props
 *  - mood: 'welcome' (Landing, Record at rest) | 'listening' (recording) |
 *          'thinking' (saving) | 'reading' (Read aloud, Listen panel) |
 *          'asking' (Review: questions open) | 'sad' (Review: questions skipped)
 *  - isPlaying: for 'reading', Pagong bobs along while the story plays and rests calmly when paused
 *  - speechBubble: optional text in a bubble under Pagong (read out politely)
 *  - bubbleSizeTo: every message the bubble may show, so its height never jumps
 *  - size: 'xs' (bare, no aura: fits the 56px audio bar slot) | 'sm' | 'md' | 'lg'
 *  - decorative: true hides Pagong from screen readers (default)
 */
export default function PagongMascot({
  mood = 'welcome',
  isPlaying = true,
  speechBubble,
  bubbleSizeTo,
  size = 'md',
  decorative = true,
  className = '',
}) {
  const config = PAGONG_MOODS[mood] ?? PAGONG_MOODS.welcome;
  const s = SIZES[size] ?? SIZES.md;
  const idlePaused = mood === 'reading' && !isPlaying;
  const a11y = decorative ? { 'aria-hidden': 'true' } : { role: 'img', 'aria-label': config.title };

  const stage = <TurleStage config={config} idlePaused={idlePaused} className={s.art} />;

  // xs and fab are bare: the 56px audio bar slot, or a floating button that draws its own circle.
  if (size === 'xs' || size === 'fab') {
    return (
      <div className={`shrink-0 ${s.art} ${className}`} data-mood={mood} {...a11y}>
        {stage}
      </div>
    );
  }

  return (
    <div className={`flex w-full flex-col items-center ${className}`} data-mood={mood}>
      <div
        {...a11y}
        className={`relative flex items-center justify-center rounded-full bg-[#E5F1DF]/60 transition-shadow duration-500 ${s.aura} ${
          config.glow ? 'ring-4 ring-[#FCE89B] shadow-[0_0_28px_8px_rgba(252,232,155,0.75)]' : ''
        }`}
      >
        {stage}
      </div>
      {speechBubble && <SpeechBubble sizeTo={bubbleSizeTo}>{speechBubble}</SpeechBubble>}
    </div>
  );
}
