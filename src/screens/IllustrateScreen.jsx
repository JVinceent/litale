import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { CheckIcon } from '../components/icons';
import Eyebrow from '../components/ui/Eyebrow';
import PillButton from '../components/ui/PillButton';
import ModeSwitcher from '../components/illustrate/ModeSwitcher';
import ColorDock from '../components/illustrate/ColorDock';
import ToolTray from '../components/illustrate/ToolTray';
import ColoringStage from '../components/illustrate/ColoringStage';
import PageColoringStage from '../components/illustrate/PageColoringStage';
import StrokeCanvas from '../components/illustrate/StrokeCanvas';
import TracingGuide from '../components/illustrate/TracingGuide';
import ListenPanel from '../components/illustrate/ListenPanel';
import TypePanel from '../components/illustrate/TypePanel';
import SceneSwitcher from '../components/illustrate/SceneSwitcher';
import { getSceneTemplate } from '../components/assets/SceneArtwork';
import { PageLoading } from '../components/illustrate/PagePlaceholders';
import InlineSvg, { parseSvg } from '../components/assets/InlineSvg';
import whiteboardFrameRaw from '../assets/containers/whiteboard-toy-frame.svg?raw';
import { useScenePages } from '../hooks/useScenePages';
import { useAutosave } from '../hooks/useAutosave';
import { usePopup } from '../adapters/inbound/PopupContext';
import {
  DEFAULT_BRUSH_SIZE,
  DEFAULT_COLOR,
  DEFAULT_ILLUSTRATE_MODE,
  DEFAULT_TOOLS,
  ILLUSTRATE_MODES,
  strokeWidthFor,
} from '../constants/illustrate';
import { flaggedFrom } from '../domain/contentSafety';

const WHITEBOARD_FRAME = parseSvg(whiteboardFrameRaw);

// One child's work on one scene. `fills` colors the sample drawing's shapes; `pageFills` are
// taps on a generated coloring page ({ x, y, color } in page pixels).
const EMPTY_ART = { fills: {}, pageFills: [], colorStrokes: [], drawStrokes: [], caption: '' };

// Undo keeps the last few snapshots of the canvas part each mode changes.
const MAX_UNDO = 40;
const SNAPSHOT = {
  color: (art) => ({ fills: art.fills, pageFills: art.pageFills, colorStrokes: art.colorStrokes }),
  draw: (art) => ({ drawStrokes: art.drawStrokes }),
};

const hasWork = (art) =>
  Boolean(
    art &&
      (Object.keys(art.fills ?? {}).length ||
        art.pageFills?.length ||
        art.colorStrokes?.length ||
        art.drawStrokes?.length ||
        art.caption?.trim()),
  );

const withoutKey = (object, key) => {
  const { [key]: _removed, ...rest } = object;
  return rest;
};

/**
 * STEP 3 · ILLUSTRATE — a "kid's whiteboard toy". A child (ages 6–9) listens,
 * colors, draws, or types for each scene; the board is the centrepiece and the
 * crayons / tray only appear in Color and Draw modes. Artwork is kept per scene.
 *
 * Props
 *  - story: the active story (falls back to the sample draft if none yet)
 *  - onDone({ scenes, illustrations }) => Promise
 *      Saves the artwork and moves on to Read.
 *  - onAutosave(illustrations) => Promise   (optional)
 *      Keeps the work saved while coloring, without finishing the book.
 */
const AUTOSAVE_LABELS = {
  saving: 'Saving your coloring…',
  saved: 'Your coloring is saved',
  error: "Couldn't save just now. We'll try again on your next change.",
};

