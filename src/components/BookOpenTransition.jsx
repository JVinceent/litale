import { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import SceneArtwork from './assets/SceneArtwork';
import StorybookCard from './read/StorybookCard';
import { CoverSticker } from './read/BookCover';
import { bindingColorFor, coverStyleFor } from '../constants/covers';
import { DEFAULT_LANGUAGE, sceneText } from '../constants/languages';
import { splitWords } from '../hooks/useReadAloud';
import { useScenePages } from '../hooks/useScenePages';

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

// ── Timeline (ms) ──────────────────────────────────────────────────────────
const ARRIVE = 850; //    Act 1    0 →  850  flight to centre, tilt levels out, vignette rises
const SWING = 1200; //    Act 2  850 → 1200  hover: scale 1.03, breathing aura
const OPEN = 2200; //     Act 3 1200 → 2200  cover swings 180°, book glides onto the spine
const SETTLE_MS = 400; // Act 4 2200 → 2600  overlay, aura and vignette dissolve; reader fades in
export const REDUCED_FADE_MS = 300; // reduced motion: a plain crossfade

const at = (ms) => ms / OPEN; // keyframe offset within the 0 → 2200 ms main timeline

const FLAT = 'perspective(1800px) rotateZ(0deg) rotateX(0deg) scale(1)';
const TILTED = 'perspective(1800px) rotateZ(-3deg) rotateX(6deg) scale(1.01)';
const HOVER = 'perspective(1800px) rotateZ(0deg) rotateX(0deg) scale(1.03)';

// Honey-gold aura with a soft forest drop shadow.
const AURA =
  '0 0 32px 8px rgba(252, 232, 155, 0.92), 0 0 72px 22px rgba(252, 232, 155, 0.48), 0 20px 44px rgba(43, 110, 56, 0.28)';
// Subtle warm rim just inside the cover's edge.
const COVER_RIM = 'inset 0 0 0 1.5px rgba(252, 232, 155, 0.7), inset 0 0 18px rgba(252, 232, 155, 0.35)';

const COVER_CLOSED = 'translateZ(4px) rotateY(0deg)';

const box = (r) => ({ top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px` });

/** A viewport rect (getBoundingClientRect) → document coordinates, which don't change as the page scrolls. */
export const toDocumentRect = (rect) => ({
  top: rect.top + window.scrollY,
  left: rect.left + window.scrollX,
  width: rect.width,
  height: rect.height,
});

/** Inert copy of the real Scene 1 spread at its final size, offset so one half shows through a page-sized window. */
function SpreadSlice({ book, scenes, words, pages, pagesLoading, binding, width, height, offsetLeft }) {
  return (
    <div inert="" className="absolute top-0" style={{ left: `${offsetLeft}px`, width: `${width}px`, height: `${height}px` }}>
      <StorybookCard
        scenes={scenes}
        sceneWords={words}
        sceneIndex={0}
        activeWord={-1}
        illustrations={book.illustrations ?? {}}
        pages={pages}
        pagesLoading={pagesLoading}
        binding={binding}
        onPrev={() => {}}
        onNext={() => {}}
      />
    </div>
  );
}

/**
 * A storybook opening, in four acts. The overlay is a single closed book —
 * absolutely positioned in DOCUMENT space and portalled to <body>, so the page
 * can smooth-scroll underneath without the book drifting:
 *
 *   Act 1    0 →  850 ms  flies from the shelf (`sourceRect`) to the centre of the
 *                         spread with a gentle tilt that levels out; vignette rises
 *   Act 2  850 → 1200 ms  hovers at scale 1.03 with a breathing honey-gold aura
 *   Act 3 1200 → 2200 ms  the two-sided cover swings 0° → -180° on the spine while
 *                         the book glides right, so the cover's back face (the left
 *                         page) unfolds into the left half of `targetRect`
 *   Act 4 2200 → 2600 ms  book, aura and vignette dissolve; `onReveal` fires at
 *                         2200 ms so the live reader fades in, then `onComplete`
 *
 * Geometry (side-by-side pages, md and up): the book is one page wide.
 *   Layer A  stationary right page — Scene 1 words
 *   Layer B  hinged cover (origin: left edge = spine), preserve-3d, two faces:
 *            front = the hardcover; back (rotateY 180°) = left page, Scene 1 picture
 * Both pages are slices of a real, inert StorybookCard, so the handoff is the
 * same picture fading into itself. On phones the pages stack, so the book is
 * the full spread width and the cover swings open and fades instead.
 *
 * Reduced motion: no flight or swing — `onReveal` fires at once and the reader
 * does a plain 300 ms crossfade; `onComplete` follows.
 *
 * Props
 *  - book: the story being opened
 *  - sourceRect / targetRect: DOCUMENT rects — see toDocumentRect()
 *  - language: optional, so the preview words match the reader
 *  - onReveal(): optional, fires when the live reader should fade in
 *  - onComplete(): the overlay is done and can be unmounted
 */
export default function BookOpenTransition({ book, sourceRect, targetRect, language = DEFAULT_LANGUAGE, onReveal, onComplete }) {
  const bookRef = useRef(null);
  const coverRef = useRef(null);
  const pageRef = useRef(null);
  const auraRef = useRef(null);
  const vignetteRef = useRef(null);
  const callbacks = useRef({ onReveal, onComplete });
  callbacks.current = { onReveal, onComplete };

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const twoPages = window.matchMedia('(min-width: 768px)').matches;

  const T = targetRect;
  const pageWidth = twoPages ? T.width / 2 : T.width;
  const centred = { top: T.top, left: twoPages ? T.left + pageWidth / 2 : T.left, width: pageWidth, height: T.height };
  const onSpine = { ...centred, left: twoPages ? T.left + pageWidth : T.left };

  useEffect(() => {
    let cancelled = false;
    const reveal = () => !cancelled && callbacks.current.onReveal?.();
    const complete = () => !cancelled && callbacks.current.onComplete?.();

    if (reduceMotion) {
      // Wait a frame so the hidden reader paints at opacity 0 before fading in.
      let timer = 0;
      const frame = requestAnimationFrame(() => {
        reveal();
        timer = setTimeout(complete, REDUCED_FADE_MS);
      });
      return () => {
        cancelled = true;
        cancelAnimationFrame(frame);
        clearTimeout(timer);
      };
    }

    const main = { duration: OPEN, easing: 'linear', fill: 'both' }; // easing lives on each keyframe
    const k = (offset, props) => ({ offset, easing: EASE, ...props });

    // The tilt / hover transform, shared by the book and its aura so they move as one.
    const flight = [
      k(0, { transform: FLAT }),
      k(at(260), { transform: TILTED }),
      k(at(ARRIVE), { transform: FLAT }),
      k(at(ARRIVE + 120), { transform: HOVER }),
      k(at(SWING), { transform: HOVER }),
      k(at(SWING + 400), { transform: FLAT }),
      k(1, { transform: FLAT }),
    ];
    // The aura spans the whole open spread once the cover has swung over.
    const spread = { top: T.top, left: T.left, width: T.width, height: T.height };

    const animations = [
      vignetteRef.current.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: ARRIVE,
        easing: 'ease-out',
        fill: 'both',
      }),

      bookRef.current.animate(flight, main),
      bookRef.current.animate(
        [k(0, box(sourceRect)), k(at(ARRIVE), box(centred)), k(at(SWING), box(centred)), k(1, box(onSpine))],
        main,
      ),

      auraRef.current.animate(flight, main),
      auraRef.current.animate(
        [k(0, box(sourceRect)), k(at(ARRIVE), box(centred)), k(at(SWING), box(centred)), k(1, box(twoPages ? spread : onSpine))],
        main,
      ),
      // ignites on lift-off, breathes during the hover, steady through the swing
      auraRef.current.animate(
        [
          k(0, { opacity: 0 }),
          k(at(200), { opacity: 1 }),
          k(at(ARRIVE), { opacity: 1 }),
          k(at(ARRIVE + 175), { opacity: 0.6 }),
          k(at(SWING), { opacity: 1 }),
          k(1, { opacity: 1 }),
        ],
        main,
      ),

      // The cover rides 4px in front of the right page, so the closed book never shows the words through it.
      coverRef.current.animate(
        [
          k(0, { transform: COVER_CLOSED }),
          k(at(SWING), { transform: COVER_CLOSED }),
          k(1, { transform: 'translateZ(4px) rotateY(-180deg)' }),
        ],
        main,
      ),

      // The right page stays invisible through the flight and hover (Acts 1–2),
      // then appears as the cover starts to swing (Act 3) and uncovers it.
      pageRef.current.animate(
        [
          { offset: 0, opacity: 0 },
          { offset: at(SWING), opacity: 0 },
          { offset: at(SWING + 80), opacity: 1 },
          { offset: 1, opacity: 1 },
        ],
        main,
      ),
    ];
    // Stacked pages (phones): there's no left page to unfold into, so the cover
    // fades away during the back half of its swing instead.
    if (!twoPages) {
      animations.push(
        coverRef.current.animate([k(0, { opacity: 1 }), k(at(SWING + 450), { opacity: 1 }), k(1, { opacity: 0 })], main),
      );
    }

    // Act 4 — everything dissolves while the live reader fades in underneath.
    Promise.all(animations.map((a) => a.finished))
      .then(() => {
        if (cancelled) return undefined;
        reveal();
        const settle = { duration: SETTLE_MS, easing: 'ease-out', fill: 'forwards' };
        const fadeOut = [{ opacity: 1 }, { opacity: 0 }];
        const fades = [bookRef, auraRef, vignetteRef].map((ref) => ref.current.animate(fadeOut, settle));
        animations.push(...fades);
        return Promise.all(fades.map((a) => a.finished)).then(complete);
      })
      .catch(() => {}); // cancelled on unmount

    return () => {
      cancelled = true;
      animations.forEach((a) => a.cancel());
    };
    // Runs once per mount: the parent keys this component by book.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Scene 1 words in the reader's language, for the preview pages.
  const previewScenes = useMemo(
    () => (book.scenes ?? []).map((scene) => ({ ...scene, text: sceneText(scene, language) })),
    [book.scenes, language],
  );
  const previewWords = useMemo(() => previewScenes.map((scene) => splitWords(scene.text)), [previewScenes]);

  const { pages, isLoading: pagesLoading } = useScenePages(book);

  if (reduceMotion) return null;

  const cover = coverStyleFor(book);
  const binding = bindingColorFor(book);
  const firstScene = book.scenes?.[0];
  const narrator = book.narratorName ?? 'Lola';
  const slice = { book, scenes: previewScenes, words: previewWords, pages, pagesLoading, binding, width: T.width, height: T.height };
  const hasPages = previewScenes.length > 0;
  const hidden = { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' };

  return createPortal(
    <>
      {/* soft viewport vignette: the page edges dim so the eye follows the book */}
      <div
        ref={vignetteRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-40 bg-[radial-gradient(circle_at_center,rgba(30,41,35,0.08)_30%,rgba(30,41,35,0.48)_100%)] opacity-0 dark:bg-[radial-gradient(circle_at_center,rgba(16,24,19,0.15)_30%,rgba(16,24,19,0.72)_100%)]"
      />

      {/* honey-gold aura: follows the closed book, then widens to the open spread */}
      <div
        ref={auraRef}
        aria-hidden="true"
        className="pointer-events-none absolute z-50 m-0 box-border rounded-[1.25rem] opacity-0"
        style={{ ...box(sourceRect), boxShadow: AURA }}
      />

      {/* the closed book, one page wide */}
      <div
        ref={bookRef}
        aria-hidden="true"
        className="pointer-events-none absolute z-50 m-0 box-border"
        style={{ ...box(sourceRect), transformStyle: 'preserve-3d' }}
      >
        {/* Layer A — stationary right page: the Scene 1 words. Hidden until the cover starts to open. */}
        <div
          ref={pageRef}
          className="absolute inset-0 z-10 m-0 box-border overflow-hidden opacity-0"
          style={{ backgroundColor: binding, transform: 'translateZ(0px)' }}
        >
          {hasPages && <SpreadSlice {...slice} offsetLeft={twoPages ? -pageWidth : 0} />}
        </div>

        {/* Layer B — the hinged cover: hardcover on the front, left page on the back */}
        <div
          ref={coverRef}
          className="absolute inset-0 z-20 m-0 box-border"
          style={{ transformOrigin: 'left center', transformStyle: 'preserve-3d', transform: COVER_CLOSED }}
        >
          {/* back face — the left page: the Scene 1 picture */}
          {twoPages && (
            <div
              className="absolute inset-0 m-0 box-border overflow-hidden"
              style={{ ...hidden, transform: 'rotateY(180deg) translateZ(1px)', backgroundColor: '#FFFDF8' }}
            >
              {hasPages && <SpreadSlice {...slice} offsetLeft={0} />}
            </div>
          )}

          {/* front face — the closed hardcover */}
          <div
            className="absolute inset-0 m-0 box-border overflow-hidden rounded-l-sm rounded-r-xl border-[2.5px] border-[#1E2923]"
            style={{
              ...hidden,
              transform: 'rotateY(0deg) translateZ(1px)',
              backgroundColor: cover.bg,
              color: cover.text,
              boxShadow: COVER_RIM,
              containerType: 'size', // title and artwork scale with the growing cover
            }}
          >
            {/* spine band + crease highlight */}
            <span className="absolute inset-y-0 left-0 w-[10%] bg-[#1E2923]/15" />
            <span className="absolute inset-y-0 left-[10%] w-px bg-white/55" />

            {/* title on top, Scene 1 thumbnail in the middle, narrator at the foot */}
            <span className="relative flex h-full flex-col justify-between gap-[3cqh] p-6 pl-[16%]">
              <span className="line-clamp-3 font-bold leading-tight" style={{ fontSize: 'clamp(0.875rem, 9cqw, 2.75rem)' }}>
                {book.title}
              </span>
              {firstScene && (
                <span className="relative mx-auto block aspect-[4/3] max-h-[55%] min-h-0 w-full overflow-hidden rounded-md border-2 border-[#1E2923]/15 bg-white">
                  {book.demoPages?.[firstScene.id] ? (
                    <img src={book.demoPages[firstScene.id]} alt="" draggable="false" className="h-full w-full object-contain" />
                  ) : (
                    <SceneArtwork
                      sceneId={firstScene.id}
                      title={firstScene.title}
                      customDrawingData={book.illustrations?.[firstScene.id]}
                      compact
                    />
                  )}
                </span>
              )}
              <span className="font-medium" style={{ fontSize: 'clamp(0.75rem, 4.5cqw, 1.35rem)' }}>
                told by {narrator}
              </span>
            </span>

            {book.cover?.sticker && (
              <span className="absolute right-[5%] top-[34%] h-[16cqw] max-h-16 min-h-8 w-[16cqw] min-w-8 max-w-16">
                <CoverSticker stickerId={book.cover.sticker} className="h-full w-full" />
              </span>
            )}
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}
