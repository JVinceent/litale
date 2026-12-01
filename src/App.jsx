import { useCallback, useEffect, useRef, useState } from 'react';
import TopNav from './components/layout/TopNav';
import RecordScreen from './screens/RecordScreen';
import ReviewScreen from './screens/ReviewScreen';
import IllustrateScreen from './screens/IllustrateScreen';
import ReadScreen from './screens/ReadScreen';
import CharacterStudioSkeleton from './screens/CharacterStudioSkeleton';
import { DEFAULT_STEP } from './constants/steps';
import { getPrompt } from './constants/mascotMessages';
import { isReadableStory, upsertStoryInList } from './domain/story';
import { useAppServices } from './adapters/inbound/AppServicesContext';

const DEFAULT_STORYTELLER = { id: 'local-lola', familyId: 'local-family', name: 'Lola', voiceId: null };

/**
 * App-level UI orchestration:
 *  - currentStep:    which of the 4 steps is shown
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
  const [scrollToTree, setScrollToTree] = useState(false);
  const [showCharTest, setShowCharTest] = useState(() => window.location.hash === '#characters-test');
  const mainRef = useRef(null);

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
  }, [storyUseCases, showCharTest]);

  const goToStep = useCallback((stepId) => {
    setCurrentStep(stepId);
    window.scrollTo({ top: 0 });
    // Move focus to the new screen so screen-reader users hear where they are.
    requestAnimationFrame(() => mainRef.current?.focus({ preventScroll: true }));
  }, []);

  const openStoryTree = useCallback(() => {
    setCurrentStep('read');
    setScrollToTree(true);
  }, []);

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
      goToStep('review');
    },
    [storyUseCases, currentUser.familyId, currentUser.name, stories.length, upsertStory, goToStep],
  );

  // Step 2 → 3
  const handleApproveDraft = useCallback(
    async ({ transcript, transcriptData, scenes }) => {
      const saved = await storyUseCases.approveDraft({
        story: activeStory,
        familyId: currentUser.familyId,
        transcript,
        transcriptData,
        scenes,
        narratorName: currentUser.name,
        existingCount: stories.length,
      });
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
      if (!isReadableStory(story)) goToStep('review');
    },
    [goToStep],
  );

  const handleAddTale = useCallback(() => {
    setActiveStoryId(null);
    goToStep('record');
  }, [goToStep]);

  const renderStep = () => {
    switch (currentStep) {
      case 'review':
        return (
          <ReviewScreen
            key={activeStoryId ?? 'new'}
            story={activeStory}
            userName={currentUser.name}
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
          />
        );
      case 'record':
      default:
        return <RecordScreen userName={currentUser.name} onSaveRecording={handleSaveRecording} />;
    }
  };

  return (
    <div className="min-h-screen bg-litale-bg">
      <TopNav currentStep={currentStep} onStepChange={goToStep} onOpenStoryTree={openStoryTree} />
      <main
        id="main"
        ref={mainRef}
        tabIndex={-1}
        className="mx-auto max-w-7xl px-5 py-8 focus:outline-none focus-visible:ring-0 sm:px-8 sm:py-10"
      >
        {/* Keyed by step so each screen fades in gently when it appears. */}
        <div key={showCharTest ? 'characters-test' : currentStep} className="animate-fade-in">
          {showCharTest ? <CharacterStudioSkeleton onClose={() => setShowCharTest(false)} /> : renderStep()}
        </div>
      </main>
      {import.meta.env.DEV && !showCharTest && (
        <button
          type="button"
          onClick={() => setShowCharTest(true)}
          className="fixed bottom-4 right-4 z-50 rounded-full border border-litale-forest bg-litale-butter px-4 py-2 text-sm font-bold text-litale-ink shadow-md hover:bg-litale-mint"
        >
          Test Characters API
        </button>
      )}
    </div>
  );
}
