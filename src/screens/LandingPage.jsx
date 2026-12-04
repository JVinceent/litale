import { ArrowRightIcon, BookIcon, GlobeIcon, MicIcon, PaletteIcon } from '../components/icons';
import PillButton from '../components/ui/PillButton';
import MascotCard from '../components/mascot/MascotCard';

const HOW_IT_WORKS = [
  {
    number: 1,
    title: 'Record',
    icon: MicIcon,
    text: 'Lola tells a memory in her own voice while Pagong listens.',
  },
  {
    number: 2,
    title: 'Review & Translate',
    icon: GlobeIcon,
    text: 'Check her words and the simple story, in English and Tagalog.',
  },
  {
    number: 3,
    title: 'Illustrate',
    icon: PaletteIcon,
    text: 'Kids color, draw, or add their own words to each scene.',
  },
  {
    number: 4,
    title: 'Read Together',
    icon: BookIcon,
    text: 'Read the finished book aloud, word by word, in Lola’s voice.',
  },
];

/**
 * LANDING — the calm front door before the 4-step workspace.
 *
 * Props
 *  - onStartRecording(): go straight to Step 1 · Record
 *  - onOpenStoryTree(): go straight to Step 4 · Read and the Family Story Tree
 */
export default function LandingPage({ onStartRecording, onOpenStoryTree }) {
  return (
    <div className="flex flex-col gap-12 lg:gap-16">
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section
        aria-labelledby="landing-heading"
        className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-12"
      >
        <div>
          <h1 id="landing-heading" className="text-4xl font-bold leading-tight sm:text-5xl sm:leading-tight">
            Turning family stories into a child&apos;s first books.
          </h1>
          <p className="mt-5 max-w-2xl text-xl leading-relaxed text-litale-ink/80">
            Lola tells a memory in her own voice. Together, you turn it into an illustrated Grade 1–3 storybook.
          </p>

          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:flex-wrap">
            <PillButton variant="primary" icon={MicIcon} onClick={onStartRecording} className="sm:min-w-[280px]">
              Tell a Story (For Lola)
            </PillButton>
            <PillButton
              variant="secondary"
              icon={BookIcon}
              onClick={onOpenStoryTree}
              className="sm:min-w-[280px]"
            >
              Open Family Story Tree (For Kids)
            </PillButton>
          </div>
        </div>

        {/* Pagong's animation per mood is mapped in components/mascot/PagongMascot.jsx */}
        <MascotCard mood="welcome" message="Mabuhay! Ready to save a family story?" className="lg:mx-4" />
      </section>

      {/* ── How it works ─────────────────────────────────────── */}
      <section aria-labelledby="how-heading">
        <h2 id="how-heading" className="text-2xl font-bold sm:text-3xl">
          How it works
        </h2>
        <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS.map(({ number, title, icon: Icon, text }, index) => (
            <li
              key={number}
              className="relative flex flex-col gap-3 rounded-3xl border border-b-4 border-litale-card-line bg-litale-card p-6"
            >
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-litale-forest text-lg font-bold text-litale-on-forest"
                >
                  {number}
                </span>
                <Icon aria-hidden="true" className="h-7 w-7 text-litale-forest" strokeWidth={2} />
              </div>
              <h3 className="text-xl font-bold leading-snug">
                <span className="sr-only">Step {number}: </span>
                {title}
              </h3>
              <p className="text-base leading-relaxed text-litale-ink/80">{text}</p>

              {/* arrow into the next card (wide screens only) */}
              {index < HOW_IT_WORKS.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute -right-[18px] top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-litale-line bg-litale-butter text-litale-forest lg:flex"
                >
                  <ArrowRightIcon className="h-5 w-5" strokeWidth={2.5} />
                </span>
              )}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