export default function IllustrateScreen({ story, voiceId = null, onDone, onAutosave, onDirtyChange = null }) {
  const scenes = story.scenes; // App only opens this screen for a story with scenes
  const popup = usePopup();

  const [mode, setMode] = useState(DEFAULT_ILLUSTRATE_MODE);
  const [tools, setTools] = useState(DEFAULT_TOOLS); // per mode: { color: 'fill', draw: 'brush' }
  const [brushSize, setBrushSize] = useState(DEFAULT_BRUSH_SIZE);
  const [color, setColor] = useState(DEFAULT_COLOR);
  const [showGuide, setShowGuide] = useState(true);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [artwork, setArtwork] = useState(() => story?.illustrations ?? {});
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  // "sceneId:mode" → undo & redo snapshots
  const [history, setHistory] = useState({});
  const [redoHistory, setRedoHistory] = useState({});

  // The child's work is saved a few seconds after each change, and when the screen closes.
  const autosave = useAutosave(artwork, (illustrations) => onAutosave?.(illustrations), {
    enabled: Boolean(onAutosave && story?.id),
  });
  const autosaveStatus = autosave.status;

  useEffect(() => {
    onDirtyChange?.(autosaveStatus === 'saving' || autosaveStatus === 'error');
    return () => onDirtyChange?.(false);
  }, [autosaveStatus, onDirtyChange]);

  useEffect(() => {
    if (autosaveStatus === 'error') {
      popup.notifyError(AUTOSAVE_LABELS.error, 'Autosave issue');
    }
  }, [autosaveStatus, popup]);

  useEffect(() => {
    if (saveError) popup.notifyError(saveError, 'Save failed');
  }, [saveError, popup]);

  // Accepted coloring pages from Review; a scene without one is a blank page.
  const { pages, isLoading: pagesLoading } = useScenePages(story);
  const [brokenPages, setBrokenPages] = useState({});

  const scene = scenes[sceneIndex];
  const pageUrl = brokenPages[scene.id] ? null : (pages[scene.id] ?? null);
  const sceneNumber = sceneIndex + 1;
  const art = { ...EMPTY_ART, ...artwork[scene.id] };
  const sceneArt = getSceneTemplate(scene.id, sceneIndex, art.fills);
  const hasNoPicture = !pagesLoading && !pageUrl && sceneArt.blank && !story.coloringPages?.[scene.id];
  const stageLabel = ILLUSTRATE_MODES.find((m) => m.id === mode).stageLabel;
  // Canvas modes keep a strict 4:3 board with crayons and a tray;
  // Listen / Type words hide them so kids never see paints they can't use.
  const isCanvasMode = mode === 'color' || mode === 'draw';
  const tool = tools[mode];
  const strokeWidth = isCanvasMode ? strokeWidthFor(mode, tool, brushSize) : 0;

  const startedIds = useMemo(
    () => new Set(Object.keys(artwork).filter((id) => hasWork(artwork[id]))),
    [artwork],
  );

  const updateArt = (sceneId, change) =>
    setArtwork((prev) => {
      const current = { ...EMPTY_ART, ...prev[sceneId] };
      return { ...prev, [sceneId]: { ...current, ...change(current) } };
    });

  // Every coloring/drawing change saves a snapshot first, so it can be undone (and clears redo).
  const changeCanvasArt = (kind, change) => {
    const key = `${scene.id}:${kind}`;
    const before = SNAPSHOT[kind](art);
    setHistory((prev) => ({ ...prev, [key]: [...(prev[key] ?? []), before].slice(-MAX_UNDO) }));
    setRedoHistory((prev) => (prev[key]?.length ? { ...prev, [key]: [] } : prev));
    updateArt(scene.id, change);
  };

  const historyKey = `${scene.id}:${mode}`;
  const canUndo = (history[historyKey]?.length ?? 0) > 0;
  const canRedo = (redoHistory[historyKey]?.length ?? 0) > 0;

  const handleUndo = () => {
    const stack = history[historyKey];
    if (!stack?.length || !SNAPSHOT[mode]) return;
    const previous = stack[stack.length - 1];
    const current = SNAPSHOT[mode](art);
    setHistory((prev) => ({ ...prev, [historyKey]: stack.slice(0, -1) }));
    setRedoHistory((prev) => ({ ...prev, [historyKey]: [...(prev[historyKey] ?? []), current].slice(-MAX_UNDO) }));
    updateArt(scene.id, () => previous);
  };

  const handleRedo = () => {
    const stack = redoHistory[historyKey];
    if (!stack?.length || !SNAPSHOT[mode]) return;
    const next = stack[stack.length - 1];
    const current = SNAPSHOT[mode](art);
    setRedoHistory((prev) => ({ ...prev, [historyKey]: stack.slice(0, -1) }));
    setHistory((prev) => ({ ...prev, [historyKey]: [...(prev[historyKey] ?? []), current].slice(-MAX_UNDO) }));
    updateArt(scene.id, () => next);
  };

  const canClear =
    mode === 'color'
      ? Object.keys(art.fills).length > 0 || art.pageFills.length > 0 || art.colorStrokes.length > 0
      : art.drawStrokes.length > 0;

  // Clearing is undoable too, so no "are you sure?" pop-up is needed.
  const handleClear = () => {
    if (!canClear) return;
    if (mode === 'color') changeCanvasArt('color', () => ({ fills: {}, pageFills: [], colorStrokes: [] }));
    if (mode === 'draw') changeCanvasArt('draw', () => ({ drawStrokes: [] }));
  };

  const handleFillRegion = (regionId) => {
    if (art.fills[regionId] === color) return; // same colour again — nothing to undo
    changeCanvasArt('color', (cur) => ({ fills: { ...cur.fills, [regionId]: color } }));
  };

  const handleClearRegion = (regionId) => {
    if (!art.fills[regionId]) return;
    changeCanvasArt('color', (cur) => ({ fills: withoutKey(cur.fills, regionId) }));
  };

  // Crayon or eraser stroke on the coloring page. An eraser tap also clears the
  // shape underneath — both in one undo step.
  const handleColorStroke = (stroke, regionId) =>
    changeCanvasArt('color', (cur) => ({
      colorStrokes: [...cur.colorStrokes, stroke],
      fills: regionId ? withoutKey(cur.fills, regionId) : cur.fills,
    }));

  // The same two changes on a generated coloring page. An eraser tap also clears the fill
  // under it, which is stored as a fill with paper white.
  const handlePageFill = (fill) => changeCanvasArt('color', (cur) => ({ pageFills: [...cur.pageFills, fill] }));

  const handlePageStroke = (stroke, clearedFill) =>
    changeCanvasArt('color', (cur) => ({
      colorStrokes: [...cur.colorStrokes, stroke],
      pageFills: clearedFill ? [...cur.pageFills, clearedFill] : cur.pageFills,
    }));

  // Ctrl/Cmd + Z (Undo) and Ctrl/Cmd + Shift + Z / Ctrl + Y (Redo) while coloring or drawing.
  const undoRef = useRef(handleUndo);
  const redoRef = useRef(handleRedo);
  undoRef.current = handleUndo;
  redoRef.current = handleRedo;
  useEffect(() => {
    if (!isCanvasMode) return undefined;
    const onKeyDown = (event) => {
      const typing = /^(INPUT|TEXTAREA)$/.test(event.target.tagName);
      if (typing || !(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undoRef.current();
      } else if ((key === 'z' && event.shiftKey) || key === 'y') {
        event.preventDefault();
        redoRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCanvasMode]);

  const handleDone = async () => {
    setSaveError('');
    setIsSaving(true);
    try {
      // Let any autosave finish first, so the finished book is the last thing saved.
      await autosave.flush();
      await onDone({ scenes, illustrations: artwork });
    } catch (err) {
      // Flagged words already got the kind-words popup; no red error on top of it.
      if (!flaggedFrom(err)) setSaveError(err?.message || "Couldn't save your finished artwork right now. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const renderStage = () => {
    switch (mode) {
      case 'listen':
        return (
          <ListenPanel
            key={scene.id}
            storyId={story?.id ?? null}
            sceneId={scene.id}
            voiceId={voiceId}
            sceneNumber={sceneNumber}
            text={scene.text}
          />
        );
      case 'type':
        return (
          <TypePanel
            key={scene.id}
            sceneId={scene.id}
            sceneNumber={sceneNumber}
            text={scene.text}
            caption={art.caption}
            onChangeCaption={(caption) => updateArt(scene.id, () => ({ caption }))}
          />
        );
      case 'draw':
        return (
          <div className="relative h-full w-full">
            {showGuide && !pagesLoading && <TracingGuide art={sceneArt} pageUrl={pageUrl} />}
            <StrokeCanvas
              key={scene.id}
              strokes={art.drawStrokes}
              onAddStroke={(stroke) => changeCanvasArt('draw', (cur) => ({ drawStrokes: [...cur.drawStrokes, stroke] }))}
              color={color}
              size={strokeWidth}
              erase={tool === 'eraser'}
              label={`Scene ${sceneNumber} drawing`}
              className="absolute inset-0 h-full w-full"
            />
          </div>
        );
      case 'color':
      default:
        // Never offer a stand-in picture to color while the real page is on its way.
        if (pagesLoading) return <PageLoading />;
        if (pageUrl) {
          return (
            <PageColoringStage
              key={scene.id}
              pageUrl={pageUrl}
              fills={art.pageFills}
              strokes={art.colorStrokes}
              tool={tool}
              color={color}
              size={strokeWidth}
              label={`Scene ${sceneNumber} coloring page`}
              onAddFill={handlePageFill}
              onAddStroke={handlePageStroke}
              onFallback={() => setBrokenPages((prev) => ({ ...prev, [scene.id]: true }))}
            />
          );
        }
        return (
          <ColoringStage
            key={scene.id}
            art={sceneArt}
            fills={art.fills}
            strokes={art.colorStrokes}
            tool={tool}
            color={color}
            size={strokeWidth}
            label={`Scene ${sceneNumber} coloring picture`}
            onFillRegion={handleFillRegion}
            onClearRegion={handleClearRegion}
            onAddStroke={handleColorStroke}
          />
        );
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Eyebrow>Step 3 · Illustrate</Eyebrow>
          <h1 className="mt-2 text-2xl font-bold leading-snug sm:text-3xl">How would you like to join the story?</h1>
        </div>
      </div>

      <ModeSwitcher selectedMode={mode} onSelectMode={setMode} />

      {isCanvasMode && hasNoPicture && (
        <p role="status" className="text-center text-base font-semibold text-litale-ink">
          No picture yet. Make it in Review. You can still draw with the crayon.
        </p>
      )}

      <div
        className={`grid gap-4 lg:gap-6 ${
          isCanvasMode ? 'lg:grid-cols-[auto_minmax(0,1fr)_240px]' : 'lg:grid-cols-[minmax(0,1fr)_240px]'
        }`}
      >
        {isCanvasMode && (
          <div className="animate-fade-in lg:self-start">
            <ColorDock color={color} onSelectColor={setColor} />
          </div>
        )}

        {/* ── The whiteboard ─────────────────────────────── */}
        <section aria-label={`Scene ${sceneNumber} · ${stageLabel}`} className="flex flex-col gap-4">
          {/* The board keeps whiteboard-toy-frame.svg's own 800 × 520 shape, so the frame never
              stretches and nothing outside its rounded border is painted. */}
          <div className="relative aspect-[800/520] w-full bg-transparent">
            {/* The writing surface fills the frame's 740 × 460 cutout behind a uniform 30-unit
                bezel: 30/800 = 3.75%, 30/520 = 5.77%, 740/800 = 92.5%, 460/520 = 88.46%. */}
            <div className="absolute left-[3.75%] top-[5.77%] h-[88.46%] w-[92.5%] overflow-hidden rounded-[14px] bg-white dark:brightness-[0.88]">
              {isCanvasMode ? (
                // Every drawing layer is 4:3 (1000×750 strokes, 400×300 art, generated pages),
                // so the canvas keeps 4:3 and sits centred on the white board. Pointer math
                // (clientX/Y over getBoundingClientRect) then maps 1:1 onto its pixel buffer.
                <div className="relative mx-auto aspect-[4/3] h-full max-w-full">{renderStage()}</div>
              ) : (
                <div className="absolute inset-0 overflow-y-auto bg-litale-board">{renderStage()}</div>
              )}

              {mode === 'draw' && (
                <button
                  type="button"
                  onClick={() => setShowGuide((on) => !on)}
                  aria-pressed={showGuide}
                  className={`absolute right-3 top-3 z-10 inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-base font-semibold shadow-sm transition-colors duration-200 ${
                    showGuide
                      ? 'border-litale-forest bg-litale-mint text-litale-mint-ink'
                      : 'border-litale-line bg-white text-[#2C4A32] hover:bg-litale-mint'
                  }`}
                >
                  {showGuide ? (
                    <Eye aria-hidden="true" className="h-5 w-5" strokeWidth={2.25} />
                  ) : (
                    <EyeOff aria-hidden="true" className="h-5 w-5" strokeWidth={2.25} />
                  )}
                  Tracing Guide: {showGuide ? 'On' : 'Off'}
                </button>
              )}
            </div>

            {/* whiteboard-toy-frame.svg on top: its cutout is see-through, so the 2.5px inner ink
                border sits right on the drawing area's edge. Clicks pass through to the canvas. */}
            <InlineSvg
              svg={WHITEBOARD_FRAME}
              className="pointer-events-none absolute inset-0 z-10 h-full w-full dark:brightness-[0.88] [&_*]:[vector-effect:non-scaling-stroke]"
            />
          </div>

          {isCanvasMode && (
            <ToolTray
              mode={mode}
              tool={tool}
              onSelectTool={(id) => setTools((prev) => ({ ...prev, [mode]: id }))}
              color={color}
              size={brushSize}
              onSelectSize={setBrushSize}
              onUndo={handleUndo}
              canUndo={canUndo}
              onRedo={handleRedo}
              canRedo={canRedo}
              onClear={handleClear}
              canClear={canClear}
            />
          )}
        </section>

        <div className="flex flex-col gap-4">
          <SceneSwitcher scenes={scenes} selectedIndex={sceneIndex} onSelect={setSceneIndex} startedIds={startedIds} />
          {saveError && (
            <p role="alert" className="rounded-2xl border border-litale-stop/40 bg-litale-card px-3 py-2 text-center text-base font-medium text-litale-ink">
              {saveError}
            </p>
          )}
          {autosaveStatus !== 'idle' && (
            <p role="status" aria-live="polite" className="text-center text-base text-litale-ink/70 lg:mt-auto">
              {AUTOSAVE_LABELS[autosaveStatus]}
            </p>
          )}
          <PillButton
            variant="primary"
            icon={CheckIcon}
            onClick={handleDone}
            busy={isSaving}
            className={`w-full ${autosaveStatus === 'idle' && !saveError ? 'lg:mt-auto' : ''}`}
          >
            {isSaving ? 'Saving…' : 'Done'}
          </PillButton>
        </div>
      </div>
    </div>
  );
}
