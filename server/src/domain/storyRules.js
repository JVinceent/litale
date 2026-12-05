/**
 * Story rules: checks and fixes on what the language model understood, before anything is drawn.
 * Pure functions, no network or storage. The model gives each fact with its proof (a sentence
 * number or the exact words); these rules keep a fact only when its proof is really there.
 *
 *   pickScenes(rawScenes, sentenceCount)      -> { scenes, planned, fixes }
 *   buildStoryUnderstanding({ sentences, scenes, understanding, words, title, planned, fixes })
 *     -> { title, characters, scenes, notes }   in the shape `validateAndPrepareScenes` expects
 */

import { MAX_SCENES } from './entities.js';

const GROWN = ['young_adult', 'adult', 'middle_aged', 'elderly'];

// Gendered words that prove a woman or a man (Tagalog and English).
const WOMAN_WORDS = /\b(dalaga|chinita|morena|miss|maam|ma am|babae|lola|nanay|inay|ate)\b/;
const MAN_WORDS = /\b(binata|binatang|chinito|moreno|lalaki|lalaking|lolo|tatay|kuya)\b/;
// Words that start a new time, so the earlier weather no longer holds.
const NEW_TIME = /\b(kinabukasan|isang (araw|umaga|gabi|hapon)|one day|next|after|pagkatapos ng|noong|hanggang ngayon|ngayon)\b/;

/** Lower case, letters and numbers only, single spaces. Used to compare words with the story. */
export const normalize = (value) =>
  String(value ?? '').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Old six life stages used by the app and the cast picker. */
export function toLifeStage(ageGroup) {
  if (ageGroup === 'young_adult') return 'adult';
  if (['infant', 'child', 'teen', 'adult', 'middle_aged', 'elderly'].includes(ageGroup)) return ageGroup;
  return 'unknown';
}

/**
 * Keeps only events that happened (planned and background lines are not drawn), one scene per
 * starting sentence, in story order, at most MAX_SCENES. Each scene runs until the next one starts.
 */
export function pickScenes(rawScenes, sentenceCount) {
  const fixes = [];
  const byFirst = new Map();
  for (const s of rawScenes ?? []) {
    if (s.kind !== 'happened' || !(s.first_sentence >= 1 && s.first_sentence <= sentenceCount)) continue;
    if (byFirst.has(s.first_sentence)) fixes.push(`joined two scenes that start at sentence ${s.first_sentence}`);
    else byFirst.set(s.first_sentence, s);
  }
  const kept = [...byFirst.values()].sort((a, b) => a.first_sentence - b.first_sentence);
  if (kept.length > MAX_SCENES) fixes.push(`kept the first ${MAX_SCENES} of ${kept.length} scenes`);
  const scenes = kept.slice(0, MAX_SCENES).map((s, i, all) => ({
    n: i + 1,
    moment: s.moment,
    first: s.first_sentence,
    start: i === 0 ? 1 : s.first_sentence,
    end: i + 1 < all.length ? all[i + 1].first_sentence - 1 : sentenceCount,
  }));
  const planned = (rawScenes ?? []).filter((s) => s.kind === 'planned').map((s) => s.moment);
  return { scenes, planned, fixes };
}

