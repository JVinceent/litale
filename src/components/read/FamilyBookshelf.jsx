import { ClearIcon, PlusIcon } from '../icons';
import BookCover from './BookCover';
import { isDemoStory } from '../../domain/story';
import { useMediaQuery } from '../../hooks/useMediaQuery';

/** Bookend at the end of the shelf for starting a new tale (back to Step 1). */
function AddTaleBookend({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-3 rounded-l-sm rounded-r-xl border-2 border-dashed border-[#B8A992] bg-litale-page px-3 text-center text-base font-bold leading-tight text-litale-forest transition-[transform,background-color] duration-200 hover:-translate-y-1 hover:bg-litale-mint"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full border-[1.5px] border-litale-forest bg-litale-card">
        <PlusIcon aria-hidden="true" className="h-6 w-6" strokeWidth={2.5} />
      </span>
      Add a new tale
    </button>
  );
}

const chunk = (items, size) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size));

/**
 * The Family Story Tree as warm cream bookshelves: books stand in rows on soft
 * ledges, each row with a gentle shadow underneath. Clicking a book opens it
 * (or sends an unfinished one to Review); the pencil renames it; the bookend
 * starts a new tale.
 */
export default function FamilyBookshelf({
  stories,
  readingId,
  onSelectStory,
  onRenameStory,
  onDeleteStory = null,
  onAddTale,
}) {
  const isWide = useMediaQuery('(min-width: 640px)');
  const isXL = useMediaQuery('(min-width: 1024px)');
  const perShelf = isXL ? 5 : isWide ? 4 : 2;

  // The family's books, then the "Add a new tale" bookend, then the built-in demo books.
  const book = (story) => ({ type: 'book', story });
  const items = [
    ...stories.filter((s) => !isDemoStory(s)).map(book),
    { type: 'add' },
    ...stories.filter(isDemoStory).map(book),
  ];
  const shelves = chunk(items, perShelf);

  return (
    <section id="story-tree" aria-labelledby="story-tree-heading" className="scroll-mt-8 pb-6">
      <h2 id="story-tree-heading" className="text-2xl font-bold">
        Family Story Tree
      </h2>

      <ul className="mt-4 flex flex-col gap-4">
        {shelves.map((row, rowIndex) => (
          <li key={rowIndex}>
            {/* pt-9 = fixed headroom for the floating "Now Reading" pill; no bottom
                gap, so every book's page edge rests right on the ledge */}
            <ul
              className="mb-0 grid items-end gap-x-5 px-3 pt-9 sm:gap-x-7 sm:px-6"
              style={{ gridTemplateColumns: `repeat(${perShelf}, minmax(0, 1fr))` }}
            >
              {row.map((item) => (
                <li key={item.type === 'add' ? 'add-tale' : item.story.id}>
                  {item.type === 'add' ? (
                    <AddTaleBookend onClick={onAddTale} />
                  ) : (
                    <div className="group relative">
                      <BookCover
                        story={item.story}
                        isReading={item.story.id === readingId}
                        onOpen={(event) => onSelectStory(item.story, event)}
                        onRename={() => onRenameStory(item.story)}
                      />
                      {onDeleteStory && !isDemoStory(item.story) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteStory(item.story);
                          }}
                          aria-label={`Delete ${item.story.title}`}
                          title="Delete story"
                          className="absolute left-2 top-2 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-litale-card-line bg-litale-card/95 text-litale-stop shadow-sm transition-opacity hover:bg-litale-stop hover:text-white focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                        >
                          <ClearIcon aria-hidden="true" className="h-4 w-4" strokeWidth={2.25} />
                        </button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {/* the ledge the books stand on */}
            <div
              aria-hidden="true"
              className="h-3.5 rounded-full bg-[#E6D8C0] shadow-inner dark:bg-litale-ledge"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
