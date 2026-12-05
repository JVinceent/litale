import { PencilIcon } from '../icons';
import InlineSvg, { parseSvg } from './InlineSvg';
import coverTemplateRaw from '../../assets/containers/book-cover-template.svg?raw';

const COVER_TEMPLATE = parseSvg(coverTemplateRaw);

// The cover outline from book-cover-template.svg (viewBox 0 0 240 320), redrawn
// on top in forest green to ring the book that's open.
const COVER_OUTLINE = 'M2 2 H220 Q238 2 238 20 V300 Q238 318 220 318 H2 Z';

/**
 * ─── BASE LAYER: the physical book ─────────────────────────────────────────
 * Drawn from src/assets/containers/book-cover-template.svg (a 3:4 cover, flat
 * along the bottom so it rests on the shelf). Its `cover-fill` group uses
 * currentColor, so `color` paints each book its own cover colour. To swap the
 * artwork, replace that file and keep the 240 × 320 viewBox and currentColor fill.
 */
function BookFrame({ coverColor, isSelected = false }) {
  return (
    <>
      <InlineSvg
        svg={COVER_TEMPLATE}
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
        style={{ color: coverColor }}
      />
      {isSelected && (
        <svg viewBox="0 0 240 320" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
          <path d={COVER_OUTLINE} fill="none" stroke="#2B6E38" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
    </>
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
 *  - optional: sticker (element), badge (element), ariaLabel, className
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
        <BookFrame coverColor={coverColor} isSelected={isSelected} />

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

        {/* straddles the top edge, so it never covers the title */}
        {badge && <span className="absolute -top-3 left-[16%] z-10">{badge}</span>}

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
          <PencilIcon aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={2.25} />
        </button>
      )}
    </div>
  );
}
