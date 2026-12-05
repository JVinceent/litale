import { CircleHelp, LogIn, LogOut, Moon, Sun } from 'lucide-react';
import { CheckIcon, TreeIcon } from '../icons';
import { HOME, STEPS } from '../../constants/steps';
import SceneryPicker from './SceneryPicker';

const STEP_STYLES = {
  // Where you are: solid forest + "1. Record"
  active: 'border-[1.5px] border-litale-forest bg-litale-forest font-bold text-litale-on-forest shadow-sm',
  // Done: mint + forest border + check mark
  completed: 'border-[1.5px] border-litale-forest bg-litale-mint text-litale-forest hover:bg-litale-mint-hover',
  // Still ahead: white with a soft border so it stays legible on the page bg
  upcoming: 'border-[1.5px] border-litale-line bg-litale-card text-litale-upcoming-ink hover:border-litale-forest hover:bg-litale-mint',
};

const STATE_SR = { active: ' (current step)', completed: ' (done)', upcoming: '' };

// Dotted path between milestones — solid green once you've walked it.
function Connector({ walked }) {
  return (
    <span
      aria-hidden="true"
      className={`hidden h-0 w-4 border-t-[3px] sm:block lg:w-5 ${
        walked ? 'border-solid border-litale-forest' : 'border-dotted border-litale-line'
      }`}
    />
  );
}

