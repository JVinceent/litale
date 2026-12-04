import InlineSvg, { parseSvg } from '../assets/InlineSvg';
import bubbleRaw from '../../assets/containers/pagong-speech-bubble.svg?raw';

// Honey bubble with its notch pointing up at Pagong (src/assets/containers/pagong-speech-bubble.svg).
// The top 14 of its 120 units are the notch, so the text starts below it.
const BUBBLE = parseSvg(bubbleRaw);

/**
 * Speech bubble with a notch pointing up at the mascot.
 * aria-live lets screen readers hear Pagong's new message without moving focus.
 *
 * `sizeTo` lists every message the bubble might show. They're stacked invisibly
 * in the same grid cell, so the bubble is always as tall as the longest one and
 * the page never jumps when the message changes.
 *
 * The bubble artwork stretches to fit the text; its outline stays a crisp 2.5px.
 * Its honey fill is the same in both themes, so the text keeps charcoal ink.
 */
export default function SpeechBubble({ children, sizeTo = [] }) {
  return (
    <div className="relative mt-2 w-full">
      <InlineSvg
        svg={BUBBLE}
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible [&_*]:[vector-effect:non-scaling-stroke]"
      />
      <div className="relative grid px-6 pb-6 pt-8 text-center text-lg font-medium leading-relaxed text-[#1E2923]">
        {sizeTo.map((text) => (
          <span key={text} aria-hidden="true" className="invisible col-start-1 row-start-1">
            {text}
          </span>
        ))}
        <p aria-live="polite" className="col-start-1 row-start-1 self-center">
          {children}
        </p>
      </div>
    </div>
  );
}
