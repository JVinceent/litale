import { useState } from 'react';
import { Copy } from 'lucide-react';
import { ArrowLeftIcon, ArrowRightIcon, BookIcon, CheckIcon, MicIcon, PaletteIcon, PencilIcon, SparkleIcon } from '../icons';
import Card from '../ui/Card';
import PillButton from '../ui/PillButton';

const TUTORIAL_SLIDES = [
  {
    id: 'record',
    badge: 'Step 1 of 4',
    title: 'Record a family story',
    description:
      'Press the microphone and tell a memory in English or Tagalog, or upload an existing voice recording. No need to type — Litale turns your voice into scenes automatically.',
    tip: 'Tip: Pick a story prompt card if you want an easy starting idea.',
    icon: MicIcon,
  },
  {
    id: 'review',
    badge: 'Step 2 of 4',
    title: 'Review words & generate coloring pages',
    description:
      'Read through the scenes Litale prepared, tweak any names or details, and choose who appears in each scene. Once approved, Litale draws clean black-and-white coloring pages.',
    tip: 'Tip: Use "Ask" on any scene if you want to adjust what appears in the picture.',
    icon: PencilIcon,
  },
  {
    id: 'illustrate',
    badge: 'Step 3 of 4',
    title: 'Color every page together',
    description:
      'Tap areas to fill them with warm colors or draw freely with the crayon tool. Everything auto-saves as you color so you can pause and come back anytime.',
    tip: 'Tip: Great for elders and kids to color side by side on a tablet or laptop.',
    icon: PaletteIcon,
  },
  {
    id: 'read',
    badge: 'Step 4 of 4',
    title: 'Read aloud & grow your Family Story Tree',
    description:
      'Open your finished storybook to read page by page with voice narration, customize the cover, and revisit every saved tale in your shared Family Story Tree.',
    tip: 'Tip: Anyone in your family with your invite code can read and add new tales.',
    icon: BookIcon,
  },
];

/**
 * Interactive step-by-step tutorial shown after creating an account & family (or replayed anytime).
 * Keep slides data-driven so the frontend team can easily restyle or add mascot artwork.
 */
export default function TutorialWalkthrough({
  family = null,
  memberName = '',
  onFinish,
  onSkip = null,
}) {
  const slides = family
    ? [
        {
          id: 'welcome',
          badge: 'Welcome to Litale',
          title: `Welcome to ${family.name}!`,
          description: memberName
            ? `You're all set as ${memberName}. Let's take a quick 30-second tour of how your family turns spoken memories into illustrated storybooks.`
            : "You're all set! Let's take a quick 30-second tour of how your family turns spoken memories into illustrated storybooks.",
          tip: family.inviteCode
            ? 'Share your family invite code below anytime so relatives can join.'
            : null,
          icon: SparkleIcon,
          inviteCode: family.inviteCode || null,
        },
        ...TUTORIAL_SLIDES,
      ]
    : TUTORIAL_SLIDES;

  const [index, setIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  const slide = slides[index];
  const Icon = slide.icon;
  const isFirst = index === 0;
  const isLast = index === slides.length - 1;

  const handleCopyCode = async () => {
    if (!slide.inviteCode) return;
    try {
      await navigator.clipboard?.writeText?.(slide.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // User can still copy directly from the displayed code.
    }
  };

  return (
    <div className="mx-auto max-w-xl py-6 sm:py-10">
      <Card>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-2 rounded-full bg-litale-mint px-4 py-1.5 text-sm font-bold text-litale-forest">
            <Icon aria-hidden="true" className="h-4 w-4" strokeWidth={2.5} />
            {slide.badge}
          </span>

          {!isLast && (
            <button
              type="button"
              onClick={() => (onSkip ? onSkip() : onFinish({ startRecording: false }))}
              className="rounded-lg px-2 py-1 text-base font-semibold text-litale-muted underline-offset-4 hover:text-litale-ink hover:underline"
            >
              Skip tour
            </button>
          )}
        </div>

        {/* Step progress indicator */}
        <ol aria-label="Tutorial progress" className="mt-5 flex items-center gap-2">
          {slides.map((item, i) => (
            <li key={item.id} className="flex-1">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Go to slide ${i + 1}: ${item.title}`}
                aria-current={i === index ? 'step' : undefined}
                className={`block h-2.5 w-full rounded-full transition-colors ${
                  i <= index ? 'bg-litale-forest' : 'bg-litale-line/60 hover:bg-litale-line'
                }`}
              />
            </li>
          ))}
        </ol>

        <div className="mt-6">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-litale-mint text-litale-forest">
            <Icon aria-hidden="true" className="h-7 w-7" strokeWidth={2.25} />
          </div>

          <h1 className="text-2xl font-bold text-litale-ink sm:text-3xl">{slide.title}</h1>
          <p className="mt-3 text-lg leading-relaxed text-litale-muted">{slide.description}</p>

          {slide.inviteCode && (
            <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-litale-forest/40 bg-litale-mint/50 px-5 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-litale-muted">
                  Family Invite Code
                </p>
                <p className="mt-0.5 font-mono text-3xl font-bold tracking-[0.2em] text-litale-forest">
                  {slide.inviteCode}
                </p>
              </div>
              <PillButton
                type="button"
                variant="secondary"
                size="sm"
                icon={copied ? CheckIcon : Copy}
                onClick={handleCopyCode}
              >
                {copied ? 'Copied!' : 'Copy'}
              </PillButton>
            </div>
          )}

          {slide.tip && (
            <p className="mt-5 rounded-2xl border border-litale-cream-line bg-litale-cream px-4 py-3 text-base font-medium text-litale-cream-ink">
              {slide.tip}
            </p>
          )}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          {!isFirst ? (
            <PillButton
              type="button"
              variant="secondary"
              size="sm"
              icon={ArrowLeftIcon}
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
            >
              Back
            </PillButton>
          ) : (
            <span />
          )}

          {!isLast ? (
            <PillButton
              type="button"
              variant="primary"
              size="md"
              icon={ArrowRightIcon}
              iconPosition="end"
              onClick={() => setIndex((i) => Math.min(slides.length - 1, i + 1))}
            >
              Next
            </PillButton>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <PillButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onFinish({ startRecording: false })}
              >
                Go to Home
              </PillButton>
              <PillButton
                type="button"
                variant="primary"
                size="md"
                icon={MicIcon}
                onClick={() => onFinish({ startRecording: true })}
              >
                Start Your First Tale
              </PillButton>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