/** Fixes people facts that have no proof in the story. Changes `people` in place. */
function checkPeople(people, wholeStory, fixes) {
  const byId = new Map(people.map((p) => [p.id, p]));
  for (const p of people) {
    const partner = byId.get(p.couple_with);
    if (partner && !partner.couple_with) partner.couple_with = p.id;
    if (p.couple_with && !partner) p.couple_with = null;
  }
  for (const p of people) {
    if (p.kind === 'person' && p.gender === 'unknown') {
      const clues = normalize(`${p.known_look} ${p.role} ${p.name ?? ''}`);
      const word = clues.match(WOMAN_WORDS)?.[0] ?? clues.match(MAN_WORDS)?.[0];
      if (word) {
        p.gender = WOMAN_WORDS.test(word) ? 'woman' : 'man';
        p.gender_proof = word;
        fixes.push(`${p.id}: "${word}" means a ${p.gender}`);
      }
    }
    if (/listener|\bapo\b/i.test(p.role)) fixes.push(`${p.id}: the listener (${p.role}) should not be drawn`);
    // "Lolo" and "Lola" say who they are today, not their age in an old memory.
    if (p.then === 'elderly' && /\blol[oa]\b|grand/i.test(`${p.role} ${p.name ?? ''}`) && !/matanda|senior|ulyanin/.test(wholeStory)) {
      p.then = 'young_adult';
      fixes.push(`${p.id}: elderly in the memory only because of lolo/lola -> young adult`);
    }
    if (p.couple_with && !GROWN.includes(p.then)) {
      fixes.push(`${p.id}: ${p.then} in a love story -> young adult`);
      p.then = 'young_adult';
    }
    const proven = normalize(p.gender_proof) && wholeStory.includes(normalize(p.gender_proof));
    if (p.kind === 'person' && ['woman', 'man'].includes(p.gender) && !proven && !p.couple_with) {
      fixes.push(`${p.id}: gender "${p.gender}" had no proof ("${p.gender_proof}") -> unknown`);
      p.gender = 'unknown';
    }
  }
}

/** Fixes one scene's facts that have no proof. Changes `facts` in place. */
function checkScene(scene, facts, people, sentences, fixes) {
  const known = new Set(people.map((p) => p.id));
  const inScene = sentences.map(normalize).slice(scene.start - 1, scene.end);
  // One entry per person. A person listed twice (two actions joined into one scene) keeps both
  // actions, so they are drawn once, doing both, and nobody turns into "another man".
  const once = new Map();
  for (const p of facts.people.filter((x) => known.has(x.id))) {
    const first = once.get(p.id);
    if (!first) once.set(p.id, { ...p });
    else {
      first.does = `${first.does} and ${p.does}`;
      fixes.push(`scene ${scene.n}: ${p.id} was listed twice -> one person doing both`);
    }
  }
  facts.people = [...once.values()];
  facts.emotions = facts.emotions.filter((m) => {
    const quote = normalize(m.quote);
    const ok = Boolean(quote) && known.has(m.person) && inScene.some((s) => s.includes(quote));
    if (!ok) fixes.push(`scene ${scene.n}: dropped "${m.emotion}" without proof ("${m.quote}")`);
    return ok;
  });
  for (const key of ['place', 'time_of_day', 'weather']) {
    if (facts[key].status === 'said' && !(facts[key].sentence >= 1 && facts[key].sentence <= sentences.length)) {
      facts[key].status = 'guess';
      fixes.push(`scene ${scene.n}: ${key} had no proof -> guess`);
    }
  }
  // The thing given is always drawn.
  const hand = facts.hand_over;
  if (hand?.thing && !facts.objects.some((o) => normalize(o.thing).includes(normalize(hand.thing)) || normalize(hand.thing).includes(normalize(o.thing)))) {
    facts.objects.unshift({ thing: hand.thing, status: 'guess' });
  }
  facts.objects = facts.objects.slice(0, 3);
}

const AGE_CHOICES = [
  { label: 'Child', value: 'child' },
  { label: 'Teen', value: 'teen' },
  { label: 'Adult', value: 'adult' },
  { label: 'Middle-aged', value: 'middle_aged' },
  { label: 'Elderly', value: 'elderly' },
];
const YES = { label: 'Yes', value: 'yes' };
const NO = { label: 'No', value: 'no' };
const MAX_ASKS = 5;

/**
 * Questions for the parent, most useful first: man or woman, then ages, then misheard words,
 * then places and things.
 * - `questions`: plain sentences, at most 6 (kept for older screens and stored stories).
 * - `asks`: what Toto asks, at most 5, only what changes the picture, each with answer choices.
 *   ids: word:<maybe>, gender:char_00x, age:couple, place:<n>, objects:<n>.
 */
