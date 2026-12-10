import { useEffect, useState } from 'react';
import { ArrowLeftIcon, ArrowRightIcon } from '../icons';
import SceneArtwork from '../assets/SceneArtwork';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import steppingStone from '../../assets/stepping-stone.svg';
import InlineSvg, { parseSvg } from '../assets/InlineSvg';
import spreadFrameRaw from '../../assets/containers/book-spread-frame.svg?raw';

// The open hardcover on wide screens: binding (currentColor), two cream pages,
// spine shading and the ribbon, stretched to fit the spread with crisp lines.
const SPREAD_FRAME = parseSvg(spreadFrameRaw);

// The book is a physical object: cream paper and charcoal ink in BOTH themes
// (#1E2923 on #FFFDF8 ≈ 14.6:1). The hardcover colour never reaches the pages.
const PAPER = 'bg-[#FFFDF8]';
const INK = 'text-[#1E2923]';
const FADE_MS = 200; // old page fades out, then the new one fades in — no movement

// Every word gets the same box and weight, lit or not, so the stone never shifts the line.
const WORD_BASE =
  'relative mx-0.5 inline-flex items-center justify-center rounded-xl px-1.5 py-0.5 transition-transform duration-200 ease-out motion-reduce:transform-none';

const navButton =
  'flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#2B6E38] bg-white text-[#2B6E38] shadow-sm transition-colors duration-200 hover:bg-[#E5F1DF] disabled:cursor-not-allowed disabled:border-[#D3DDD1] disabled:bg-[#EDF2EC] disabled:text-[#7A8B7E] disabled:shadow-none';

/**
 * An open hardcover storybook: the cover colour is only the outer frame; inside
 * are two permanent cream pages with a spine shadow — picture left, words right.
 *
 * Turning a page is a gentle crossfade: the current scene fades out, then the
 * next fades in, with no movement — picture and words stay anchored in place. Only one
 * scene is ever on the pages, so text never overlaps. (Opening a book from the
 * shelf is handled by BookOpenTransition.) Reduced motion: pages simply swap.
 */
