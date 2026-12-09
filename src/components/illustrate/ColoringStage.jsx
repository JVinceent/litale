import { createElement, useState } from 'react';
import StrokeCanvas from './StrokeCanvas';
import { ART_VIEWBOX } from './sceneArt';

const INK = '#1B2E20';
const FOCUS = '#2B6E38';
const PAPER = '#FFFFFF';

/** The scene's line art as plain outlines (shared with the Draw-mode tracing guide). */
export function SceneOutlines({ art, focusedRegion, ...svgProps }) {
  return (
    <svg
      viewBox={ART_VIEWBOX}
      aria-hidden="true"
      fill="none"
      stroke={INK}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...svgProps}
    >
      {art.regions.map(({ id, shape, props }) => (id === 'sky' ? null : createElement(shape, { ...props, key: id })))}
      {art.decor.map(({ shape, props }, i) => createElement(shape, { ...props, key: `decor-${i}` }))}
      {/* keyboard focus highlight for the region about to be colored */}
      {focusedRegion &&
        art.regions
          .filter((region) => region.id === focusedRegion)
          .map(({ id, shape, props }) =>
            createElement(shape, { ...props, key: `focus-${id}`, stroke: FOCUS, strokeWidth: 6, strokeDasharray: '10 6' }),
          )}
    </svg>
  );
}

/**
 * Coloring page in three stacked layers so the black lines always stay crisp:
 *   1. fills   — tap a region to pour the chosen colour into it
 *   2. crayon  — freehand strokes (catches touches with the crayon or eraser)
 *   3. outlines — the line art, drawn on top, never catches touches
 *
 * Tools: 'fill' | 'brush' | 'eraser'. The eraser rubs out crayon, and a tap
 * with it also clears the fill of the shape underneath.
 *
 * With `readOnly` it just displays the finished picture (used by the reader).
 */
export default function ColoringStage({
  art,
  fills,
  strokes,
  tool = 'fill',
  color,
  size,
  onFillRegion,
  onClearRegion,
  onAddStroke,
  label,
  readOnly = false,
}) {
  const [focusedRegion, setFocusedRegion] = useState(null);
  const isFill = tool === 'fill';
  const isEraser = tool === 'eraser';

  // Keyboard users: Enter on a shape fills it (or clears it with the eraser).
  const regionHandlers = (id, regionLabel) =>
    readOnly
      ? {}
      : {
          role: 'button',
          tabIndex: isFill || isEraser ? 0 : -1,
          'aria-label': isEraser ? `Clear the color on the ${regionLabel}` : `Color the ${regionLabel}`,
          'data-region': id,
          className: 'cursor-pointer transition-[fill] duration-200 focus:outline-none',
          onClick: () => (isEraser ? onClearRegion(id) : onFillRegion(id)),
          onKeyDown: (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              if (isEraser) onClearRegion(id);
              else onFillRegion(id);
            }
          },
          onFocus: () => setFocusedRegion(id),
          onBlur: () => setFocusedRegion(null),
        };

  const handleStroke = (stroke, { clientX, clientY, isTap } = {}) => {
    let regionId = null;
    if (stroke.erase && isTap && typeof document.elementsFromPoint === 'function') {
      // The crayon canvas sits on top, so look underneath it for the shape.
      const hit = document.elementsFromPoint(clientX, clientY).find((el) => el.dataset?.region);
      regionId = hit?.dataset.region ?? null;
    }
    onAddStroke(stroke, regionId);
  };

  return (
    <div className={`relative h-full w-full ${art.blank ? 'bg-white' : ''}`}>
      <svg
        viewBox={ART_VIEWBOX}
        className="absolute inset-0 h-full w-full"
        aria-label={label}
        role={readOnly ? 'img' : 'group'}
      >
        {art.regions.map(({ id, label: regionLabel, shape, props }) =>
          createElement(shape, {
            ...props,
            key: id,
            fill: fills[id] ?? PAPER,
            ...regionHandlers(id, regionLabel),
          }),
        )}
      </svg>

      {!(readOnly && strokes.length === 0) && (
        <StrokeCanvas
          strokes={strokes}
          onAddStroke={handleStroke}
          color={color}
          size={size}
          erase={isEraser}
          enabled={!readOnly && !isFill}
          label="Crayon layer"
          className="absolute inset-0 h-full w-full"
        />
      )}

      <SceneOutlines art={art} focusedRegion={focusedRegion} className="pointer-events-none absolute inset-0 h-full w-full" />
    </div>
  );
}
