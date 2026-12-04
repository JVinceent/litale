import PagongArt from './art/PagongArt';
import SpeechBubble from '../mascot/SpeechBubble';

/**
 * ─── ASSET SLOT: Pagong per mood ────────────────────────────────────────────
 * To use custom art, swap `art` for your own component, e.g.
 *   import PagongListening from './art/PagongListening'  // SVG / <img> / Lottie
 * Every art component receives { className, title }. Nothing else changes.
 */
export const PAGONG_MOODS = {
  welcome: { art: PagongArt, title: 'Pagong waving hello' },
  listening: { art: PagongArt, title: 'Pagong listening', glow: true },
  thinking: { art: PagongArt, title: 'Pagong thinking' },
  reading: { art: PagongArt, title: 'Pagong reading along' },
};

const SIZES = {
  xs: { aura: 'h-14 w-14', art: 'h-14 w-14' },
  sm: { aura: 'h-28 w-28', art: 'h-24 w-24' },
  md: { aura: 'h-44 w-44 sm:h-48 sm:w-48', art: 'h-36 w-36 sm:h-40 sm:w-40' },
  lg: { aura: 'h-56 w-56', art: 'h-48 w-48' },
};

/**
 * Pagong the turtle inside a soft pastel aura with a gentle float.
 *
 * Props
 *  - mood: 'welcome' | 'listening' | 'thinking' | 'reading'
 *  - speechBubble: optional text in a bubble under Pagong (read out politely)
 *  - bubbleSizeTo: every message the bubble may show, so its height never jumps
 *  - size: 'xs' (bare icon, no aura) | 'sm' | 'md' | 'lg'
 *  - decorative: true hides Pagong from screen readers (default)
 */
export default function PagongMascot({
  mood = 'welcome',
  speechBubble,
  bubbleSizeTo,
  size = 'md',
  decorative = true,
  className = '',
}) {
  const config = PAGONG_MOODS[mood] ?? PAGONG_MOODS.welcome;
  const s = SIZES[size] ?? SIZES.md;
  const Art = config.art;
  const title = decorative ? undefined : config.title;

  if (size === 'xs') return <Art className={`${s.art} shrink-0 ${className}`} title={title} />;

  return (
    <div className={`flex w-full flex-col items-center ${className}`} data-mood={mood}>
      <div
        className={`relative flex items-center justify-center rounded-full bg-[#E5F1DF]/60 transition-shadow duration-500 ${s.aura} ${
          config.glow ? 'ring-4 ring-[#FCE89B] shadow-[0_0_28px_8px_rgba(252,232,155,0.75)]' : ''
        }`}
      >
        <div className="motion-safe:animate-float">
          <Art className={s.art} title={title} />
        </div>
      </div>
      {speechBubble && <SpeechBubble sizeTo={bubbleSizeTo}>{speechBubble}</SpeechBubble>}
    </div>
  );
}
