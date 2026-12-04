import { CheckIcon, GlobeIcon } from '../icons';
import { getLanguage } from '../../constants/languages';

const SIZES = {
  lg: { button: 'min-h-[56px] px-6 text-lg', icon: 'h-6 w-6' },
  md: { button: 'min-h-[48px] px-5 text-base', icon: 'h-5 w-5' },
};

/**
 * Segmented English | Tagalog switch. The active language is solid forest with
 * white text AND a check mark, so the choice never relies on colour alone.
 */
export default function LanguageToggle({ value, onChange, options = ['en', 'tl'], label = 'Story language', size = 'md', className = '' }) {
  const s = SIZES[size];

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <GlobeIcon aria-hidden="true" className={`${s.icon} shrink-0 text-litale-forest`} strokeWidth={2.25} />
      <div
        role="radiogroup"
        aria-label={label}
        className="inline-flex gap-1 rounded-full border-[1.5px] border-litale-forest bg-litale-card p-1"
      >
        {options.map((id) => {
          const isActive = id === value;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={isActive}
              onClick={() => onChange(id)}
              className={`inline-flex items-center gap-2 rounded-full font-semibold transition-colors duration-200 ${s.button} ${
                isActive
                  ? 'bg-litale-forest text-litale-on-forest shadow-sm'
                  : 'bg-litale-card text-litale-forest hover:bg-litale-mint'
              }`}
            >
              {isActive && <CheckIcon aria-hidden="true" className="h-5 w-5 shrink-0" strokeWidth={3} />}
              {getLanguage(id).label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
