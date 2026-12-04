import { useEffect, useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import StrokeCanvas from './StrokeCanvas';
import { loadPage } from './loadPage';
import { regionForTap } from './pageFill';

const PAPER = '#FFFFFF';

const hexToRgb = (hex) => {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Paints one tap's area into the fill layer's pixels. */
function paintFill(imageData, page, { x, y, color }) {
  const region = regionForTap(page.lineMask, page.barrier, page.width, page.height, x, y);
  if (!region) return;
  const [r, g, b] = hexToRgb(color);
  const { data } = imageData;
  for (let i = 0; i < region.length; i++) {
    if (!region[i]) continue;
    const o = i * 4;
    data[o] = r;
    data[o + 1] = g;
    data[o + 2] = b;
    data[o + 3] = 255;
  }
}

function blankPage(ctx, width, height) {
  const imageData = ctx.createImageData(width, height);
  imageData.data.fill(255);
  return imageData;
}

/**
 * A generated coloring page in three stacked layers, so the black lines always stay crisp:
 *   1. fills   — tap inside a shape to pour the chosen colour into it
 *   2. brush   — freehand crayon strokes (only catches touches in brush mode)
 *   3. page    — the line art on top, multiplied so white lets the colour through
 *
 * Fills are stored as taps ({ x, y, color } in page pixels) and replayed, so the artwork stays
 * small data that saves with the story. With `readOnly` it only displays (used by Read).
 *
 * The eraser rubs out crayon; a tap with it also clears the fill underneath, stored as a fill
 * with paper white so it replays and undoes like any other.
 *
 * Props: pageUrl, fills, strokes, tool ('fill'|'brush'|'eraser'), color, size, onAddFill(fill),
 *        onAddStroke(stroke, clearedFill|null), label, readOnly, onFallback() when the page
 *        cannot be loaded.
 */
export default function PageColoringStage({
  pageUrl,
  fills = [],
  strokes = [],
  tool = 'fill',
  color,
  size,
  onAddFill,
  onAddStroke,
  label,
  readOnly = false,
  onFallback,
}) {
  const canvasRef = useRef(null);
  const paintedRef = useRef({ page: null, fills: [], imageData: null });
  const [page, setPage] = useState(null);
  const isFill = tool === 'fill';
  const isEraser = tool === 'eraser';

  useEffect(() => {
    let active = true;
    setPage(null);
    loadPage(pageUrl)
      .then((loaded) => active && setPage(loaded))
      .catch(() => active && onFallback?.());
    return () => {
      active = false;
    };
  }, [pageUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  // Paint new taps only; start over when a tap was undone or cleared, or the page changed.
  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!page || !ctx) return;
    const painted = paintedRef.current;
    const isContinuation = painted.fills.every((fill, i) => fills[i] === fill);
    if (painted.page !== page || !isContinuation || !painted.imageData) {
      painted.page = page;
      painted.fills = [];
      painted.imageData = blankPage(ctx, page.width, page.height);
    }
    for (let i = painted.fills.length; i < fills.length; i++) paintFill(painted.imageData, page, fills[i]);
    painted.fills = fills;
    ctx.putImageData(painted.imageData, 0, 0);
  }, [page, fills]);

  // Where a tap landed, in page pixels, if there is an area to fill there.
  const tapPoint = ({ clientX, clientY }) => {
    if (!page) return null;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.round(((clientX - rect.left) / rect.width) * page.width);
    const y = Math.round(((clientY - rect.top) / rect.height) * page.height);
    return regionForTap(page.lineMask, page.barrier, page.width, page.height, x, y) ? { x, y } : null;
  };

  const handleTap = (event) => {
    if (readOnly || !isFill) return;
    const point = tapPoint(event);
    if (point) onAddFill({ ...point, color });
  };

  const handleStroke = (stroke, { clientX, clientY, isTap } = {}) => {
    const point = stroke.erase && isTap && fills.length ? tapPoint({ clientX, clientY }) : null;
    onAddStroke(stroke, point ? { ...point, color: PAPER } : null);
  };

  const stageStyle = page ? { aspectRatio: `${page.width} / ${page.height}` } : undefined;

  return (
    <div
      className="relative flex h-full w-full items-center justify-center bg-white"
      role={readOnly ? 'img' : 'group'}
      aria-label={label}
    >
      <div className="relative max-h-full max-w-full" style={stageStyle ?? { width: '100%', height: '100%' }}>
        <canvas
          ref={canvasRef}
          width={page?.width ?? 1024}
          height={page?.height ?? 768}
          onClick={handleTap}
          aria-hidden="true"
          className={`block h-full w-full bg-white ${!readOnly && isFill ? 'touch-none cursor-pointer' : ''}`}
        />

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

        <img
          src={pageUrl}
          alt=""
          draggable={false}
          crossOrigin="anonymous"
          className="pointer-events-none absolute inset-0 h-full w-full select-none object-contain"
          style={{ mixBlendMode: 'multiply' }}
        />
      </div>

      {!page && !readOnly && (
        <span className="pointer-events-none absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-litale-card/90 px-4 py-2 text-base font-semibold text-litale-forest">
          <LoaderCircle aria-hidden="true" className="h-5 w-5 animate-spin" strokeWidth={2.25} />
          Getting the page ready…
        </span>
      )}
    </div>
  );
}
