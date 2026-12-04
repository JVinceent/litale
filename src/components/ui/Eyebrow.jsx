/**
 * Small label above a heading (e.g. "Step 1 · Record"). Sentence case with
 * natural letter spacing, so early readers and grandparents see real word shapes.
 */
export default function Eyebrow({ children, className = '' }) {
  return (
    <p
      className={`text-base font-semibold tracking-normal text-litale-forest-muted ${className}`}
    >
      {children}
    </p>
  );
}
