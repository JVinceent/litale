import { Users } from 'lucide-react';
import Card from '../ui/Card';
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
            className={`min-h-[48px] rounded-full border-2 px-5 text-lg font-semibold transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${
              checked
                ? 'border-litale-forest bg-litale-forest text-white'
                : 'border-litale-forest bg-white text-litale-forest hover:bg-litale-mint'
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
 * "Who is who": for each person in the story, the parent picks one of the built-in
 * characters (female or male) and an age.
 *
 * Props
 *  - people: [{ id, label }] from listStoryPeople(story)
 *  - cast: { [id]: { design, lifeStage } }
 *  - disabled: true while a picture is being made
 *  - onChange(id, { design?, lifeStage? })
 */
export default function CastPicker({ people, cast, disabled, onChange }) {
  return (
    <Card>
      <div className="flex items-center gap-3">
        <Users aria-hidden="true" className="h-7 w-7 text-litale-forest" strokeWidth={2.25} />
        <h2 className="text-2xl font-bold">Who is who?</h2>
      </div>

      {people.length === 0 ? (
        <p className="mt-4 text-lg">
          This story has no people to choose. The pictures will be drawn from the scene words.
        </p>
      ) : (
        <>
          <p className="mt-2 text-lg">Pick a character and an age for each person in the story.</p>
          <ul className="mt-5 flex flex-col gap-4">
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
                      className="min-h-[48px] rounded-full border-2 border-litale-forest bg-white px-4 text-lg font-semibold text-litale-forest disabled:opacity-60"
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
        </>
      )}
    </Card>
  );
}
