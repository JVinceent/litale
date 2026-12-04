/**
 * ScenePromptBuilder port adapter for GPT Image 2.6 ("workflow C"): the storyteller's own words
 * for the scene, plus the checked facts from story understanding, plus the family's style pages.
 *
 *   build(scene, storyCharacters, cast) -> { prompt, references: [], characters, notes, styleSet }
 *
 * - The style comes from the reference images (`styleSet`: 'people' or 'animals'), loaded by
 *   the StylePages port, and from the page style words below.
 * - A person's age and man/woman come from the family's cast (Who is who) when it is given,
 *   otherwise from story understanding. Animals and plants need no cast.
 * - Tested on the bangka, jeep and Pip stories: the right people, ages and giver in 9 of 9 pages.
 */
import { PAGE_STYLE } from './scenePromptBuilder.js';

const swap = (text, from, to) => {
  if (!text.includes(from)) throw new Error(`PAGE_STYLE changed; update storyWordsPromptBuilder: "${from}"`);
  return text.replace(from, to);
};

// The same page style, with grown-ups drawn as grown-ups and a plainer background.
export const STORY_PAGE_STYLE = swap(
  swap(PAGE_STYLE,
    'Chubby characters with big round heads, short bodies,',
    'Cute characters with rounded heads; grown-ups have taller adult bodies and children are small,'),
  'Simple background only: puffy clouds, soft round hills, round bushes and small tufts of grass.',
  'Simple background with only a few big simple shapes.',
);

export const COPY_STYLE = 'Copy the drawing style of the reference images exactly: the same line thickness, the same faces (tiny dot eyes, small mouth, cheek marks), the same simple shapes and the same amount of white space. The reference images show the style only. Do not copy their people, objects or scenes.';
const NO_TEXT = 'No text, letters, numbers or watermarks.';

const AGE_WORD = { infant: 'baby', child: 'child', teen: 'teenage', young_adult: 'young', adult: '', middle_aged: 'middle-aged', elderly: 'elderly' };
const YEARS = { infant: 'a baby', child: 'about 8 years old', teen: 'about 15 years old', young_adult: 'about 20 years old', adult: 'about 30 years old', middle_aged: 'about 45 years old', elderly: 'about 70 years old' };
const DESIGN_GENDER = { female: 'woman', male: 'man' };

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const plain = (v) => (typeof v === 'string' ? v.trim() : '');

/** "the young man", "the child", "the turtle"; unknown grown-ups are drawn from the back. */
function labelFor(person, age, gender) {
  if (person.kind && person.kind !== 'person') return `the ${plain(person.role) || 'animal'}`.toLowerCase();
  const young = age === 'infant' || age === 'child';
  const who = young
    ? ({ woman: 'girl', man: 'boy' }[gender] ?? '')
    : (gender === 'woman' || gender === 'man' ? gender : 'person');
  const words = ['the', AGE_WORD[age], who || (young ? '' : 'person')].filter(Boolean);
  if (words.length === 1) words.push('person');
  const label = words.join(' ');
  return !young && gender !== 'woman' && gender !== 'man' ? `${label} seen from the back` : label;
}

export function createStoryWordsPromptBuilder() {
  return { build: buildStoryWordsPrompt };
}

