import { useEffect, useRef } from 'react';

const BAR_COUNT = 28;
const FLAT_HEIGHT = 7; // px: a silent bar is a dot
const FULL_HEIGHT = 64;
const SAMPLE_EVERY_MS = 60; // how often a new bar enters from the right

/**
 * Voice recorder indicator: while recording, each bar is how loud the microphone was at one
 * moment, newest on the right, scrolling left. Silence, pause and idle are a flat line.
 * Decorative, so hidden from assistive tech.
 *
 * `getLevel()` returns the loudness right now, 0 to 1. Heights are written straight to the
 * bars so the screen does not re-render on every animation frame.
 */
export default function Waveform({ active, getLevel }) {
  const bars = useRef([]);

  useEffect(() => {
    const levels = new Array(BAR_COUNT).fill(0);
    const draw = () =>
      bars.current.forEach((bar, i) => {
        if (bar) bar.style.height = `${FLAT_HEIGHT + levels[i] * (FULL_HEIGHT - FLAT_HEIGHT)}px`;
      });
    draw();
    if (!active) return undefined;

    let frame;
    let lastSample = 0;
    let peak = 0; // loudest moment since the last bar, so short sounds are not missed
    const tick = (now) => {
      peak = Math.max(peak, getLevel());
      if (now - lastSample >= SAMPLE_EVERY_MS) {
        levels.shift();
        levels.push(peak);
        peak = 0;
        lastSample = now;
        draw();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, getLevel]);

  return (
    <div aria-hidden="true" className="flex h-16 items-center justify-center gap-[6px]">
      {Array.from({ length: BAR_COUNT }, (_, i) => (
        <span
          key={i}
          ref={(node) => {
            bars.current[i] = node;
          }}
          className={`w-[7px] rounded-full bg-litale-forest transition-[height,opacity] duration-75 ${
            active ? 'opacity-100' : 'opacity-30'
          }`}
          style={{ height: FLAT_HEIGHT }}
        />
      ))}
    </div>
  );
}
