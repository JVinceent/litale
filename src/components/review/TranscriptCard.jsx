import { CheckIcon, CloseIcon, PencilIcon } from '../icons';
import Card from '../ui/Card';
import Eyebrow from '../ui/Eyebrow';
import PillButton from '../ui/PillButton';
import SkeletonLines from './SkeletonLines';

/**
 * Left column: the storyteller's own words, exactly as they were spoken.
 * "Edit Transcript" turns them into one textarea (blank line = new paragraph),
 * with Save / Cancel right inside the card.
 *
 * Controlled: `editText` is null when not editing.
 */
export default function TranscriptCard({ userName, paragraphs, editText, onEdit, onChangeEdit, onSave, onCancel, disabled }) {
  const isEditing = editText !== null;

  return (
    <Card aria-labelledby="transcript-heading" className="flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Eyebrow>
          <span id="transcript-heading">{userName}&apos;s words (transcript)</span>
        </Eyebrow>
        {!isEditing && (
          <PillButton variant="secondary" size="sm" icon={PencilIcon} onClick={onEdit} disabled={!paragraphs || disabled}>
            Edit Transcript
          </PillButton>
        )}
      </div>

      {!paragraphs ? (
        <SkeletonLines count={8} />
      ) : isEditing ? (
        <div className="mt-5 flex flex-1 animate-fade-in flex-col gap-4">
          <label htmlFor="transcript-editor" className="text-base font-semibold text-litale-forest-muted">
            Fix any words Pagong heard wrong. Leave an empty line between paragraphs.
          </label>
          <textarea
            id="transcript-editor"
            lang="fil"
            value={editText}
            onChange={(e) => onChangeEdit(e.target.value)}
            rows={12}
            spellCheck
            className="min-h-[280px] w-full flex-1 resize-y rounded-2xl border-2 border-litale-forest bg-litale-card px-4 py-3 text-lg leading-relaxed text-litale-ink focus:outline-none"
          />
          <div className="flex flex-wrap justify-end gap-3">
            <PillButton variant="secondary" size="md" icon={CloseIcon} onClick={onCancel}>
              Cancel
            </PillButton>
            <PillButton variant="primary" size="md" icon={CheckIcon} onClick={onSave}>
              Save Transcript
            </PillButton>
          </div>
        </div>
      ) : (
        <div lang="fil" className="mt-5 flex animate-fade-in flex-col gap-4 text-lg leading-relaxed text-litale-ink/85">
          {paragraphs.map((paragraph, i) => (
            <p key={`${i}-${paragraph.slice(0, 24)}`}>{paragraph}</p>
          ))}
        </div>
      )}
    </Card>
  );
}
