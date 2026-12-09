import { useState } from 'react';
import ColoringStage from '../illustrate/ColoringStage';
import PageColoringStage from '../illustrate/PageColoringStage';
import StrokeCanvas from '../illustrate/StrokeCanvas';
import { defaultFillsFor, getSceneArt } from '../illustrate/sceneArt';
import { NoPicture, PageLoading } from '../illustrate/PagePlaceholders';

/**
 * ─── ASSET SLOT: scene pictures ─────────────────────────────────────────────
 * Line-art templates live in ../illustrate/sceneArt.js (coloring regions +
 * outlines, keyed by scene id). To show a finished custom illustration for a
 * scene instead of the pre-colored line art, add it here:
 *   sun: '/art/scenes/mango-sun.png'
 * It's used whenever the child hasn't colored or drawn on that scene.
 */
export const SCENE_IMAGES = {};

/** The coloring template for a scene (what Step 3 colors and traces over). */
export const getSceneTemplate = (sceneId, index = 0, savedFills = null) => getSceneArt(sceneId, index, savedFills);

/**
 * The picture for one scene, everywhere it appears (reader pages, book covers).
 *
 * Props
 *  - sceneId, index: which scene
 *  - title: used for the accessible label
 *  - customDrawingData: the child's Step 3 work for this scene
 *      { fills, pageFills, colorStrokes, drawStrokes, caption } — any part may be missing
 *  - pageUrl: the scene's generated coloring page, when it has one
 *  - isLoading: the story's pages are still being fetched
 *  - compact: small slot (book cover), so placeholders are icon only
 *
 * Shows, in order: the generated page with the child's coloring (+ drawing on top)
 * → without a page, the child's coloring (+ drawing on top) → just their drawing
 * → a custom image from SCENE_IMAGES → the softly pre-colored sample art
 * → "No picture yet".
 */
export default function SceneArtwork({
  sceneId,
  index = 0,
  title = '',
  customDrawingData,
  pageUrl = null,
  isLoading = false,
  compact = false,
}) {
  const [failedUrl, setFailedUrl] = useState(null);
  const fills = customDrawingData?.fills ?? {};
  const art = getSceneTemplate(sceneId, index, fills);
  const colorStrokes = customDrawingData?.colorStrokes ?? [];
  const drawStrokes = customDrawingData?.drawStrokes ?? [];
  const hasColoring = Object.keys(fills).length > 0 || colorStrokes.length > 0;
  const hasDrawing = drawStrokes.length > 0;
  const label = title ? `Illustration: ${title}` : 'Illustration';

  if (isLoading) return <PageLoading />;

  if (pageUrl && pageUrl !== failedUrl) {
    return (
      <div className="relative h-full w-full">
        <PageColoringStage
          key={pageUrl}
          pageUrl={pageUrl}
          fills={customDrawingData?.pageFills}
          strokes={colorStrokes}
          label={label}
          readOnly
          onFallback={() => setFailedUrl(pageUrl)}
        />
        {hasDrawing && (
          <StrokeCanvas strokes={drawStrokes} enabled={false} label="" className="absolute inset-0 h-full w-full" />
        )}
      </div>
    );
  }

  if (hasDrawing && !hasColoring) {
    return <StrokeCanvas strokes={drawStrokes} enabled={false} label={label} className="h-full w-full bg-white" />;
  }

  if (!hasColoring && SCENE_IMAGES[sceneId]) {
    return <img src={SCENE_IMAGES[sceneId]} alt={label} className="h-full w-full object-cover" />;
  }

  if (art.blank && !hasColoring && !hasDrawing) return <NoPicture compact={compact} />;

  return (
    <div className="relative h-full w-full">
      <ColoringStage
        art={art}
        fills={hasColoring ? fills : defaultFillsFor(art)}
        strokes={colorStrokes}
        label={label}
        readOnly
      />
      {hasDrawing && (
        <StrokeCanvas strokes={drawStrokes} enabled={false} label="" className="absolute inset-0 h-full w-full" />
      )}
    </div>
  );
}
