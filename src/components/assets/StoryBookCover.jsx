import { Pencil } from 'lucide-react';

// Book geometry (SVG units): a 120 × 160 cover. Its flat bottom edge is the
// bottom of the component, so the book rests flush on a shelf ledge.
const W = 120;
const COVER_H = 160;

/**
 * ─── BASE LAYER: the physical book ─────────────────────────────────────────
 * DROP-IN SLOT for a custom Illustrator / Figma book template:
 *   1. Export your book as an SVG with viewBox="0 0 120 160" (the cover,
 *      flat along the bottom) — keep that viewBox so the overlay below still
 *      lines up.
 *   2. Paste its shapes in place of the <path>/<g> elements here.
 *   3. On the cover shape, use fill={coverColor} so each book keeps its own
 *      colour. Leave the title / artwork to the overlay layer.
 */
function BookFrame({ coverColor, frameColor, frameWidth = 1.5 }) {
  return (
    <svg
      viewBox={`0 0 ${W} ${COVER_H}`}
      aria-hidden="true"
      className="absolute inset-0 h-full w-full overflow-visible"
    >
      {/* the cover — rounded on the opening side, nearly square at the spine */}
      <path
        d={`M2 0 H110 Q120 0 120 10 V${COVER_H - 10} Q120 ${COVER_H} 110 ${COVER_H} H2 Q0 ${COVER_H} 0 ${COVER_H - 2} V2 Q0 0 2 0 Z`}
        fill={coverColor}
        stroke={frameColor}
        strokeWidth={frameWidth}
        vectorEffect="non-scaling-stroke"
      />

      {/* spine band + crease highlight */}
      <path d={`M2 0 H12 V${COVER_H} H2 Q0 ${COVER_H} 0 ${COVER_H - 2} V2 Q0 0 2 0 Z`} fill="#1E2923" fillOpacity="0.15" />
      <line x1="12.5" x2="12.5" y1="1" y2={COVER_H - 1} stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/**
 * A standing picture book: base frame layer + overlay content layer.
 *
 * Props
 *  - title, author ("Lola"), coverColor, textColor
 *  - illustration: element for the cover thumbnail (e.g. the child's Scene 1 art)
 *  - isSelected: lifted, green outline + soft golden aura, "Now Reading" pill above
 *  - onSelect(): makes the book a button (omit for a static preview)
 *  - onEditTitle(): shows a pencil to rename the book
 *  - optional: frameColor, sticker (element), badge (element), ariaLabel, className
 */
export default function StoryBookCover({
  title,
  author = 'Lola',
  coverColor = '#F7E7CE',
  textColor = '#1E2923',
  illustration,
  isSelected = false,
  onSelect,
  onEditTitle,
  frameColor = '#B8A992',
  sticker,
  badge,
  ariaLabel,
  className = '',
}) {
  const Tag = onSelect ? 'button' : 'div';
  const interactive = Boolean(onSelect);

  return (
    <div className={`group relative ${className}`}>
      {/* floating "Now Reading" pill, centred above the book */}
      {isSelected && (
        <span className="pointer-events-none absolute -top-8 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#2B6E38] bg-[#FCE89B] px-3 py-1 text-xs font-semibold text-[#1E2923] shadow-sm">
          Now Reading
        </span>
      )}

      <Tag
        {...(interactive
          ? { type: 'button', onClick: onSelect, 'aria-current': isSelected ? 'true' : undefined, 'aria-label': ariaLabel }
          : { 'aria-hidden': 'true' })}
        className={`relative block aspect-[3/4] w-full rounded-l-sm rounded-r-xl text-left transition-[transform,filter] duration-300 ease-out dark:brightness-[0.92] ${
          // The ring is drawn on the cover outline itself (see BookFrame) and the
          // golden aura is a drop-shadow, so both follow the book's real shape.
          isSelected
            ? '-translate-y-1.5 drop-shadow-[0_0_10px_rgba(252,232,155,0.95)]'
            : interactive
              ? 'hover:-translate-y-1.5 hover:drop-shadow-[0_0_9px_rgba(252,232,155,0.9)] focus-visible:-translate-y-1.5'
              : ''
        }`}
      >
        <BookFrame
          coverColor={coverColor}
          frameColor={isSelected ? '#2B6E38' : frameColor}
          frameWidth={isSelected ? 3 : 1.5}
        />

        {/* ─── OVERLAY LAYER: title, artwork, author ─── */}
        <span
          className="absolute inset-0 flex flex-col gap-2 pb-2 pl-[16%] pr-[8%] pt-6"
          style={{ color: textColor }}
        >
          <span className="line-clamp-3 text-base font-bold leading-tight">{title}</span>
          {illustration && (
            <span className="relative mt-auto block aspect-[4/3] w-full overflow-hidden rounded-md border-2 border-[#1E2923]/15 bg-white">
              {illustration}
            </span>
          )}
          <span className="flex min-h-10 items-center pr-10 text-sm font-medium">told by {author}</span>
          {sticker && <span className="absolute right-1.5 top-[34%]">{sticker}</span>}
        </span>

        {badge && <span className="absolute left-[16%] top-1">{badge}</span>}

        {/* ribbon bookmark on the open book */}
        {isSelected && (
          <svg aria-hidden="true" viewBox="0 0 20 40" className="absolute right-3 top-0 h-7 w-4">
            <path d="M1 0 H19 V38 L10 30 L1 38 Z" fill="#FCE89B" stroke="#1B2E20" strokeWidth="2" strokeLinejoin="round" />
          </svg>
        )}
      </Tag>

      {/* rename pencil: sits in the empty corner beside "told by", clear of the title.
          Visible on hover / focus, always on touch screens and on the open book. */}
      {onEditTitle && (
        <button
          type="button"
          onClick={onEditTitle}
          aria-label={`Rename “${title}”`}
          title="Rename this book"
          className={`absolute bottom-2 right-1.5 z-20 flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[#2B6E38] bg-white text-[#2B6E38] shadow-md transition-[opacity,transform] duration-200 hover:bg-[#E5F1DF] focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100 ${
            isSelected ? '-translate-y-1.5 opacity-100' : 'opacity-0 group-hover:-translate-y-1.5'
          }`}
        >
          <Pencil aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={2.25} />
        </button>
      )}
    </div>
  );
}
