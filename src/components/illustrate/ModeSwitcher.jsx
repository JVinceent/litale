import { ILLUSTRATE_MODES } from '../../constants/illustrate';

/**
 * Compact, tactile segmented bar on top of the whiteboard. The active mode is
 * solid forest with white text; the rest are white with a soft green border.
 */
export default function ModeSwitcher({ selectedMode, onSelectMode }) {
  return (
    <div
      role="radiogroup"
      aria-label="Ways to join the story"
      className="mx-auto flex w-full max-w-3xl flex-wrap justify-center gap-2 rounded-[2rem] border border-litale-line bg-litale-card p-2 shadow-sm sm:w-auto sm:flex-nowrap sm:rounded-full"
    >
      {ILLUSTRATE_MODES.map(({ id, label, icon: Icon }) => {
        const isActive = id === selectedMode;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => onSelectMode(id)}
            className={`inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-lg font-semibold transition-colors duration-200 sm:flex-none ${
              isActive
                ? 'border border-litale-forest bg-litale-forest text-litale-on-forest shadow-sm'
                : 'border border-litale-line bg-litale-card text-litale-ink hover:border-litale-forest hover:bg-litale-mint'
            }`}
          >
            <Icon aria-hidden="true" className="h-5 w-5 shrink-0" strokeWidth={2.25} />
            {label}
          </button>
        );
      })}
    </div>
  );
}