function familyQuestions({ people, unclear, scenes, planned, ids }) {
  const asked = new Set();
  const questions = [];
  const asks = [];
  const ask = (key, q, toto = null) => {
    if (asked.has(key)) return;
    asked.add(key);
    questions.push(q);
    if (toto) asks.push({ id: key, text: q, ...toto });
  };
  const charId = (id) => ids.get(id) ?? id;

  // Man or woman first: it changes who is drawn, and the story often doesn't say.
  for (const p of people.filter((x) => x.kind === 'person' && x.gender === 'unknown')) {
    const young = p.then === 'infant' || p.then === 'child';
    ask(`gender:${charId(p.id)}`, young ? `Is the ${p.role} a boy or a girl?` : `Is the ${p.role} a man or a woman? (Drawn from the back.)`, {
      kind: 'gender',
      characterIds: [charId(p.id)],
      choices: young
        ? [{ label: 'Girl', value: 'female' }, { label: 'Boy', value: 'male' }]
        : [{ label: 'Woman', value: 'female' }, { label: 'Man', value: 'male' }],
    });
  }
  const couple = people.find((p) => p.couple_with);
  const partner = couple && people.find((p) => p.id === couple.couple_with);
  if (couple && partner) {
    ask('age:couple', `How old were the ${couple.role} and the ${partner.role} at that time? (We drew them as grown-ups.)`, {
      kind: 'age',
      characterIds: [charId(couple.id), charId(partner.id)],
      choices: AGE_CHOICES,
    });
  }
  // Misheard words after who is who: a wrong man or woman is the bigger mistake in a picture.
  for (const u of unclear.filter((x) => x.changes_picture)) {
    ask(`word:${normalize(u.maybe)}`, `I heard "${u.word.trim()}". Did you mean "${u.maybe}"?`, {
      kind: 'word',
      word: u.word.trim(),
      maybe: u.maybe,
      choices: [{ label: `Yes, "${u.maybe}"`, value: 'yes' }, { label: `No, keep "${u.word.trim()}"`, value: 'no' }],
    });
  }
  for (const s of scenes) {
    if (s.facts.place.status === 'none') {
      ask(`place:${s.n}`, `Scene ${s.n}: where did this happen?`, { kind: 'place', scene: s.n, choices: [] });
    } else if (s.facts.place.status === 'guess') {
      ask(`place:${s.n}`, `Scene ${s.n}: was this at ${s.facts.place.value}?`, { kind: 'place', scene: s.n, choices: [YES] });
    }
    const guessed = s.facts.objects.filter((o) => o.status === 'guess').map((o) => o.thing);
    if (guessed.length) {
      ask(`objects:${s.n}`, `Scene ${s.n}: is it okay to draw ${guessed.join(' and ')}?`, {
        kind: 'objects', scene: s.n, things: guessed, choices: [YES, NO],
      });
    }
  }
  // Not for Toto: they do not change the picture.
  if (planned.length) ask('planned', `Has this happened yet: ${planned[0]}?`);
  if (scenes.length < MAX_SCENES) ask('more', 'What happened before or after this?');
  return { questions: questions.slice(0, 6), asks: asks.slice(0, MAX_ASKS) };
}

/**
 * Turns the model's three answers into the story shape the app stores: story characters with ids
 * char_001..., scenes with the old fields (characters, setting, time, objects, visual) plus
 * `details`, and `notes` for the parent (questions, misheard words, plans, fixes, warnings).
 */
