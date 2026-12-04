import { useEffect, useMemo, useRef, useState } from 'react';
import { Palette, RefreshCw } from 'lucide-react';
import Eyebrow from '../components/ui/Eyebrow';
import PillButton from '../components/ui/PillButton';
import LanguageToggle from '../components/ui/LanguageToggle';
import StorybookCard from '../components/read/StorybookCard';
import AudioControlBar from '../components/read/AudioControlBar';
import FamilyBookshelf from '../components/read/FamilyBookshelf';
import CustomizeCoverDialog from '../components/read/CustomizeCoverDialog';
import EditableTitle from '../components/read/EditableTitle';
import { CoverSticker } from '../components/read/BookCover';
import { useReadAloud } from '../hooks/useReadAloud';
import { useScenePages } from '../hooks/useScenePages';
import { isReadableStory } from '../domain/story';
import { coverStyleFor } from '../constants/covers';
import { DEFAULT_LANGUAGE, getLanguage, hasTagalog, sceneText } from '../constants/languages';

const OPENING_MS = 400; // the spread's 300 ms scale-in, plus a little slack
const DEFAULT_BINDING = '#2B6E38';

/** The open book + read-aloud bar. Keyed by story id so playback resets per book. */
function StoryReader({ story, language: chosenLanguage, voiceId, isOpening }) {
  // A story with one version only is always read in the storyteller's own words.
  const isBilingual = hasTagalog(story.scenes);
  const language = isBilingual ? chosenLanguage : DEFAULT_LANGUAGE;
  const { pages } = useScenePages(story);
  const scenes = useMemo(
    () => story.scenes.map((scene) => ({ ...scene, text: sceneText(scene, language) })),
    [story.scenes, language],
  );
  const lang = getLanguage(language);
  const reader = useReadAloud(scenes, { storyId: story.id, language, voiceId });
  const cover = coverStyleFor(story);

  return (
    <div className="flex flex-col gap-5">
      <StorybookCard
        scenes={scenes}
        sceneWords={reader.sceneWords}
        sceneIndex={reader.sceneIndex}
        activeWord={reader.wordIndex}
        illustrations={story.illustrations ?? {}}
        pages={pages}
        htmlLang={isBilingual ? lang.htmlLang : 'fil'}
        binding={story.cover?.theme ? cover.bg : DEFAULT_BINDING}
        isOpening={isOpening}
        onPrev={() => reader.goToScene(Math.max(reader.sceneIndex - 1, 0))}
        onNext={() => reader.goToScene(Math.min(reader.sceneIndex + 1, scenes.length - 1))}
      />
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
  const [openingId, setOpeningId] = useState(null);
  const [customizing, setCustomizing] = useState(null); // { storyId, focusTitle }
  const readerRef = useRef(null);
  const openingTimer = useRef(0);

  useEffect(() => () => clearTimeout(openingTimer.current), []);

  const narrator = story?.narratorName ?? 'Lola';
  const customizingStory = customizing ? stories.find((s) => s.id === customizing.storyId) ?? null : null;

  const handleSelectStory = (picked) => {
    onSelectStory(picked);
    if (!picked.scenes?.length || picked.id === story?.id) return;
    setOpeningId(picked.id);
    clearTimeout(openingTimer.current);
    openingTimer.current = setTimeout(() => setOpeningId(null), OPENING_MS);
    // The shelf sits below the book — bring the opening book into view.
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    readerRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  };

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
                <EditableTitle
                  key={story.id}
                  title={story.title}
                  onSave={(title) => onUpdateCover(story.id, { title })}
                  className="min-w-0 flex-1"
                />
              </div>
            )}
          </div>

          {story && (
            <div className="flex flex-wrap items-center gap-3">
              {hasTagalog(story.scenes) && (
                <LanguageToggle value={language} onChange={setLanguage} size="lg" label="Read in" />
              )}
              <PillButton
                variant="secondary"
                size="md"
                icon={Palette}
                onClick={() => setCustomizing({ storyId: story.id, focusTitle: false })}
              >
                Customize Cover
              </PillButton>
            </div>
          )}
        </header>

        <div ref={readerRef} className="relative scroll-mt-6">
          {story ? (
            <StoryReader
              key={story.id}
              story={story}
              language={language}
              voiceId={voiceId}
              isOpening={openingId === story.id}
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

      <CustomizeCoverDialog
        story={customizingStory}
        focusTitle={customizing?.focusTitle}
        onClose={() => setCustomizing(null)}
        onSave={(change) => onUpdateCover(customizingStory.id, change)}
      />
    </div>
  );
}
