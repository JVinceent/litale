import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { PaletteIcon } from '../components/icons';
import Eyebrow from '../components/ui/Eyebrow';
import PillButton from '../components/ui/PillButton';
import LanguageToggle from '../components/ui/LanguageToggle';
import StorybookCard from '../components/read/StorybookCard';
import AudioControlBar from '../components/read/AudioControlBar';
import FamilyBookshelf from '../components/read/FamilyBookshelf';
import CustomizeCoverDialog from '../components/read/CustomizeCoverDialog';
import EditableTitle from '../components/read/EditableTitle';
import { CoverSticker } from '../components/read/BookCover';
import BookOpenTransition, { toDocumentRect } from '../components/BookOpenTransition';
import { useReadAloud } from '../hooks/useReadAloud';
import { useScenePages } from '../hooks/useScenePages';
import { isDemoStory, isReadableStory } from '../domain/story';
import { bindingColorFor } from '../constants/covers';
import { DEFAULT_LANGUAGE, getLanguage, hasTagalog, sceneText } from '../constants/languages';

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Bring the spread into view (centred, or top-aligned if it's taller than the
 * screen) unless it's already fully visible. Returns its DOCUMENT rect, which
 * the scroll doesn't change — so the floating book can't drift.
 */
function scrollSpreadIntoView(spread) {
  const rect = spread.getBoundingClientRect();
  const target = toDocumentRect(rect);
  const vh = window.innerHeight;
  if (rect.top < 0 || rect.bottom > vh) {
    spread.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: rect.height <= vh ? 'center' : 'start',
    });
  }
  return target;
}

/** The open book + read-aloud bar. Keyed by story id so playback resets per book. */
function StoryReader({ story, language: chosenLanguage, voiceId, spreadRef, isHidden }) {
  // A story with one version only is always read in the storyteller's own words.
  const isBilingual = hasTagalog(story.scenes);
  const language = isBilingual ? chosenLanguage : DEFAULT_LANGUAGE;
  const { pages, isLoading: pagesLoading } = useScenePages(story);
  const scenes = useMemo(
    () => story.scenes.map((scene) => ({ ...scene, text: sceneText(scene, language) })),
    [story.scenes, language],
  );
  const lang = getLanguage(language);
  const reader = useReadAloud(scenes, { storyId: story.id, language, voiceId });

  return (
    <div className="flex flex-col gap-5">
      {/* While a shelf book floats in, the live spread waits invisibly underneath,
          then fades in as the overlay fades out — no double image. */}
      <div
        ref={spreadRef}
        className={`transition-opacity ease-out motion-reduce:duration-300 ${isHidden ? 'opacity-0 duration-0' : 'opacity-100 duration-[400ms]'}`}
      >
        <StorybookCard
          scenes={scenes}
          sceneWords={reader.sceneWords}
          sceneIndex={reader.sceneIndex}
          activeWord={reader.wordIndex}
          illustrations={story.illustrations ?? {}}
          pages={pages}
          pagesLoading={pagesLoading}
          htmlLang={isBilingual ? lang.htmlLang : 'fil'}
          binding={bindingColorFor(story)}
          onPrev={() => reader.goToScene(Math.max(reader.sceneIndex - 1, 0))}
          onNext={() => reader.goToScene(Math.min(reader.sceneIndex + 1, scenes.length - 1))}
          onWordTap={reader.stepToWord}
        />
      </div>
      <AudioControlBar
        isPlaying={reader.isPlaying}
        isFinished={reader.isFinished}
        progress={reader.progress}
        narratorName={story.narratorName ?? 'Lola'}
        languageLabel={isBilingual ? lang.label : null}
        onToggle={reader.toggle}
      />
    </div>
  );
}

/**
 * STEP 4 · READ TOGETHER — a warm home-library nook: a greeting and the
 * editable book title on top, the open two-page storybook in the middle, and
 * the Family Story Tree bookshelves underneath.
 *
 * Props
 *  - stories: everything in the Family Story Tree
 *  - isLoading: true while the tree is still being fetched
 *  - activeStoryId: the book to open (falls back to the newest finished one)
 *  - onSelectStory(story): open a different book from the tree
 *  - onAddTale(): start a brand-new tale at Record
 *  - onUpdateCover(storyId, { title, cover? }) => Promise: rename / restyle any book
 */