export function buildStoryUnderstanding({ sentences, scenes, understanding, words = [], title = '', planned = [], fixes = [] }) {
  const u = structuredClone(understanding);
  const allFixes = [...fixes];
  const warnings = [];
  const N = sentences.length;
  const normalized = sentences.map(normalize);
  const wholeStory = normalized.join(' ');

  // Misheard words from the separate check, when the word is really in that sentence.
  for (const w of words) {
    if (!(w.sentence >= 1 && w.sentence <= N)) continue;
    if (!normalized[w.sentence - 1].includes(normalize(w.word)) || normalize(w.word) === normalize(w.maybe)) continue;
    if (u.unclear.some((x) => normalize(x.word) === normalize(w.word))) continue;
    u.unclear.push({ sentence: w.sentence, word: w.word, maybe: w.maybe, changes_picture: w.matters });
  }

  checkPeople(u.people, wholeStory, allFixes);

  const kept = [];
  for (const scene of scenes) {
    const facts = u.scenes.find((s) => s.scene === scene.n);
    if (!facts) { warnings.push(`scene ${scene.n} was not explained`); continue; }
    checkScene(scene, facts, u.people, sentences, allFixes);
    kept.push({ ...scene, facts });
  }
  // Rain keeps falling in the next scene unless the story moves to a new time.
  kept.forEach((s, i) => {
    const before = kept[i - 1]?.facts.weather;
    if (i && /rain/i.test(before.value) && !s.facts.weather.value && !NEW_TIME.test(normalized[s.first - 1])) {
      s.facts.weather = { ...before, status: 'guess' };
      allFixes.push(`scene ${s.n}: rain continues`);
    }
  });
  for (const p of u.people) {
    if (p.work && /^(a )?plain (top|shirt|blouse|t-shirt)( with| and|,)/i.test(p.outfit) && !/towel|apron|uniform|cap|nurs|hat|coat|badge|vest/i.test(p.outfit)) {
      warnings.push(`${p.id}: works as "${p.work}" but the clothes are plain`);
    }
  }

  // Story-local ids p1, p2... become char_001, char_002... everywhere.
  const ids = new Map(u.people.map((p, i) => [p.id, `char_${String(i + 1).padStart(3, '0')}`]));
  const swapIds = (value) => String(value ?? '').replace(/\bp\d+\b/g, (id) => ids.get(id) ?? id);
  const plain = (value) => String(value ?? '').trim();

  const characters = u.people.map((p) => ({
    id: ids.get(p.id),
    role: p.role,
    name: p.name,
    clothing: plain(p.outfit) || null,
    kind: p.kind,
    gender: p.gender,
    genderProof: plain(p.gender_proof),
    knownLook: plain(p.known_look),
    look: plain(p.look),
    outfit: plain(p.outfit),
    outfitStatus: p.outfit_status,
    work: plain(p.work),
    ageThen: p.then,
    ageNow: p.now,
    coupleWith: p.couple_with ? ids.get(p.couple_with) ?? null : null,
  }));
  const byId = new Map(u.people.map((p) => [p.id, p]));
  const fact = (f) => ({ value: plain(f.value), status: f.status, sentence: f.sentence });

  const outScenes = kept.map((s) => ({
    position: s.n,
    sentence_start: s.start,
    sentence_end: s.end,
    text: sentences.slice(s.start - 1, s.end).join(' '),
    visual: s.moment,
    characters: s.facts.people.map((p) => {
      const person = byId.get(p.id);
      return {
        character_id: ids.get(p.id),
        life_stage: toLifeStage(s.facts.when === 'today' ? person.now : person.then),
        action: swapIds(p.does),
        where: plain(p.where),
        status: p.status,
        kind: person.kind, // person, animal or plant: only people need a design in Who is who
      };
    }),
    setting: s.facts.place.status === 'none' || !plain(s.facts.place.value) ? 'not said in the story' : plain(s.facts.place.value),
    time: s.facts.time_of_day.status === 'none' ? null : plain(s.facts.time_of_day.value) || null,
    objects: s.facts.objects.map((o) => plain(o.thing)).filter(Boolean),
    details: {
      when: s.facts.when,
      mainAction: swapIds(s.facts.main_action),
      handOver: s.facts.hand_over
        ? { thing: s.facts.hand_over.thing, from: ids.get(s.facts.hand_over.from) ?? null, to: ids.get(s.facts.hand_over.to) ?? null }
        : null,
      place: fact(s.facts.place),
      timeOfDay: fact(s.facts.time_of_day),
      weather: fact(s.facts.weather),
      emotions: s.facts.emotions.map((m) => ({ characterId: ids.get(m.person), emotion: m.emotion, quote: m.quote })),
      guessedObjects: s.facts.objects.filter((o) => o.status === 'guess').map((o) => o.thing),
    },
  }));

  const { questions, asks } = familyQuestions({ people: u.people, unclear: u.unclear, scenes: kept, planned, ids });
  return {
    title,
    characters,
    scenes: outScenes,
    notes: {
      questions,
      asks,
      unclearWords: u.unclear.map((x) => ({ sentence: x.sentence, word: x.word, maybe: x.maybe, matters: x.changes_picture })),
      planned,
      fixes: allFixes,
      warnings,
    },
  };
}
