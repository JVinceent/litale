import { CheckIcon, CloseIcon, PencilIcon } from '../icons';
import Card from '../ui/Card';
import PillButton from '../ui/PillButton';
import LanguageToggle from '../ui/LanguageToggle';
import SkeletonLines from './SkeletonLines';
import { getLanguage } from '../../constants/languages';

/**
 * Right column: the simplified Grade 1–3 story, one sentence per scene, in
 * English or Tagalog. In edit mode each sentence becomes a textarea in the
 * exact same box, and the textarea grows with its text (mirrored by an
 * invisible copy) so nothing jumps. Both languages can be edited in one go.
 */
export default function DraftCard({
  scenes,
  language,
  onChangeLanguage,
  isEditing,
  onEdit,
  onSave,
  onCancel,
  onChangeScene,
  disabled,
}) {
  // Backend stories have one version (the storyteller's words), so there is nothing to switch.
  const isBilingual = Boolean(scenes?.some((scene) => typeof scene.textTl === 'string'));
  const lang = getLanguage(isBilingual ? language : 'en');

  return (
    <Card aria-labelledby="draft-heading" className="flex flex-col">
      {/* The title is for screen readers only; the language switch and Edit Story share one row. */}
      <h2 id="draft-heading" className="sr-only">
        Story draft · Grade 1–3 level
      </h2>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {isBilingual && (
          <LanguageToggle value={language} onChange={onChangeLanguage} options={['tl', 'en']} label="Draft language" />
        )}
        {!isEditing && (
          <PillButton
            variant="secondary"
            size="sm"
            icon={PencilIcon}
            onClick={onEdit}
            disabled={!scenes || disabled}
            className="ml-auto"
          >
            Edit Story
          </PillButton>
        )}
      </div>

      {scenes ? (
        <ol key={lang.id} lang={isBilingual ? lang.htmlLang : 'fil'} className="mt-5 flex animate-fade-in flex-col gap-3">
          {scenes.map((scene, index) => {
            const fieldId = `scene-${lang.id}-${scene.id}`;
            const value = scene[lang.field] ?? '';
            return (
              <li key={scene.id}>
                <label
                  htmlFor={isEditing ? fieldId : undefined}
                  className="text-base font-semibold text-litale-forest-muted"
                >
                  Scene {index + 1}
                  {isEditing && isBilingual && <span className="sr-only"> ({lang.label})</span>}
                </label>
                <div
                  className={`mt-1 grid rounded-2xl border-2 px-4 py-3 text-xl font-medium leading-relaxed transition-colors duration-200 ${
                    isEditing ? 'border-litale-forest bg-litale-card' : 'border-transparent bg-litale-wash'
                  }`}
                >
                  {isEditing ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="invisible col-start-1 row-start-1 whitespace-pre-wrap break-words"
                      >
                        {value}{' '}
                      </span>
                      <textarea
                        id={fieldId}
                        value={value}
                        onChange={(e) => onChangeScene(scene.id, lang.field, e.target.value)}
                        rows={1}
                        className="col-start-1 row-start-1 resize-none overflow-hidden bg-transparent text-litale-ink focus:outline-none"
                      />
                    </>
                  ) : (
                    <p className="col-start-1 row-start-1 whitespace-pre-wrap break-words">
                      {value || <span className="italic text-litale-ink/60">No {lang.label} sentence yet.</span>}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <SkeletonLines count={8} />
      )}

      {isEditing && (
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <PillButton variant="secondary" size="md" icon={CloseIcon} onClick={onCancel}>
            Cancel
          </PillButton>
          <PillButton variant="primary" size="md" icon={CheckIcon} onClick={onSave}>
            Save Changes
          </PillButton>
        </div>
      )}
    </Card>
  );
}