export default function ReadScreen({
  stories,
  isLoading = false,
  loadError = '',
  onRetryLoad,
  activeStoryId,
  voiceId = null,
  onSelectStory,
  onAddTale,
  onUpdateCover,
  onDeleteStory = null,
}) {
  const readable = stories.filter(isReadableStory);
  const story = readable.find((s) => s.id === activeStoryId) ?? readable[0] ?? null;
  // Kept here so the chosen language stays put when a child opens another book.
  const [language, setLanguage] = useState(DEFAULT_LANGUAGE);
  // A shelf book on its way to the reader: { story, sourceRect, targetRect, revealed } (document coords)
  const [opening, setOpening] = useState(null);
  const [customizing, setCustomizing] = useState(null); // { storyId, focusTitle }
  const readerSpreadRef = useRef(null);

  // The new book has rendered (invisibly) — measure where its spread will land,
  // scroll there, and launch the floating book toward it.
  useLayoutEffect(() => {
    if (!opening || opening.targetRect || opening.story.id !== story?.id || !readerSpreadRef.current) return;
    const targetRect = scrollSpreadIntoView(readerSpreadRef.current);
    setOpening((o) => (o && o.story.id === opening.story.id ? { ...o, targetRect } : o));
  }, [opening, story?.id]);

  const narrator = story?.narratorName ?? 'Lola';
  const customizingStory = customizing ? stories.find((s) => s.id === customizing.storyId) ?? null : null;

  const handleSelectStory = (picked, event) => {
    onSelectStory(picked); // the new book opens at Scene 1 (the reader is keyed by story)
    if (!picked.scenes?.length || picked.id === story?.id) return;
    const bookRect = event?.currentTarget?.getBoundingClientRect();
    if (!bookRect) {
      readerSpreadRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
      return;
    }
    setOpening({ story: picked, sourceRect: toDocumentRect(bookRect), targetRect: null, revealed: false });
  };

  const isOpeningThis = opening && opening.story.id === story?.id;
  const openingLanguage = opening?.story && hasTagalog(opening.story.scenes) ? language : DEFAULT_LANGUAGE;

  return (
    <div className="flex flex-col gap-4">
      <Eyebrow>Step 4 · Read Together</Eyebrow>

      {/* ── the library nook ─────────────────────────────── */}
      <div className="flex flex-col gap-8 rounded-[2rem] border border-litale-nook-line bg-litale-nook p-4 sm:p-6 lg:p-8">
        <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold leading-snug sm:text-3xl">Storytime with {narrator}</h1>
            <p className="mt-1 text-lg text-litale-ink/75">Tap a book from the shelf or turn the pages below.</p>
            {story && (
              <div className="mt-4 flex min-w-0 items-center gap-3">
                {story.cover?.sticker && <CoverSticker stickerId={story.cover.sticker} className="h-11 w-11" />}
                {isDemoStory(story) ? (
                  <h2 className="min-w-0 flex-1 text-3xl font-bold leading-snug tracking-tight sm:text-4xl">{story.title}</h2>
                ) : (
                  <EditableTitle
                    key={story.id}
                    title={story.title}
                    onSave={(title) => onUpdateCover(story.id, { title })}
                    className="min-w-0 flex-1"
                  />
                )}
              </div>
            )}
          </div>

          {story && (
            <div className="flex flex-wrap items-center gap-3">
              {hasTagalog(story.scenes) && (
                <LanguageToggle value={language} onChange={setLanguage} size="lg" label="Read in" />
              )}
              {!isDemoStory(story) && (
                <PillButton
                  variant="secondary"
                  size="md"
                  icon={PaletteIcon}
                  onClick={() => setCustomizing({ storyId: story.id, focusTitle: false })}
                >
                  Customize Cover
                </PillButton>
              )}
            </div>
          )}
        </header>

        <div className="relative">
          {story ? (
            <StoryReader
              key={story.id}
              story={story}
              language={language}
              voiceId={voiceId}
              spreadRef={readerSpreadRef}
              isHidden={Boolean(isOpeningThis && !opening.revealed)}
            />
          ) : loadError ? (
            <div
              role="alert"
              className="flex flex-col items-start gap-4 rounded-3xl border border-litale-stop/40 bg-litale-page p-8 text-lg"
            >
              <p className="font-medium text-litale-ink">{loadError}</p>
              {onRetryLoad && (
                <PillButton variant="secondary" size="md" icon={RefreshCw} onClick={onRetryLoad}>
                  Try again
                </PillButton>
              )}
            </div>
          ) : (
            <p className="rounded-3xl border border-litale-nook-line bg-litale-page p-8 text-lg">
              {isLoading ? 'Opening your family library…' : 'No finished books yet. Record a tale to make the first one!'}
            </p>
          )}
        </div>

        <FamilyBookshelf
          stories={stories}
          readingId={story?.id}
          onSelectStory={handleSelectStory}
          onRenameStory={(s) => setCustomizing({ storyId: s.id, focusTitle: true })}
          onDeleteStory={onDeleteStory}
          onAddTale={onAddTale}
        />
      </div>

      {isOpeningThis && opening.targetRect && (
        <BookOpenTransition
          key={opening.story.id}
          book={opening.story}
          sourceRect={opening.sourceRect}
          targetRect={opening.targetRect}
          language={openingLanguage}
          onReveal={() => setOpening((o) => (o ? { ...o, revealed: true } : o))}
          onComplete={() => setOpening(null)}
        />
      )}

      <CustomizeCoverDialog
        story={customizingStory}
        focusTitle={customizing?.focusTitle}
        onClose={() => setCustomizing(null)}
        onSave={(change) => onUpdateCover(customizingStory.id, change)}
      />
    </div>
  );
}
