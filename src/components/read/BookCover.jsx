import { PencilIcon } from '../icons';
import SceneArtwork from '../assets/SceneArtwork';
import StoryBookCover from '../assets/StoryBookCover';
import { coverStyleFor, getSticker } from '../../constants/covers';
import { isDemoStory } from '../../domain/story';

/** A die-cut sticker stuck on a cover (the artwork carries its own white edge). */
export function CoverSticker({ stickerId, className = 'h-9 w-9' }) {
  const sticker = getSticker(stickerId);
  if (!sticker) return null;
  return (
    <img
      src={sticker.src}
      alt=""
      aria-hidden="true"
      draggable="false"
      className={`block shrink-0 drop-shadow-[1px_2px_0_rgba(30,41,35,0.2)] ${className}`}
    />
  );
}

/** Story → the props StoryBookCover needs (colours, Scene 1 art, sticker, draft badge). */
function coverProps(story) {
  const cover = coverStyleFor(story);
  const firstScene = story.scenes?.[0];
  return {
    title: story.title,
    author: story.narratorName ?? 'Lola',
    coverColor: cover.bg,
    textColor: cover.text,
    // Demo books show their own first page (a light <img>, not the full coloring board).
    illustration: story.demoPages?.[firstScene?.id] ? (
      <img src={story.demoPages[firstScene.id]} alt="" draggable="false" className="h-full w-full bg-white object-contain" />
    ) : firstScene ? (
      <SceneArtwork
        sceneId={firstScene.id}
        title={firstScene.title}
        customDrawingData={story.illustrations?.[firstScene.id]}
        compact
      />
    ) : (
      <span className="flex h-full w-full items-center justify-center bg-[#F4F9F0] text-[#2B6E38]">
        <PencilIcon aria-hidden="true" className="h-7 w-7" strokeWidth={2} />
      </span>
    ),
    sticker: story.cover?.sticker ? <CoverSticker stickerId={story.cover.sticker} className="h-8 w-8" /> : null,
    badge: !story.scenes?.length ? (
      <span className="inline-block -rotate-3 rounded-sm border border-[#1B2E20] bg-[#FCE89B] px-1.5 text-xs font-bold text-[#1B2E20]">
        Draft
      </span>
    ) : isDemoStory(story) ? (
      <span className="inline-block -rotate-3 rounded-sm border border-[#1B2E20] bg-white px-1.5 text-xs font-bold text-[#1B2E20]">
        Demo
      </span>
    ) : null,
  };
}

/** Static cover, used as the live preview in "Customize Cover". */
export function CoverFace({ story, className = '' }) {
  return <StoryBookCover {...coverProps(story)} className={className} />;
}

/** A book standing on the Family Story Tree shelf. */
export default function BookCover({ story, isReading, onOpen, onRename }) {
  const narrator = story.narratorName ?? 'Lola';
  const needsReview = !story.scenes?.length;

  return (
    <StoryBookCover
      {...coverProps(story)}
      isSelected={isReading}
      onSelect={onOpen}
      onEditTitle={isDemoStory(story) ? null : onRename}
      ariaLabel={`${story.title}, told by ${narrator}${isDemoStory(story) ? ', demo book' : ''}${isReading ? ', now reading' : ''}${needsReview ? ', needs review' : ''}`}
    />
  );
}
