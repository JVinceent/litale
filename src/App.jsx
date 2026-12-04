import { useCallback, useEffect, useRef, useState } from 'react';
import TopNav from './components/layout/TopNav';
import LandingPage from './screens/LandingPage';
import RecordScreen from './screens/RecordScreen';
import ReviewScreen from './screens/ReviewScreen';
import IllustrateScreen from './screens/IllustrateScreen';
import ReadScreen from './screens/ReadScreen';
import { DEFAULT_STEP, HOME } from './constants/steps';
import { getPrompt } from './constants/mascotMessages';
import { isReadableStory, upsertStoryInList } from './domain/story';
import { useTheme } from './hooks/useTheme';
import { useAppServices } from './adapters/inbound/AppServicesContext';

const DEFAULT_STORYTELLER = { id: 'local-lola', familyId: 'local-family', name: 'Lola', voiceId: null };

/**
 * App-level UI orchestration:
 *  - currentStep:    'home' (the landing page, shown first) or one of the 4 steps
 *  - stories:        the Family Story Tree (loaded via storyUseCases)
 *  - activeStoryId:  the tale moving through Review → Illustrate → Read
 *
 * All backend & AI operations go through `useAppServices().storyUseCases`.
 */
export default function App() {
  const { storyUseCases } = useAppServices();

  const [currentUser, setCurrentUser] = useState(DEFAULT_STORYTELLER);
  const [currentStep, setCurrentStep] = useState(DEFAULT_STEP);
  const [stories, setStories] = useState([]);
  const [storiesLoaded, setStoriesLoaded] = useState(false);
  const [activeStoryId, setActiveStoryId] = useState(null);
  // Changes only when another tale is opened, so saving a new draft (which gives it an id)
  // does not reset the Review screen and its open scene popup.
  const [reviewKey, setReviewKey] = useState(0);
  const [scrollToTree, setScrollToTree] = useState(false);
  const mainRef = useRef(null);
  const { theme, toggleTheme } = useTheme();

  const activeStory = stories.find((s) => s.id === activeStoryId) ?? null;

  useEffect(() => {
    let active = true;
    storyUseCases
      .getCurrentStoryteller()
      .then((user) => {
        if (active && user?.name) setCurrentUser(user);
      })
      .catch(() => {});

    storyUseCases
      .loadStoryTree()
      .then((tree) => {
        if (active) setStories(tree);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setStoriesLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [storyUseCases]);

  const goToStep = useCallback((stepId) => {
    setCurrentStep(stepId);
    window.scrollTo({ top: 0 });
    // Move focus to the new screen so screen-reader users hear where they are.
    requestAnimationFrame(() => mainRef.current?.focus({ preventScroll: true }));
  }, []);

  const openStoryTree = useCallback(() => {
    goToStep('read');
    setScrollToTree(true);
  }, [goToStep]);

  // Scroll to the archive once the Read screen has rendered.
  useEffect(() => {
    if (!scrollToTree || currentStep !== 'read') return;
    document.getElementById('story-tree')?.scrollIntoView({ block: 'start' });
    setScrollToTree(false);
  }, [scrollToTree, currentStep]);

  const upsertStory = useCallback((saved) => {
    setStories((prev) => upsertStoryInList(prev, saved));
    setActiveStoryId(saved.id);
  }, []);

  // Step 1 → 2
  const handleSaveRecording = useCallback(
    async ({ durationSeconds, audioBlob, promptId }) => {
      const prompt = getPrompt(promptId);
      const story = await storyUseCases.recordStory({
        familyId: currentUser.familyId,
        audioBlob,
        durationSeconds,
        promptId,
        promptLabel: prompt?.label ?? null,
        narratorName: currentUser.name,
        existingCount: stories.length,
      });
      upsertStory(story);
      setReviewKey((k) => k + 1);
      goToStep('review');
    },
    [storyUseCases, currentUser.familyId, currentUser.name, stories.length, upsertStory, goToStep],
  );

  // Step 2: "Save Transcript" / "Save Changes" — keep edits in the active story right away.
  const handleSaveDraft = useCallback(
    async ({ story, transcript, scenes }) => {
      const saved = await storyUseCases.saveDraft({
        story: story ?? activeStory,
        familyId: currentUser.familyId,
        transcript,
        scenes,
        narratorName: currentUser.name,
        existingCount: stories.length,
      });
      upsertStory(saved);
      return saved;
    },
    [storyUseCases, activeStory, currentUser.familyId, currentUser.name, stories.length, upsertStory],
  );

  // Step 2: "Generate" in a scene popup saves and approves the draft first.
  const handlePrepareForPictures = useCallback(
    async ({ story, draft }) => {
      const saved = await storyUseCases.prepareForPictures({
        story: story ?? activeStory,
        familyId: currentUser.familyId,
        draft,
        narratorName: currentUser.name,
        existingCount: stories.length,
      });
      upsertStory(saved);
      return saved;
    },
    [storyUseCases, activeStory, currentUser.familyId, currentUser.name, stories.length, upsertStory],
  );

  // Step 2 → 3 (keeps the coloring pages the parent accepted in the scene popups)
  const handleApproveDraft = useCallback(
    async ({ story, transcript, transcriptData, scenes, pages = {} }) => {
      let saved = await storyUseCases.approveDraft({
        story: story ?? activeStory,
        familyId: currentUser.familyId,
        transcript,
        transcriptData,
        scenes,
        narratorName: currentUser.name,
        existingCount: stories.length,
      });
      if (Object.keys(pages).length) {
        saved = await storyUseCases.savePictures({ story: saved, pages });
      }
      upsertStory(saved);
      goToStep('illustrate');
    },
    [storyUseCases, activeStory, currentUser.familyId, currentUser.name, stories.length, upsertStory, goToStep],
  );

  // Step 3 → 4
  const handleSaveIllustrations = useCallback(
    async ({ scenes, illustrations }) => {
      const saved = await storyUseCases.saveIllustrations({
        story: activeStory,
        familyId: currentUser.familyId,
        scenes,
        illustrations,
        narratorName: currentUser.name,
        existingCount: stories.length,
      });
      upsertStory(saved);
      goToStep('read');
    },
    [storyUseCases, activeStory, currentUser.familyId, currentUser.name, stories.length, upsertStory, goToStep],
  );

  // Family Story Tree: open a finished book, or finish an unreviewed one.
  const handleSelectStory = useCallback(
    (story) => {
      setActiveStoryId(story.id);
      setReviewKey((k) => k + 1);
      if (!isReadableStory(story)) goToStep('review');
    },
    [goToStep],
  );

  // Step 4: rename any book or change its cover. Doesn't switch the open book.
  const handleUpdateCover = useCallback(
    async (storyId, { title, cover }) => {
      const story = stories.find((s) => s.id === storyId);
      if (!story) return;
      const saved = await storyUseCases.updateBook({ story, title, cover });
      setStories((prev) => upsertStoryInList(prev, saved));
    },
    [storyUseCases, stories],
  );

  const handleAddTale = useCallback(() => {
    setActiveStoryId(null);
    setReviewKey((k) => k + 1);
    goToStep('record');
  }, [goToStep]);

  const renderStep = () => {
    switch (currentStep) {
      case 'review':
        return (
          <ReviewScreen
            key={reviewKey}
            story={activeStory}
            userName={currentUser.name}
            onSaveDraft={handleSaveDraft}
            onPrepareForPictures={handlePrepareForPictures}
            onApprove={handleApproveDraft}
          />
        );
      case 'illustrate':
        return (
          <IllustrateScreen
            key={activeStoryId ?? 'new'}
            story={activeStory}
            voiceId={currentUser.voiceId}
            onDone={handleSaveIllustrations}
          />
        );
      case 'read':
        return (
          <ReadScreen
            stories={stories}
            isLoading={!storiesLoaded}
            activeStoryId={activeStoryId}
            voiceId={currentUser.voiceId}
            onSelectStory={handleSelectStory}
            onAddTale={handleAddTale}
            onUpdateCover={handleUpdateCover}
          />
        );
      case 'record':
        return <RecordScreen userName={currentUser.name} onSaveRecording={handleSaveRecording} />;
      case HOME:
      default:
        return <LandingPage onStartRecording={() => goToStep('record')} onOpenStoryTree={() => goToStep('read')} />;
    }
  };

  return (
    <div className="min-h-screen">
      <TopNav
        currentStep={currentStep}
        onStepChange={goToStep}
        onOpenStoryTree={openStoryTree}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
      <main
        id="main"
        ref={mainRef}
        tabIndex={-1}
        className="mx-auto max-w-7xl px-5 py-8 focus:outline-none focus-visible:ring-0 sm:px-8 sm:py-10"
      >
        {/* Keyed by step so each screen fades in gently when it appears. */}
        <div key={currentStep} className="animate-fade-in">
          {renderStep()}
        </div>
      </main>
    </div>
  );
}
