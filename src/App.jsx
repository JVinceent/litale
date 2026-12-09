import { startTransition, useCallback, useEffect, useRef, useState } from 'react';
import TopNav from './components/layout/TopNav';
import SettingsDialog from './components/layout/SettingsDialog';
import AmbientScenery from './components/layout/AmbientScenery';
import SessionLoading from './components/layout/SessionLoading';
import NoStoryYet from './components/layout/NoStoryYet';
import { missingStory } from './domain/stepGate';
import LandingPage from './screens/LandingPage';
import AuthScreen from './screens/AuthScreen';
import OnboardingScreen from './screens/OnboardingScreen';
import ProfileSelectScreen from './screens/ProfileSelectScreen';
import TutorialWalkthrough from './components/onboarding/TutorialWalkthrough';
import RecordScreen from './screens/RecordScreen';
import ReviewScreen from './screens/ReviewScreen';
import IllustrateScreen from './screens/IllustrateScreen';
import ReadScreen from './screens/ReadScreen';
import { HOME } from './constants/steps';
import { getPrompt } from './constants/mascotMessages';
import { applyIllustrations, isDemoStory, isReadableStory, upsertStoryInList } from './domain/story';
import { withDemoBooks } from './constants/demoBooks';
import { captionSceneId, flaggedFrom, shouldWarnCaption } from './domain/contentSafety';
import { DEMO_PRESET_ID } from './constants/demoPresets';
import { currentEntry, replaceEntry, useBrowserHistory } from './hooks/useBrowserHistory';
import { useTheme } from './hooks/useTheme';
import { useScenery } from './hooks/useScenery';
import { useAppServices } from './adapters/inbound/AppServicesContext';
import { usePopup } from './adapters/inbound/PopupContext';

const DEFAULT_STORYTELLER = { id: 'local-lola', familyId: 'local-family', name: 'Lola', voiceId: null };
const ACTIVE_PROFILE_KEY = 'litale.active.profileId';

function readSavedProfileId() {
  try {
    return globalThis?.sessionStorage?.getItem(ACTIVE_PROFILE_KEY) ?? null;
  } catch {
    return null;
  }
}

function writeSavedProfileId(id) {
  try {
    if (id) globalThis?.sessionStorage?.setItem(ACTIVE_PROFILE_KEY, id);
    else globalThis?.sessionStorage?.removeItem(ACTIVE_PROFILE_KEY);
  } catch {
    // Ignore storage restrictions.
  }
}

/**
 * App-level UI orchestration:
 *  - currentStep:    'home' (the landing page, shown first) or one of the 4 steps
 *  - stories:        the Family Story Tree (loaded via storyUseCases)
 *  - activeStoryId:  the tale moving through Review → Illustrate → Read
 *  Both are mirrored into browser history, so Back and Forward work and a reload stays put.
 *
 * All backend & AI operations go through `useAppServices().storyUseCases`.
 */