function StepPill({ step, state, isFirst, onSelect }) {
  return (
    <li className="flex items-center sm:gap-1.5 xl:gap-2">
      {!isFirst && <Connector walked={state !== 'upcoming'} />}
      <button
        type="button"
        onClick={() => onSelect(step.id)}
        aria-current={state === 'active' ? 'step' : undefined}
        className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-base font-semibold transition-colors duration-200 sm:w-auto ${STEP_STYLES[state]}`}
      >
        {state === 'completed' && <CheckIcon aria-hidden="true" className="h-4 w-4 shrink-0" strokeWidth={3} />}
        <span className="sr-only">Step {step.number}: </span>
        {state !== 'completed' && <span aria-hidden="true">{step.number}.</span>}
        {step.label}
        <span className="sr-only">{STATE_SR[state]}</span>
      </button>
    </li>
  );
}

function Stepper({ currentIndex, onStepChange, className = '' }) {
  return (
    <nav aria-label="Story steps" className={className}>
      <ol className="grid grid-cols-2 gap-2 whitespace-nowrap sm:flex sm:items-center sm:justify-center sm:gap-1.5 xl:gap-2">
        {STEPS.map((step, index) => (
          <StepPill
            key={step.id}
            step={step}
            state={index === currentIndex ? 'active' : index < currentIndex ? 'completed' : 'upcoming'}
            isFirst={index === 0}
            onSelect={onStepChange}
          />
        ))}
      </ol>
    </nav>
  );
}

const ICON_BUTTON =
  'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-litale-forest bg-litale-card text-litale-forest transition-colors duration-200 hover:bg-litale-mint';

// Far-right account action: Honey Yellow pill with charcoal ink so it outranks the outlined buttons.
// On phones its words are screen-reader only, so the header row still fits.
const ACCOUNT_BUTTON =
  'inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border-2 border-[#1E2923] bg-[#FCE89B] px-3 py-2.5 sm:px-5 text-base font-bold text-[#1E2923] shadow-sm transition hover:-translate-y-0.5 hover:brightness-95 dark:border-[#FCE89B] dark:bg-[#5C501E] dark:text-[#FFFDF8]';

export default function TopNav({
  currentStep,
  onStepChange,
  onOpenStoryTree,
  theme,
  onToggleTheme,
  scenery = 'meadow',
  onSceneryChange = null,
  authUser = null,
  isSignedIn = false,
  onOpenAuth = null,
  onSignOut = null,
  onOpenTutorial = null,
}) {
  const isDark = theme === 'dark';
  // -1 on the landing page.
  const currentIndex = STEPS.findIndex((step) => step.id === currentStep);
  // The landing page already shows the four steps in "How it works", so the stepper waits for Steps 1–4.
  const showStepper = currentIndex !== -1;

  return (
    <header className="relative z-30 border-b border-litale-card-line bg-litale-bg/70 backdrop-blur-sm">
      {/* relative z-30: the blur makes the header its own stacking context, so it must sit above
          the page content for the scenery menu to open over it. Dialogs and toasts are z-40+. */}
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-8">
        <div className="flex flex-nowrap items-center justify-between gap-3 whitespace-nowrap sm:gap-4 xl:gap-6">
          {/* Wordmark — back to the landing page */}
          <button
            type="button"
            onClick={() => onStepChange(HOME)}
            aria-label="Litale home"
            className="shrink-0 rounded-lg text-3xl font-bold tracking-tight text-litale-ink"
          >
            Litale
          </button>

          {/* Stepper in the centre on wide screens, on every screen (all upcoming on the landing page) */}
          {showStepper && (
            <Stepper currentIndex={currentIndex} onStepChange={onStepChange} className="hidden xl:block" />
          )}

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Quick tutorial / how-it-works tour */}
            {onOpenTutorial && (
              <button
                type="button"
                onClick={onOpenTutorial}
                aria-label="How Litale works"
                title="How Litale works (tutorial)"
                className={ICON_BUTTON}
              >
                <CircleHelp aria-hidden="true" className="h-5 w-5" strokeWidth={2.25} />
              </button>
            )}

            {/* Scenery picker, beside the theme switch. Its label only shows where the row has room
                (at xl the step pills share this row, so it stays icon-only there). */}
            {onSceneryChange && (
              <SceneryPicker
                value={scenery}
                onChange={onSceneryChange}
                labelClassName={showStepper ? 'hidden lg:inline xl:hidden' : 'hidden lg:inline'}
              />
            )}

            {/* Light / dark switch */}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-pressed={isDark}
              aria-label="Dark mode"
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className={ICON_BUTTON}
            >
              {isDark ? (
                <Sun aria-hidden="true" className="h-5 w-5" strokeWidth={2.25} />
              ) : (
                <Moon aria-hidden="true" className="h-5 w-5" strokeWidth={2.25} />
              )}
            </button>

            {/* Story archive shortcut */}
            <button
              type="button"
              onClick={onOpenStoryTree}
              aria-label="Family Story Tree"
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[#1E2923]/30 bg-litale-card px-3 py-2 sm:px-4 text-base font-semibold text-litale-forest transition-colors duration-200 hover:bg-litale-mint dark:border-litale-line"
            >
              <TreeIcon aria-hidden="true" className="h-5 w-5 shrink-0" strokeWidth={2.25} />
              <span className="hidden sm:inline">Family Story Tree</span>
            </button>

            {/* Account action (far right): Sign out when signed in, or Sign in when browsing in dev/guest mode */}
            {isSignedIn && onSignOut ? (
              <button
                type="button"
                onClick={onSignOut}
                title={authUser?.email ? `Signed in as ${authUser.email}` : 'Sign out'}
                className={ACCOUNT_BUTTON}
              >
                <LogOut aria-hidden="true" className="h-5 w-5 shrink-0" strokeWidth={2.5} />
                <span className="sr-only sm:not-sr-only">Sign out</span>
              </button>
            ) : onOpenAuth ? (
              <button type="button" onClick={onOpenAuth} className={ACCOUNT_BUTTON}>
                <LogIn aria-hidden="true" className="h-5 w-5 shrink-0" strokeWidth={2.5} />
                <span className="sr-only sm:not-sr-only">Sign in</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Below xl there isn't room for everything on one line, so the stepper gets its own row */}
        {showStepper && (
          <Stepper currentIndex={currentIndex} onStepChange={onStepChange} className="mt-4 xl:hidden" />
        )}
      </div>
    </header>
  );
}
