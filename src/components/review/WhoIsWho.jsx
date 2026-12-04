import { CHARACTER_DESIGNS, CHARACTER_LIFE_STAGES } from '../../domain/story';
import { DESIGN_LABELS, LIFE_STAGE_LABELS } from '../../constants/pictures';

function DesignToggle({ personId, label, value, disabled, onChange }) {
  return (
    <div role="radiogroup" aria-label={`${label}: female or male`} className="flex gap-2">
      {CHARACTER_DESIGNS.map((design) => {
        const checked = value === design;
        return (
          <button
            key={design}
            type="button"
            role="radio"
            aria-checked={checked}
            disabled={disabled}
            onClick={() => onChange(personId, { design })}
            className={`min-h-[44px] rounded-full border-2 px-4 text-base font-semibold transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${
              checked
                ? 'border-litale-forest bg-litale-forest text-litale-on-forest'
                : 'border-litale-forest bg-litale-card text-litale-forest hover:bg-litale-mint'
            }`}
          >
            {DESIGN_LABELS[design]}
          </button>
        );
      })}
    </div>
  );
}

/**
 * "Who is who" for one scene: the parent picks a built-in character (female or male) and an
 * age for each person in it. Choices are shared, so a person set once is set in every scene.
 *
 * Props
 *  - people: [{ id, label }] for this scene
 *  - cast: { [id]: { design, lifeStage } }
 *  - disabled: true while a picture is being made
 *  - onChange(id, { design?, lifeStage? })
 */
export default function WhoIsWho({ people, cast, disabled, onChange }) {
  if (people.length === 0) {
    return <p className="text-lg">No people in this scene. The picture is drawn from the details.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {people.map((person) => {
        const choice = cast[person.id] ?? {};
        const selectId = `age-${person.id}`;
        return (
          <li
            key={person.id}
            className="flex flex-col gap-3 rounded-2xl bg-litale-wash p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="text-lg font-semibold capitalize">{person.label}</span>
            <div className="flex flex-wrap items-center gap-3">
              <DesignToggle
                personId={person.id}
                label={person.label}
                value={choice.design}
                disabled={disabled}
                onChange={onChange}
              />
              <label htmlFor={selectId} className="sr-only">
                Age of {person.label}
              </label>
              <select
                id={selectId}
                value={choice.lifeStage ?? ''}
                disabled={disabled}
                onChange={(e) => onChange(person.id, { lifeStage: e.target.value || null })}
                className="min-h-[44px] rounded-full border-2 border-litale-forest bg-litale-card px-4 text-base font-semibold text-litale-forest disabled:opacity-60"
              >
                <option value="">Choose age</option>
                {CHARACTER_LIFE_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {LIFE_STAGE_LABELS[stage]}
                  </option>
                ))}
              </select>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