export default function App() {
  const { storyUseCases, authUseCases, familyUseCases } = useAppServices();
  const popup = usePopup();

  const [currentUser, setCurrentUser] = useState(DEFAULT_STORYTELLER);
  const [authStatus, setAuthStatus] = useState('loading'); // 'loading' | 'authenticated' | 'unauthenticated' | 'needs_onboarding'
  const [hasStoredSession, setHasStoredSession] = useState(false);
  const [showAuthScreen, setShowAuthScreen] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [familyInfo, setFamilyInfo] = useState(null);
  const [familyMembers, setFamilyMembers] = useState([]);
  const [activeProfile, setActiveProfile] = useState(null);
  const [needsProfilePick, setNeedsProfilePick] = useState(false);
  const [firstEntry] = useState(currentEntry);
  const [currentStep, setCurrentStep] = useState(firstEntry.step);
  const [stories, setStories] = useState([]);
  const [storiesLoaded, setStoriesLoaded] = useState(false);
  const [storiesError, setStoriesError] = useState('');
  const [activeStoryId, setActiveStoryId] = useState(firstEntry.storyId);
  // Changes only when another tale is opened, so saving a new draft (which gives it an id)
  // does not reset the Review screen and its open scene popup.
  const [reviewKey, setReviewKey] = useState(0);
  // Kids' captions already flagged, so autosave shows the kind-words popup once per caption.
  const warnedCaptions = useRef(new Set());
  // storyId -> demo story id, for a story started with "Try a demo story" (this session only).
  const demoPresetByStory = useRef(new Map());
  const [scrollToTree, setScrollToTree] = useState(false);
  const mainRef = useRef(null);
  const hasUnsavedWorkRef = useRef(false);
  const { theme, toggleTheme } = useTheme();
  // Which background the family picked (saved in localStorage as 'litale-scenery').
  const { scenery, setScenery } = useScenery();
  // A transition keeps the current scenery on screen while a newly picked one loads.
  const changeScenery = useCallback((id) => startTransition(() => setScenery(id)), [setScenery]);

  const handleDirtyChange = useCallback((isDirty) => {
    hasUnsavedWorkRef.current = Boolean(isDirty);
  }, []);

  const activeStory = stories.find((s) => s.id === activeStoryId) ?? null;
  // "Lola's Tale #N" counts the family's own books, not the built-in demo books.
  const familyStoryCount = stories.filter((s) => !isDemoStory(s)).length;
  // The newest copy of the open book, for saves that finish after the screen moved on.
  const activeStoryRef = useRef(activeStory);
  activeStoryRef.current = activeStory;

  const loadStories = useCallback(() => {
    setStoriesLoaded(false);
    setStoriesError('');
    return storyUseCases
      .loadStoryTree()
      .then((tree) => {
        setStories(tree);
      })
      .catch(() => {
        const msg = "Couldn't open your family library right now. Please check your connection and try again.";
        setStoriesError(msg);
        popup.notifyError(msg, 'Connection issue');
        // The demo books are built in, so the shelf still has something to read.
        setStories((prev) => withDemoBooks(prev));
      })
      .finally(() => {
        setStoriesLoaded(true);
      });
  }, [storyUseCases, popup]);

  const loadFamilyProfiles = useCallback(async () => {
    try {
      const data = await familyUseCases.getMyFamily();
      const fam = data?.family ?? null;
      const list = Array.isArray(data?.members) ? data.members : [];
      setFamilyInfo(fam);
      setFamilyMembers(list);
      return { family: fam, members: list };
    } catch {
      return { family: null, members: [] };
    }
  }, [familyUseCases]);

  const applyProfile = useCallback((member, fallbackUser = null) => {
    if (!member) return;
    setActiveProfile(member);
    setCurrentUser((prev) => ({
      ...(fallbackUser ?? prev),
      familyId: member.familyId || fallbackUser?.familyId || prev.familyId,
      name: member.displayName || fallbackUser?.name || prev.name,
      role: member.role || 'storyteller',
      voiceId: member.voiceId ?? null,
    }));
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const session = await authUseCases.restoreSession();
        if (!active) return;

        const remembered = Boolean(session.hasStoredSession);
        setHasStoredSession(remembered);
        if (session.user?.name) setCurrentUser(session.user);

        if (session.status === 'unauthenticated') {
          setAuthStatus('unauthenticated');
          setNeedsProfilePick(false);
          setStories([]);
          setStoriesLoaded(true);
          return;
        }

        if (session.status === 'needs_onboarding') {
          setAuthStatus('needs_onboarding');
          setNeedsProfilePick(false);
          setStories([]);
          setStoriesLoaded(true);
          return;
        }

        setAuthStatus('authenticated');
        const { members } = await loadFamilyProfiles();
        if (!active) return;

        const savedProfileId = readSavedProfileId();
        const matched = savedProfileId ? members.find((m) => m.id === savedProfileId) : null;

        if (matched) {
          applyProfile(matched, session.user);
          setNeedsProfilePick(false);
        } else if (remembered && members.length > 0) {
          // Remembered parent sign-in on a fresh visit/tab → show "Select your profile".
          setActiveProfile(null);
          setNeedsProfilePick(true);
        } else if (members.length > 0) {
          applyProfile(members[0], session.user);
          setNeedsProfilePick(false);
        }

        await loadStories();
      } catch {
        if (!active) return;
        // Network/server unreachable: stay usable and let loadStories report the connection error cleanly.
        setAuthStatus('authenticated');
        await loadStories();
      }
    };

    bootstrap();

    return () => {
      active = false;
    };
  }, [authUseCases, loadFamilyProfiles, applyProfile, loadStories]);

  const handleAuthSuccess = useCallback(
    async (result, { isSignUp = false } = {}) => {
      if (result?.emailConfirmationRequired) return result;
      if (result?.user?.name) setCurrentUser(result.user);
      setHasStoredSession(true);
      setShowAuthScreen(false);
      writeSavedProfileId(null);
      if (result?.needsOnboarding) {
        setAuthStatus('needs_onboarding');
        setNeedsProfilePick(false);
        setStories([]);
        setStoriesLoaded(true);
        popup.notifySuccess('Account created! Set up your family to begin.');
      } else {
        setAuthStatus('authenticated');
        const { members } = await loadFamilyProfiles();
        await loadStories();
        if (members.length > 0) {
          setActiveProfile(null);
          setNeedsProfilePick(true);
        } else {
          setNeedsProfilePick(false);
        }
        popup.notifySuccess(
          isSignUp
            ? `Welcome to Litale, ${result?.user?.name || 'Storyteller'}!`
            : `Welcome back, ${result?.user?.name || 'Storyteller'}!`,
        );
      }
      return result;
    },
    [loadFamilyProfiles, loadStories, popup],
  );

  const handleSignIn = useCallback(
    async (credentials) => {
      const result = await authUseCases.signIn(credentials);
      return handleAuthSuccess(result, { isSignUp: false });
    },
    [authUseCases, handleAuthSuccess],
  );

  const handleSignUp = useCallback(
    async (details) => {
      const result = await authUseCases.signUp(details);
      return handleAuthSuccess(result, { isSignUp: true });
    },
    [authUseCases, handleAuthSuccess],
  );

  const handleSignOut = useCallback(async () => {
    const ok = await popup.confirm({
      title: 'Sign out of Litale?',
      message: 'You can sign back in anytime to open your Family Story Tree.',
      confirmLabel: 'Sign out',
      cancelLabel: 'Stay signed in',
      tone: 'danger',
    });
    if (!ok) return;

    await authUseCases.signOut();
    writeSavedProfileId(null);
    hasUnsavedWorkRef.current = false;
    setHasStoredSession(false);
    setAuthStatus('unauthenticated');
    setShowAuthScreen(false);
    setShowTutorial(false);
    setShowSettings(false);
    setFamilyInfo(null);
    setFamilyMembers([]);
    setActiveProfile(null);
    setNeedsProfilePick(false);
    setStories([]);
    setActiveStoryId(null);
    setStoriesLoaded(true);
    popup.notifyInfo('You have been signed out.');
  }, [authUseCases, popup]);

  const goToStep = useCallback((stepId) => {
    hasUnsavedWorkRef.current = false;
    setCurrentStep(stepId);
    window.scrollTo({ top: 0 });
    // Move focus to the new screen so screen-reader users hear where they are.
    requestAnimationFrame(() => mainRef.current?.focus({ preventScroll: true }));
  }, []);

  const confirmLeaveIfDirty = useCallback(async () => {
    if (!hasUnsavedWorkRef.current) return true;
    return popup.confirm({
      title: 'Leave without saving?',
      message: 'You have an unsaved recording or edits on this step. Leaving now may discard your changes.',
      confirmLabel: 'Leave step',
      cancelLabel: 'Stay here',
      tone: 'danger',
    });
  }, [popup]);

  const handleCreateFamily = useCallback(
    async (payload) => {
      const result = await familyUseCases.createFamily(payload);
      popup.notifySuccess(`Created "${result.family.name}"!`);
      return result;
    },
    [familyUseCases, popup],
  );

  const handleJoinFamily = useCallback(
    async (payload) => {
      const result = await familyUseCases.joinFamily(payload);
      popup.notifySuccess(`Joined "${result.family.name}"!`);
      return result;
    },
    [familyUseCases, popup],
  );

  const handleOnboardingComplete = useCallback(
    async ({ family, member, startRecording }) => {
      setFamilyInfo(family);
      const { members } = await loadFamilyProfiles();
      const chosen = members.find((m) => m.id === member?.id) ?? member ?? members[0] ?? null;
      if (chosen) {
        writeSavedProfileId(chosen.id);
        applyProfile(chosen);
      } else {
        setCurrentUser((prev) => ({
          ...prev,
          familyId: family.id,
          name: member?.displayName || prev.name,
          voiceId: member?.voiceId ?? prev.voiceId ?? null,
        }));
      }
      setNeedsProfilePick(false);
      setAuthStatus('authenticated');
      await loadStories();
      goToStep(startRecording ? 'record' : HOME);
    },
    [loadFamilyProfiles, applyProfile, loadStories, goToStep],
  );

  const handleSelectProfile = useCallback(
    (member) => {
      writeSavedProfileId(member.id);
      applyProfile(member);
      setNeedsProfilePick(false);
      popup.notifySuccess(`Hi, ${member.displayName}!`);
    },
    [applyProfile, popup],
  );

  const handleSwitchProfile = useCallback(async () => {
    if (!(await confirmLeaveIfDirty())) return;
    writeSavedProfileId(null);
    await loadFamilyProfiles();
    setShowTutorial(false);
    setShowAuthScreen(false);
    setNeedsProfilePick(true);
  }, [confirmLeaveIfDirty, loadFamilyProfiles]);

  const handleAddProfile = useCallback(
    async (payload) => {
      const created = await familyUseCases.addProfile(payload);
      setFamilyMembers((prev) => [...prev, created]);
      popup.notifySuccess(`Added "${created.displayName}"!`);
      return created;
    },
    [familyUseCases, popup],
  );

  const handleUpdateProfile = useCallback(
    async (payload) => {
      const updated = await familyUseCases.updateProfile(payload);
      setFamilyMembers((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      if (activeProfile?.id === updated.id) applyProfile(updated);
      popup.notifySuccess(`Updated "${updated.displayName}".`);
      return updated;
    },
    [familyUseCases, activeProfile?.id, applyProfile, popup],
  );

  const handleRemoveProfile = useCallback(
    async (member) => {
      const ok = await popup.confirm({
        title: `Remove "${member.displayName}"?`,
        message: 'This profile will be removed from your family list. Stories already saved will stay in the Family Story Tree.',
        confirmLabel: 'Remove profile',
        cancelLabel: 'Keep profile',
        tone: 'danger',
      });
      if (!ok) return;
      try {
        await familyUseCases.removeProfile({ memberId: member.id });
        setFamilyMembers((prev) => prev.filter((m) => m.id !== member.id));
        if (activeProfile?.id === member.id) {
          writeSavedProfileId(null);
          setActiveProfile(null);
        }
        popup.notifySuccess(`Removed "${member.displayName}".`);
      } catch (err) {
        popup.notifyError(err?.message || "Couldn't remove that profile right now.");
      }
    },
    [familyUseCases, activeProfile?.id, popup],
  );

  // The browser's Back and Forward buttons.
  const showEntry = useCallback(
    ({ step, storyId }) => {
      setActiveStoryId(storyId);
      setReviewKey((k) => k + 1);
      goToStep(step);
    },
    [goToStep],
  );
  useBrowserHistory({ step: currentStep, storyId: activeStoryId, onNavigate: showEntry });

  // After a reload the open story arrives with the list. Review and Illustrate wait for it,
  // and go to Record if it is gone (memory storage restarted).
  const awaitingStory = (currentStep === 'review' || currentStep === 'illustrate') && activeStoryId && !activeStory;
  useEffect(() => {
    if (!awaitingStory || !storiesLoaded) return;
    replaceEntry({ step: 'record', storyId: null });
    setActiveStoryId(null);
    goToStep('record');
  }, [awaitingStory, storiesLoaded, goToStep]);

  // A demo book has no draft to review: Review shows it on Read instead.
  const reviewingDemo = currentStep === 'review' && isDemoStory(activeStory);
  useEffect(() => {
    if (!reviewingDemo) return;
    replaceEntry({ step: 'read', storyId: activeStoryId });
    goToStep('read');
  }, [reviewingDemo, activeStoryId, goToStep]);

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
    async ({ durationSeconds, audioBlob, promptId, preset = null }) => {
      const prompt = getPrompt(promptId);
      const story = await storyUseCases.recordStory({
        familyId: currentUser.familyId,
        audioBlob,
        durationSeconds,
        promptId,
        promptLabel: prompt?.label ?? null,
        narratorName: currentUser.name,
        existingCount: familyStoryCount,
      });
      upsertStory(story);
      // "Try a demo story": Review asks for the premade demo story instead of the recording.
      demoPresetByStory.current.set(story.id, preset);
      setReviewKey((k) => k + 1);
      popup.notifySuccess(preset ? 'Demo story started! Preparing the scenes…' : 'Recording saved! Preparing your story scenes…');
      goToStep('review');
    },
    [storyUseCases, currentUser.familyId, currentUser.name, familyStoryCount, upsertStory, popup, goToStep],
  );

  // Menu → "Try a Demo Story": starts the premade demo story with no recording.
  const handleTryDemo = useCallback(async () => {
    try {
      await handleSaveRecording({ durationSeconds: 0, audioBlob: null, promptId: null, preset: DEMO_PRESET_ID });
    } catch (err) {
      popup.notifyError(err?.message || "Couldn't start the demo story. Please try again.", 'Demo story not started');
    }
  }, [handleSaveRecording, popup]);

  // Step 2: "Save Transcript" / "Save Changes" — keep edits in the active story right away.
  const handleSaveDraft = useCallback(
    async ({ story, transcript, scenes }) => {
      const saved = await storyUseCases.saveDraft({
        story: story ?? activeStory,
        familyId: currentUser.familyId,
        transcript,
        scenes,
        narratorName: currentUser.name,
        existingCount: familyStoryCount,
      });
      upsertStory(saved);
      popup.notifySuccess('Draft changes saved.');
      return saved;
    },
    [storyUseCases, activeStory, currentUser.familyId, currentUser.name, familyStoryCount, upsertStory, popup],
  );

  // Step 2: "Generate" in a scene popup saves and approves the draft first.
  const handlePrepareForPictures = useCallback(
    async ({ story, draft }) => {
      const saved = await storyUseCases.prepareForPictures({
        story: story ?? activeStory,
        familyId: currentUser.familyId,
        draft,
        narratorName: currentUser.name,
        existingCount: familyStoryCount,
      });
      upsertStory(saved);
      return saved;
    },
    [storyUseCases, activeStory, currentUser.familyId, currentUser.name, familyStoryCount, upsertStory],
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
        existingCount: familyStoryCount,
      });
      if (Object.keys(pages).length) {
        saved = await storyUseCases.savePictures({ story: saved, pages });
      }
      upsertStory(saved);
      popup.notifySuccess('Story approved! Ready to color together.');
      goToStep('illustrate');
    },
    [storyUseCases, activeStory, currentUser.familyId, currentUser.name, familyStoryCount, upsertStory, popup, goToStep],
  );

  // Step 3 → 4
  const handleSaveIllustrations = useCallback(
    async ({ scenes, illustrations }) => {
      // Demo books are colored for fun: kept on screen until reload, never sent to the backend.
      if (isDemoStory(activeStory)) {
        upsertStory(applyIllustrations(activeStory, { scenes, illustrations }));
        popup.notifySuccess('Great coloring! Demo books are not saved, so try your own story next.');
        goToStep('read');
        return;
      }
      let saved;
      try {
        saved = await storyUseCases.saveIllustrations({
          story: activeStory,
          familyId: currentUser.familyId,
          scenes,
          illustrations,
          narratorName: currentUser.name,
          existingCount: familyStoryCount,
        });
      } catch (err) {
        // A kid's caption with words that aren't okay: stay on Illustrate so it can be changed.
        const flag = flaggedFrom(err);
        if (flag) {
          // The rest of the coloring was saved; keep the app in step with it.
          if (flag.story) upsertStory(flag.story);
          popup.notifyUnsafe({ where: flag.where, audience: 'kid' });
        }
        throw err;
      }
      upsertStory(saved);
      popup.notifySuccess('Storybook saved to your Family Story Tree!');
      goToStep('read');
    },
    [storyUseCases, activeStory, currentUser.familyId, currentUser.name, familyStoryCount, upsertStory, popup, goToStep],
  );

  // Step 3, while coloring: keep the child's work saved without finishing the book.
  const handleAutosaveIllustrations = useCallback(
    async (illustrations) => {
      const story = activeStoryRef.current;
      if (!story?.id) return;
      if (isDemoStory(story)) {
        upsertStory({ ...story, illustrations });
        return;
      }
      try {
        const saved = await storyUseCases.saveColoringProgress({ story, illustrations });
        if (saved) upsertStory(saved);
      } catch (err) {
        const flag = flaggedFrom(err);
        const sceneId = captionSceneId(flag);
        // Only a kid's caption is handled here; any other refusal goes on as an error.
        if (sceneId == null) throw err;
        // The server saved the coloring and kept the caption's last okay words. Ask once per caption.
        if (flag.story) upsertStory(flag.story);
        if (shouldWarnCaption(warnedCaptions.current, sceneId, illustrations?.[sceneId]?.caption)) {
          popup.notifyUnsafe({ where: flag.where, audience: 'kid' });
        }
      }
    },
    [storyUseCases, upsertStory, popup],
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
      if (!story || isDemoStory(story)) return; // demo books keep their covers
      try {
        const saved = await storyUseCases.updateBook({ story, title, cover });
        setStories((prev) => upsertStoryInList(prev, saved));
        popup.notifySuccess('Book cover updated.');
      } catch (err) {
        const flag = flaggedFrom(err);
        if (flag) popup.notifyUnsafe({ where: flag.where });
        else popup.notifyError(err?.message || "Couldn't update that book right now.", 'Update failed');
        throw err;
      }
    },
    [storyUseCases, stories, popup],
  );

  // Step 4: delete a story from the Family Story Tree (with confirmation dialog).
  const handleDeleteStory = useCallback(
    async (story) => {
      if (!story?.id || isDemoStory(story)) return; // demo books stay on every shelf
      const confirmed = await popup.confirm({
        title: `Delete "${story.title}"?`,
        message: 'This permanently removes the story, its recording, and its coloring pages from your family library.',
        confirmLabel: 'Delete story',
        cancelLabel: 'Keep story',
        tone: 'danger',
      });
      if (!confirmed) return;

      try {
        await storyUseCases.deleteStory({ storyId: story.id });
        setStories((prev) => prev.filter((s) => s.id !== story.id));
        if (activeStoryId === story.id) setActiveStoryId(null);
        popup.notifySuccess(`"${story.title}" was deleted.`);
      } catch (err) {
        popup.notifyError(err?.message || "Couldn't delete that story right now.", 'Delete failed');
      }
    },
    [storyUseCases, activeStoryId, popup],
  );

  const handleAddTale = useCallback(() => {
    setActiveStoryId(null);
    setReviewKey((k) => k + 1);
    goToStep('record');
  }, [goToStep]);

  // Scenery motion: 'magic' for welcomes (landing, sign-in, onboarding, the how-it-works
  // tutorial), 'calm' on Steps 1–4 so the background never competes with Lola's voice,
  // coloring or reading.
  const isWelcomeView =
    authStatus === 'loading' ||
    authStatus === 'unauthenticated' ||
    authStatus === 'needs_onboarding' ||
    needsProfilePick ||
    showAuthScreen ||
    showTutorial ||
    currentStep === HOME;
  const sceneryMotion = isWelcomeView ? 'magic' : 'calm';
  const hideTopNavLinks =
    authStatus !== 'authenticated' || showAuthScreen || needsProfilePick;

  const renderStep = () => {
    if (authStatus === 'loading') {
      // "Try again" reloads the page, which starts the session check over.
      return <SessionLoading onRetry={() => window.location.reload()} />;
    }

    if (authStatus === 'unauthenticated' || showAuthScreen) {
      return (
        <AuthScreen
          onSignIn={handleSignIn}
          onSignUp={handleSignUp}
          onCancel={showAuthScreen && authStatus === 'authenticated' ? () => setShowAuthScreen(false) : null}
        />
      );
    }

    if (authStatus === 'needs_onboarding') {
      return (
        <OnboardingScreen
          defaultDisplayName={currentUser.name}
          onCreateFamily={handleCreateFamily}
          onJoinFamily={handleJoinFamily}
          onComplete={handleOnboardingComplete}
          onSignOut={handleSignOut}
        />
      );
    }

    if (needsProfilePick) {
      return (
        <ProfileSelectScreen
          family={familyInfo}
          members={familyMembers}
          onSelectProfile={handleSelectProfile}
          onAddProfile={handleAddProfile}
          onUpdateProfile={handleUpdateProfile}
          onRemoveProfile={handleRemoveProfile}
          onOpenSettings={() => setShowSettings(true)}
        />
      );
    }

    if (showTutorial) {
      return (
        <TutorialWalkthrough
          memberName={currentUser.name}
          onFinish={({ startRecording }) => {
            setShowTutorial(false);
            goToStep(startRecording ? 'record' : HOME);
          }}
          onSkip={() => setShowTutorial(false)}
        />
      );
    }

    if (awaitingStory) {
      return (
        <p role="status" className="py-16 text-center text-xl font-medium text-litale-ink">
          Opening your story…
        </p>
      );
    }
    // No story to work on: say so, instead of filling the screen with a sample.
    const missing = missingStory({ step: currentStep, story: activeStory });
    if (missing) {
      return <NoStoryYet reason={missing} onRecord={handleAddTale} onReview={() => goToStep('review')} />;
    }

    switch (currentStep) {
      case 'review':
        return (
          <ReviewScreen
            key={reviewKey}
            story={activeStory}
            preset={demoPresetByStory.current.get(activeStoryId) ?? null}
            userName={currentUser.name}
            onSaveDraft={handleSaveDraft}
            onPrepareForPictures={handlePrepareForPictures}
            onApprove={handleApproveDraft}
            onRecordAgain={handleAddTale}
            onDirtyChange={handleDirtyChange}
          />
        );
      case 'illustrate':
        return (
          <IllustrateScreen
            key={activeStoryId ?? 'new'}
            story={activeStory}
            voiceId={currentUser.voiceId}
            onDone={handleSaveIllustrations}
            onAutosave={handleAutosaveIllustrations}
            onDirtyChange={handleDirtyChange}
          />
        );
      case 'read':
        return (
          <ReadScreen
            stories={stories}
            isLoading={!storiesLoaded}
            loadError={storiesError}
            onRetryLoad={loadStories}
            activeStoryId={activeStoryId}
            voiceId={currentUser.voiceId}
            onSelectStory={handleSelectStory}
            onAddTale={handleAddTale}
            onUpdateCover={handleUpdateCover}
            onDeleteStory={handleDeleteStory}
          />
        );
      case 'record':
        return (
          <RecordScreen
            userName={currentUser.name}
            onSaveRecording={handleSaveRecording}
            onDirtyChange={handleDirtyChange}
          />
        );
      case HOME:
      default:
        return <LandingPage onStartRecording={() => goToStep('record')} onOpenStoryTree={() => goToStep('read')} />;
    }
  };

  return (
    <div className="min-h-screen">
      {/* The chosen scenery behind every screen (z-0, above the body's background):
          follows the TopNav theme toggle, and stays calm while a story is being made or read. */}
      <AmbientScenery scenery={scenery} theme={theme === 'dark' ? 'night' : 'day'} motionMode={sceneryMotion} />
      {/* Foreground UI layer, in front of the scenery. Toasts, dialogs and the book-opening
          overlay render outside it at z-40 and above, so they stay on top. */}
      <div className="relative z-10">
        <TopNav
          currentStep={currentStep}
          onStepChange={async (step) => {
            if (step !== currentStep && !(await confirmLeaveIfDirty())) return;
            setShowAuthScreen(false);
            setShowTutorial(false);
            goToStep(step);
          }}
          onOpenStoryTree={async () => {
            if (currentStep !== 'read' && !(await confirmLeaveIfDirty())) return;
            setShowAuthScreen(false);
            setShowTutorial(false);
            openStoryTree();
          }}
          theme={theme}
          onToggleTheme={toggleTheme}
          scenery={scenery}
          onSceneryChange={changeScenery}
          authUser={currentUser}
          isSignedIn={hasStoredSession}
          hideNav={hideTopNavLinks}
          onOpenSettings={authStatus === 'authenticated' ? () => setShowSettings(true) : null}
          onOpenTutorial={
            authStatus === 'authenticated' && !needsProfilePick
              ? () => {
                  setShowAuthScreen(false);
                  setShowTutorial((open) => !open);
                }
              : null
          }
        />
        <main
          id="main"
          ref={mainRef}
          tabIndex={-1}
          className="mx-auto max-w-7xl px-5 py-8 focus:outline-none focus-visible:ring-0 sm:px-8 sm:py-10"
        >
          {/* Keyed by step so each screen fades in gently when it appears. */}
          <div key={needsProfilePick ? 'profiles' : currentStep} className="animate-fade-in">
            {renderStep()}
          </div>
        </main>
        <SettingsDialog
          open={showSettings}
          onClose={() => setShowSettings(false)}
          activeProfile={activeProfile ?? currentUser}
          family={familyInfo}
          isSignedIn={hasStoredSession}
          onSwitchProfile={!needsProfilePick ? handleSwitchProfile : null}
          onOpenTutorial={
            !needsProfilePick
              ? () => {
                  setShowAuthScreen(false);
                  setShowTutorial(true);
                }
              : null
          }
          onTryDemo={!needsProfilePick ? handleTryDemo : null}
          onOpenAuth={!hasStoredSession ? () => setShowAuthScreen(true) : null}
          onSignOut={hasStoredSession ? handleSignOut : null}
        />
      </div>
    </div>
  );
}
