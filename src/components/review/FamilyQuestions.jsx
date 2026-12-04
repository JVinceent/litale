import { MessageCircleQuestion } from 'lucide-react';
import Card from '../ui/Card';
import Eyebrow from '../ui/Eyebrow';

/**
 * Questions about the story for the parent, such as a word that may have been heard wrongly or
 * a place the story did not say. Nothing is changed for them: the parent fixes the words in the
 * draft above, or the details in a scene's popup, before making pictures.
 *
 * `questions` comes from the story's notes (at most 6). Nothing is shown when there are none.
 */
export default function FamilyQuestions({ questions }) {
  if (!Array.isArray(questions) || questions.length === 0) return null;

  return (
    <Card aria-labelledby="family-questions-heading" className="flex animate-fade-in flex-col gap-4">
      <div className="flex items-start gap-4">
        <MessageCircleQuestion aria-hidden="true" className="h-8 w-8 shrink-0 text-litale-forest" strokeWidth={2.5} />
        <div>
          <Eyebrow>Before the pictures</Eyebrow>
          <h2 id="family-questions-heading" className="mt-2 text-2xl font-bold leading-snug">
            A few things to check
          </h2>
          <p className="mt-1 text-lg leading-relaxed text-litale-ink/85">
            Fix anything that is wrong in the story or in a scene. You can skip what is already right.
          </p>
        </div>
      </div>
      <ul className="flex flex-col gap-3">
        {questions.map((question) => (
          <li
            key={question}
            className="rounded-2xl border border-litale-card-line bg-litale-wash px-5 py-3 text-lg leading-relaxed"
          >
            {question}
          </li>
        ))}
      </ul>
    </Card>
  );
}
