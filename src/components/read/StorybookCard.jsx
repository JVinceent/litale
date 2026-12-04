import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import SceneArtwork from '../assets/SceneArtwork';
import { useMediaQuery } from '../../hooks/useMediaQuery';

// The book is a physical object: cream paper and charcoal ink in BOTH themes
// (#1E2923 on #FFFDF8 ≈ 14.6:1). The hardcover colour never reaches the pages.
const PAPER = 'bg-[#FFFDF8]';
const INK = 'text-[#1E2923]';
const FADE_MS = 200; // old page fades out, then the new one fades in — no movement

const navButton =
  'flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#2B6E38] bg-white text-[#2B6E38] shadow-sm transition-colors duration-200 hover:bg-[#E5F1DF] disabled:cursor-not-allowed disabled:border-[#D3DDD1] disabled:bg-[#EDF2EC] disabled:text-[#7A8B7E] disabled:shadow-none';

/**
 * An open hardcover storybook: the cover colour is only the outer frame; inside
 * are two permanent cream pages with a spine shadow — picture left, words right.
 *
 * Turning a page is a gentle crossfade: the current scene fades out, then the
 * next fades in, with no movement — picture and words stay anchored in place. Only one
 * scene is ever on the pages, so text never overlaps. A book picked from the
 * shelf scales in softly (`isOpening`). Reduced motion: pages simply swap.
 */
export default function StorybookCard({
  scenes,
  sceneWords,
  sceneIndex,
  activeWord,
  illustrations = {},
  pages = {},
  htmlLang = 'en',
  binding,
  isOpening = false,
  onPrev,
  onNext,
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
      className={`rounded-3xl p-2.5 shadow-md ${isOpening && !reduceMotion ? 'animate-book-in' : ''}`}
      style={{ backgroundColor: binding }}
    >
      <div className={`relative grid overflow-hidden rounded-2xl md:grid-cols-2 ${PAPER} ${INK}`}>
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
                />
              </div>
            </div>
          </div>
          <div className="mt-auto flex items-center justify-between gap-3">
            <button type="button" onClick={onPrev} disabled={sceneIndex === 0} aria-label="Previous page" className={navButton}>
              <ArrowLeft aria-hidden="true" className="h-6 w-6" strokeWidth={2.5} />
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
          {/* ribbon bookmark tucked in the top-right corner, above the text */}
          <svg aria-hidden="true" viewBox="0 0 20 44" className="absolute right-6 top-0 h-10 w-5">
            <path d="M1 0 H19 V42 L10 34 L1 42 Z" fill="#FCE89B" stroke="#2B6E38" strokeWidth="2" strokeLinejoin="round" />
          </svg>

          <div key={`words-${shown}`} className={`flex flex-col gap-5 ${motion}`}>
            <p lang={htmlLang} className="text-2xl font-medium leading-relaxed sm:text-[1.75rem]">
              {words.map((word, i) => (
                <span key={`${word}-${i}`}>
                  <span
                    className={`rounded-lg transition-[background-color,box-shadow] duration-150 ${
                      i === highlight ? 'bg-[#FCE89B] shadow-[0_0_0_5px_#FCE89B]' : ''
                    }`}
                  >
                    {word}
                  </span>
                  {i < words.length - 1 && ' '}
                </span>
              ))}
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
              <ArrowRight aria-hidden="true" className="h-6 w-6" strokeWidth={2.5} />
            </button>
          </div>
        </div>

        {/* spine shadow down the exact middle */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-4 -translate-x-1/2 bg-gradient-to-r from-transparent via-[#1E2923]/10 to-transparent md:block"
        />
      </div>
    </section>
  );
}
