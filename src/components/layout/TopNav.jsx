import { Check, CircleHelp, LogIn, LogOut, Moon, Sun, TreeDeciduous } from 'lucide-react';
import { HOME, STEPS } from '../../constants/steps';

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
      className={`hidden h-0 w-5 border-t-[3px] sm:block lg:w-7 ${
        walked ? 'border-solid border-litale-forest' : 'border-dotted border-litale-line'
      }`}
    />
  );
}

function StepPill({ step, state, isFirst, onSelect }) {
  return (
    <li className="flex items-center sm:gap-2">
      {!isFirst && <Connector walked={state !== 'upcoming'} />}
      <button
        type="button"
        onClick={() => onSelect(step.id)}
        aria-current={state === 'active' ? 'step' : undefined}
        className={`inline-flex min-h-[52px] w-full items-center sm:w-auto justify-center gap-2 whitespace-nowrap rounded-full px-5 text-lg font-semibold transition-colors duration-200 sm:px-6 ${STEP_STYLES[state]}`}
      >
        {state === 'completed' && <Check aria-hidden="true" className="h-5 w-5 shrink-0" strokeWidth={3} />}
        <span className="sr-only">Step {step.number}: </span>
        {state !== 'completed' && <span aria-hidden="true">{step.number}.</span>}
        {step.label}
        <span className="sr-only">{STATE_SR[state]}</span>
      </button>
    </li>
  );
}

export default function TopNav({
  currentStep,
  onStepChange,
  onOpenStoryTree,
  theme,
  onToggleTheme,
  authUser = null,
  isSignedIn = false,
  onOpenAuth = null,
  onSignOut = null,
  onOpenTutorial = null,
}) {
  const isDark = theme === 'dark';
  // -1 on the landing page, so every step shows as upcoming.
  const currentIndex = STEPS.findIndex((step) => step.id === currentStep);

  return (
    <header className="border-b border-litale-card-line bg-litale-bg/70 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-4 px-5 py-5 sm:px-8">
        {/* Wordmark — back to the landing page */}
        <button
          type="button"
          onClick={() => onStepChange(HOME)}
          aria-label="Litale home"
          className="rounded-lg text-3xl font-bold tracking-tight text-litale-ink"
        >
          Litale
        </button>

        {/* Stepper — sits in the centre on wide screens, its own row on small ones */}
        <nav aria-label="Story steps" className="order-3 w-full xl:order-none xl:w-auto">
          <ol className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-center sm:gap-2">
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

        <div className="flex items-center gap-3">
          {/* Quick tutorial / how-it-works tour */}
          {onOpenTutorial && (
            <button
              type="button"
              onClick={onOpenTutorial}
              aria-label="How Litale works"
              title="How Litale works (tutorial)"
              className="flex h-[52px] w-[52px] items-center justify-center rounded-full border-[1.5px] border-litale-forest bg-litale-card text-litale-forest transition-colors duration-200 hover:bg-litale-mint"
            >
              <CircleHelp aria-hidden="true" className="h-6 w-6" strokeWidth={2.25} />
            </button>
          )}

          {/* Light / dark switch */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-pressed={isDark}
            aria-label="Dark mode"
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-[52px] w-[52px] items-center justify-center rounded-full border-[1.5px] border-litale-forest bg-litale-card text-litale-forest transition-colors duration-200 hover:bg-litale-mint"
          >
            {isDark ? (
              <Sun aria-hidden="true" className="h-6 w-6" strokeWidth={2.25} />
            ) : (
              <Moon aria-hidden="true" className="h-6 w-6" strokeWidth={2.25} />
            )}
          </button>

          {/* Story archive shortcut */}
          <button
            type="button"
            onClick={onOpenStoryTree}
            className="inline-flex min-h-[52px] items-center gap-2 rounded-full border-[1.5px] border-litale-forest bg-litale-card px-5 text-lg font-semibold text-litale-forest transition-colors duration-200 hover:bg-litale-mint"
          >
            <TreeDeciduous aria-hidden="true" className="h-6 w-6" strokeWidth={2.25} />
            <span>Family Story Tree</span>
          </button>

          {/* Account action: Sign out when signed in, or Sign in when browsing in dev/guest mode */}
          {isSignedIn && onSignOut ? (
            <button
              type="button"
              onClick={onSignOut}
              title={authUser?.email ? `Signed in as ${authUser.email}` : 'Sign out'}
              className="inline-flex min-h-[52px] items-center gap-2 rounded-full border-[1.5px] border-litale-line bg-litale-card px-4 text-base font-semibold text-litale-ink transition-colors duration-200 hover:border-litale-forest hover:bg-litale-mint"
            >
              <LogOut aria-hidden="true" className="h-5 w-5 shrink-0" strokeWidth={2.25} />
              <span>Sign out</span>
            </button>
          ) : onOpenAuth ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex min-h-[52px] items-center gap-2 rounded-full border-[1.5px] border-litale-line bg-litale-card px-4 text-base font-semibold text-litale-ink transition-colors duration-200 hover:border-litale-forest hover:bg-litale-mint"
            >
              <LogIn aria-hidden="true" className="h-5 w-5 shrink-0" strokeWidth={2.25} />
              <span>Sign in</span>
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