export function buildStoryWordsPrompt(scene, storyCharacters = [], cast = {}) {
  const words = plain(scene.text);
  if (!words) throw new Error(`Scene ${scene.position}: the story words are empty.`);
  const details = scene.details ?? {};
  const byId = new Map(storyCharacters.map((p) => [p.id, p]));
  // Each person once: someone listed twice is one person doing both actions.
  const unique = new Map();
  for (const c of scene.characters ?? []) {
    const first = unique.get(c.character_id);
    if (!first) unique.set(c.character_id, { ...c });
    else if (plain(c.action)) first.action = [plain(first.action), plain(c.action)].filter(Boolean).join(' and ');
  }
  const inScene = [...unique.values()].map((c) => {
    const person = byId.get(c.character_id) ?? { id: c.character_id, role: 'person', kind: 'person' };
    const chosen = cast[c.character_id] ?? {};
    const modelAge = details.when === 'today' ? person.ageNow : person.ageThen;
    // The family's choice wins; story understanding fills in the rest.
    const age = chosen.lifeStage ?? (modelAge && modelAge !== 'unknown' && modelAge !== 'not_shown' ? modelAge : c.life_stage);
    const gender = DESIGN_GENDER[chosen.design] ?? person.gender;
    return { c, person, age, gender, design: chosen.design };
  });

  // Labels, with "another" when two people would get the same label.
  const seen = new Map();
  for (const x of inScene) {
    let label = labelFor(x.person, x.age, x.gender);
    if (seen.has(label)) label = label.replace(/^the /, 'another ');
    seen.set(label, true);
    x.label = label;
  }
  const label = new Map(inScene.map((x) => [x.c.character_id, x.label]));
  const narrator = storyCharacters.find((p) => /narrator|storyteller/i.test(p.role ?? ''));
  // Ids and names in the model's phrases become the same labels used everywhere else.
  const name = (phrase) => storyCharacters
    .reduce((t, p) => (p.name && label.has(p.id) ? t.split(p.name).join(label.get(p.id)) : t), plain(phrase))
    .replace(/\bchar_\d{3}\b/g, (id) => label.get(id) ?? 'someone')
    .replace(/\b(the )?narrator\b/gi, label.get(narrator?.id) ?? 'the storyteller');

  const everyoneIsAnimal = inScene.length > 0 && inScene.every((x) => x.person.kind && x.person.kind !== 'person');
  const anyAnimal = inScene.some((x) => x.person.kind && x.person.kind !== 'person');
  const labels = inScene.map((x) => x.label);
  const facts = [
    anyAnimal
      ? `Only these characters: ${labels.join(', ')}.${everyoneIsAnimal ? ' No people.' : ''}`
      : `Exactly ${labels.length} ${labels.length === 1 ? 'person' : 'people'}: ${labels.join(', ')}. Nobody else.`,
    `Each character appears only once. Show only the main action${plain(details.mainAction) ? `: ${name(details.mainAction)}` : ''}.`,
    narrator && label.has(narrator.id)
      ? `"I", "me", "my", "ako" and "ko" in the story mean ${label.get(narrator.id)}.`
      : 'The storyteller is not in this picture.',
    ...inScene.map(({ person, age, label: who }) => {
      const bits = [
        YEARS[age] && `is ${YEARS[age]}`,
        plain(person.look) && `has ${plain(person.look)}`,
        (!person.kind || person.kind === 'person') && plain(person.outfit || person.clothing) && `wears ${plain(person.outfit || person.clothing)}`,
      ].filter(Boolean);
      return bits.length ? `${cap(who)} ${bits.join(', ')}.` : '';
    }),
    labels.some((l) => /\b(man|woman)\b/.test(l)) && 'Grown-ups have adult bodies and adult faces, clearly taller than a child.',
    ...inScene.map(({ c, label: who }) => plain(c.action) && `${cap(who)} ${name(c.action)}${plain(c.where) ? `, ${name(c.where)}` : ''}.`),
    details.handOver?.thing && label.has(details.handOver.from) && label.has(details.handOver.to) &&
      `${cap(label.get(details.handOver.from))} gives the ${details.handOver.thing} to ${label.get(details.handOver.to)}.`,
    details.weather?.status === 'said' && plain(details.weather.value) && `Weather: ${plain(details.weather.value)}.`,
    details.timeOfDay?.status === 'said' && plain(details.timeOfDay.value) && `Time: ${plain(details.timeOfDay.value)}.`,
    details.place && details.place.status !== 'none' && plain(details.place.value) && `Place: ${plain(details.place.value)}.`,
  ].filter(Boolean).join(' ').replace(/\s+/g, ' ');

  const prompt = `${COPY_STYLE} ${STORY_PAGE_STYLE} Draw this moment from a grandparent's story: "${words}" Draw only what happens in this moment, nothing planned for the future. Facts: ${facts} ${NO_TEXT}`;

  const notes = inScene
    .filter((x) => cast[x.c.character_id]?.lifeStage && x.c.life_stage && x.c.life_stage !== 'unknown' && x.c.life_stage !== cast[x.c.character_id].lifeStage)
    .map((x) => `Scene ${scene.position}: ${x.c.character_id} is drawn as ${cast[x.c.character_id].lifeStage}; the model suggested ${x.c.life_stage}.`);

  return {
    prompt,
    references: [], // the style pages are loaded through the StylePages port
    characters: inScene.map((x) => ({ characterId: x.c.character_id, design: x.design, lifeStage: x.age })),
    notes,
    styleSet: everyoneIsAnimal ? 'animals' : 'people',
  };
}