export default function StorybookCard({
  scenes,
  sceneWords,
  sceneIndex,
  activeWord,
  illustrations = {},
  pages = {},
  pagesLoading = false,
  htmlLang = 'en',
  binding,
  onPrev,
  onNext,
  onWordTap = null,
}) {
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [shown, setShown] = useState(sceneIndex);
  const [phase, setPhase] = useState(null); // 'out' | 'in'

  useEffect(() => {
    if (sceneIndex === shown) return undefined;
    if (reduceMotion) {
      setShown(sceneIndex);
      return undefined;
    }
    setPhase('out');
    const timer = setTimeout(() => {
      setShown(sceneIndex);
      setPhase('in');
    }, FADE_MS);
    return () => clearTimeout(timer);
  }, [sceneIndex, shown, reduceMotion]);

  const count = scenes.length;
  const scene = scenes[shown];
  const words = sceneWords[shown];
  const artwork = illustrations[scene.id];
  const caption = artwork?.caption?.trim();
  const isSettled = shown === sceneIndex && phase !== 'out';
  const highlight = isSettled ? activeWord : -1;
  const motion = phase === 'out' ? 'animate-page-fade-out' : phase === 'in' ? 'animate-page-fade-in' : '';

  return (
    <section
      aria-label={`Page ${sceneIndex + 1} of ${count}`}
      className="relative rounded-3xl bg-[var(--binding)] p-2.5 shadow-md md:bg-transparent md:p-[1.875%] md:shadow-none"
      style={{ '--binding': binding }}
    >
      {/* side-by-side pages: book-spread-frame.svg draws the binding and paper */}
      <InlineSvg
        svg={SPREAD_FRAME}
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 hidden h-full w-full drop-shadow-md md:block [&_*]:[vector-effect:non-scaling-stroke]"
        style={{ color: binding }}
      />

      {/* stacked pages on phones keep the plain cream paper */}
      <div className={`relative grid overflow-hidden rounded-2xl md:grid-cols-2 md:bg-transparent ${PAPER} ${INK}`}>
        {/* ── left page: the picture ── */}
        <div className="flex flex-col gap-4 p-5 sm:p-7 md:pr-9">
          <div key={`pic-${shown}`} className={motion}>
            <div className="rounded-xl border border-[#E9DFC9] bg-white p-2 shadow-sm">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg">
                <SceneArtwork
                  sceneId={scene.id}
                  index={shown}
                  title={scene.title}
                  customDrawingData={artwork}
                  pageUrl={pages[scene.id] ?? null}
                  isLoading={pagesLoading}
                />
              </div>
            </div>
          </div>
          <div className="mt-auto flex items-center justify-between gap-3">
            <button type="button" onClick={onPrev} disabled={sceneIndex === 0} aria-label="Previous page" className={navButton}>
              <ArrowLeftIcon aria-hidden="true" className="h-6 w-6" strokeWidth={2.5} />
            </button>
            <span className="rounded-full bg-[#E5F1DF] px-4 py-1 text-base font-semibold tabular-nums text-[#1E2923]">
              Scene {sceneIndex + 1} of {count}
            </span>
            <span className="w-[52px]" />
          </div>
        </div>

        {/* fold line between stacked pages on phones */}
        <span aria-hidden="true" className="mx-5 h-px bg-gradient-to-r from-transparent via-[#1E2923]/20 to-transparent md:hidden" />

        {/* ── right page: the words ── */}
        <div className="relative flex flex-col gap-5 p-5 pt-14 sm:p-7 sm:pt-14 md:pl-9">
          {/* ribbon bookmark for stacked pages (the spread frame has its own) */}
          <svg aria-hidden="true" viewBox="0 0 20 44" className="absolute right-6 top-0 h-10 w-5 md:hidden">
            <path d="M1 0 H19 V42 L10 34 L1 42 Z" fill="#FCE89B" stroke="#2B6E38" strokeWidth="2" strokeLinejoin="round" />
          </svg>

          <div key={`words-${shown}`} className={`flex flex-col gap-5 ${motion}`}>
            <p lang={htmlLang} className="text-2xl font-medium leading-relaxed sm:text-[1.75rem]">
              {words.map((word, i) => {
                const isActive = i === highlight;
                const Word = onWordTap ? 'button' : 'span';
                return (
                  <span key={`${word}-${i}`}>
                    <Word
                      {...(onWordTap && {
                        type: 'button',
                        onClick: () => isSettled && onWordTap(i),
                        'aria-current': isActive ? 'true' : undefined,
                      })}
                      className={`${WORD_BASE} ${onWordTap ? 'cursor-pointer' : ''} ${
                        isActive ? '-translate-y-0.5 scale-[1.05] text-[#1E2923] dark:text-[#FFFDF8]' : ''
                      }`}
                    >
                      {/* Pagong's glowing stepping stone under the spoken word */}
                      {isActive && (
                        <img
                          src={steppingStone}
                          alt=""
                          aria-hidden="true"
                          draggable="false"
                          className="stepping-stone pointer-events-none absolute inset-0 z-0 h-full w-full"
                        />
                      )}
                      <span className="relative z-10">{word}</span>
                    </Word>
                    {i < words.length - 1 && ' '}
                  </span>
                );
              })}
            </p>
            {caption && (
              <p className="rounded-2xl border border-[#E9DFC9] bg-[#FAF6EE] px-5 py-4 text-xl leading-relaxed">
                <span className="block text-base font-semibold text-[#2B6E38]">In my own words</span>
                {caption}
              </p>
            )}
          </div>

          <div className="mt-auto flex justify-end">
            <button type="button" onClick={onNext} disabled={sceneIndex === count - 1} aria-label="Next page" className={navButton}>
              <ArrowRightIcon aria-hidden="true" className="h-6 w-6" strokeWidth={2.5} />
            </button>
          </div>
        </div>

      </div>
    </section>
  );
}
