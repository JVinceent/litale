import { PencilLine } from 'lucide-react';
import SceneArtwork from '../assets/SceneArtwork';
import StoryBookCover from '../assets/StoryBookCover';
import { coverStyleFor, getSticker } from '../../constants/covers';

/** Round sticker/emblem stuck on a cover. */
export function CoverSticker({ stickerId, className = 'h-9 w-9' }) {
  const sticker = getSticker(stickerId);
  if (!sticker) return null;
  const Icon = sticker.icon;
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full border-2 border-[#1E2923]/30 bg-white shadow-[1px_2px_0_rgba(30,41,35,0.2)] ${className}`}
    >
      <Icon aria-hidden="true" className="h-[62%] w-[62%]" style={{ color: sticker.color }} strokeWidth={2.25} />
    </span>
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
    illustration: firstScene ? (
      <SceneArtwork
        sceneId={firstScene.id}
        title={firstScene.title}
        customDrawingData={story.illustrations?.[firstScene.id]}
      />
    ) : (
      <span className="flex h-full w-full items-center justify-center bg-[#F4F9F0] text-[#2B6E38]">
        <PencilLine aria-hidden="true" className="h-7 w-7" strokeWidth={2} />
      </span>
    ),
    sticker: story.cover?.sticker ? <CoverSticker stickerId={story.cover.sticker} className="h-8 w-8" /> : null,
    badge: !story.scenes?.length ? (
      <span className="inline-block -rotate-3 rounded-sm border border-[#1B2E20] bg-[#FCE89B] px-1.5 text-xs font-bold text-[#1B2E20]">
        Draft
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
      onEditTitle={onRename}
      ariaLabel={`${story.title}, told by ${narrator}${isReading ? ', now reading' : ''}${needsReview ? ', needs review' : ''}`}
    />
  );
}
