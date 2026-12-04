/**
 * HCI button hierarchy — one `primary` per view marks the most likely next step.
 *
 *  primary    solid forest, white bold text, pressable darker bottom lip (the next action)
 *  stop       solid terracotta with a lip — the primary action while recording ("Stop & Save")
 *  secondary  white fill, 2px forest border with a grounded bottom edge (Edit, Back, Cancel…)
 *  tertiary   mint fill, 1px mint border — subtle, never blends into the page
 *  idea       cream chip with a dark-gold border (suggestions)
 *
 * A disabled button always uses the same muted grey-green look, whatever its
 * variant, so "not available yet" reads the same everywhere. Pass `busy` for a
 * button that is temporarily locked while saving — it keeps its own colours.
 */
const VARIANTS = {
  primary:
    'bg-litale-forest text-litale-on-forest font-bold border-2 border-b-4 border-litale-forest border-b-litale-forest-lip shadow-sm hover:bg-litale-forest-hover hover:border-litale-forest-hover hover:border-b-litale-forest-lip active:translate-y-0.5 active:border-b-2',
  stop: 'bg-litale-stop text-litale-on-forest font-bold border-2 border-b-4 border-litale-stop border-b-litale-stop-lip shadow-sm hover:bg-litale-stop-hover hover:border-litale-stop-hover hover:border-b-litale-stop-lip active:translate-y-0.5 active:border-b-2',
  secondary:
    'bg-litale-card text-litale-forest font-semibold border-2 border-b-4 border-litale-forest hover:bg-litale-mint active:translate-y-0.5 active:border-b-2',
  tertiary:
    'bg-litale-mint text-litale-mint-ink font-semibold border border-litale-mint-line hover:bg-litale-mint-hover',
  idea: 'bg-litale-cream text-litale-cream-ink font-semibold border border-litale-cream-line hover:bg-litale-butter',
};

const DISABLED =
  'bg-litale-disabled text-litale-disabled-ink font-semibold border border-litale-disabled-line cursor-not-allowed';

const SIZES = {
  // Oversized touch targets: 64px, 56px and 48px tall.
  lg: 'min-h-[64px] px-8 text-lg',
  md: 'min-h-[56px] px-6 text-lg',
  sm: 'min-h-[48px] px-5 text-base',
};

/**
 * Rounded pill button with large hit area.
 * Pass `icon` as a Lucide component to show it before the label.
 */
export default function PillButton({
  variant = 'primary',
  size = 'lg',
  icon: Icon,
  iconPosition = 'start',
  className = '',
  children,
  type = 'button',
  disabled = false,
  busy = false,
  ...rest
}) {
  const iconSize = size === 'sm' ? 'h-5 w-5' : 'h-6 w-6';
  const iconEl = Icon ? <Icon aria-hidden="true" className={`${iconSize} shrink-0`} strokeWidth={2.25} /> : null;
  const look = disabled && !busy ? DISABLED : `${VARIANTS[variant]} ${busy ? 'cursor-wait opacity-90' : ''}`;

  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`inline-flex items-center justify-center gap-3 rounded-full leading-tight transition-all duration-150 ${look} ${SIZES[size]} ${className}`}
      {...rest}
    >
      {iconPosition === 'start' && iconEl}
      <span>{children}</span>
      {iconPosition === 'end' && iconEl}
    </button>
  );
}
