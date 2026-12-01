import { useState } from 'react';
import ColoringStage from '../illustrate/ColoringStage';
import PageColoringStage from '../illustrate/PageColoringStage';
import StrokeCanvas from '../illustrate/StrokeCanvas';
import { defaultFillsFor, getSceneArt } from '../illustrate/sceneArt';

/**
 * The finished picture for one page of the book:
 *  - the scene's generated coloring page with the child's coloring (or clean lines if they
 *    skipped it), plus any drawing on top, or
 *  - without a generated page: the child's coloring of the sample drawing, or just their
 *    drawing, or a softly pre-colored version of the sample line art.
 */
export default function SceneIllustration({ scene, index, artwork, pageUrl = null }) {
  const [pageFailed, setPageFailed] = useState(false);
  const art = getSceneArt(scene.id, index);
  const fills = artwork?.fills ?? {};
  const colorStrokes = artwork?.colorStrokes ?? [];
  const drawStrokes = artwork?.drawStrokes ?? [];
  const hasColoring = Object.keys(fills).length > 0 || colorStrokes.length > 0;
  const hasDrawing = drawStrokes.length > 0;
  const label = `Illustration: ${scene.title}`;

  const drawingOnTop = hasDrawing && (
    <StrokeCanvas strokes={drawStrokes} enabled={false} label="" className="absolute inset-0 h-full w-full" />
  );

  if (pageUrl && !pageFailed) {
    return (
      <div className="relative h-full w-full">
        <PageColoringStage
          key={pageUrl}
          pageUrl={pageUrl}
          fills={artwork?.pageFills ?? []}
          strokes={colorStrokes}
          label={label}
          readOnly
          onFallback={() => setPageFailed(true)}
        />
        {drawingOnTop}
      </div>
    );
  }

  if (hasDrawing && !hasColoring) {
    return <StrokeCanvas strokes={drawStrokes} enabled={false} label={label} className="h-full w-full bg-white" />;
  }

  return (
    <div className="relative h-full w-full">
      <ColoringStage
        art={art}
        fills={hasColoring ? fills : defaultFillsFor(art)}
        strokes={colorStrokes}
        label={label}
        readOnly
      />
      {drawingOnTop}
    </div>
  );
}
