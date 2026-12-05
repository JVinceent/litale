/**
 * Prompts and JSON schemas for story understanding (GPT-OSS-120B on Groq).
 *
 * Three requests, each with one job:
 *   1. SCENES_PROMPT      numbered sentences -> 1 to 4 scenes that can be drawn
 *   2. UNDERSTAND_PROMPT  sentences + scenes -> who, age, gender, clothes, actions, place, feelings
 *   3. WORDS_PROMPT       sentences -> words that speech-to-text probably heard wrongly
 *
 * Every fact comes with its proof (the sentence number or the exact words), so the code in
 * domain/storyRules.js can check it. Tested on the jeep, crush, payong, bangka and Pip stories.
 */

export const SCENES_PROMPT = `You divide a spoken family story into pictures for a children's coloring book in the Philippines. You get numbered sentences from speech-to-text, in Tagalog, English or both.

List the scenes in story order, from 1 to 4. A scene is ONE event that can be seen: one action, at one place and time.
- Use only events the sentences tell. Never add a beginning, a reaction or an ending. A very short story may have only 1 scene. Never pad.
- Things that happen at the same place and time are one scene: meeting someone while they perform is one scene. A general line ("I met Ana in school") followed by how it happened ("She was dancing in the hall") is ONE scene, and it begins at the general line. A proposal, what he holds and her answer are one scene.
- A new place, a new time, or a new main action is a new scene. Walking somewhere and arriving can be one scene, unless each matters.
- Things done again and again ("every Sunday nagtitinda ako", "sumasakay ako sa jeep niya") are real scenes: draw one of those times. If such a habit has its own action, such as selling flowers or paying a fare, do not swallow it into the next event.
- Two different actions told in two sentences, such as riding a jeep in one and receiving a jacket in the rain in another, are two scenes.
- "kind": "happened", or "planned" if it has not happened yet (bukas, balak, sana), or "background" for facts, jokes, feelings and talk with nothing to draw. Only "happened" is drawn. If one sentence tells something done now and something planned, list both, with the same first_sentence. Being ready to do a thing is not an event.
- If there are more than 4 events, join the least important with a neighbour.
- "first_sentence": the number where this scene's words begin. Two scenes cannot begin at the same sentence, unless one is planned or background.
- "moment": the event in simple English, only what the sentences say.
- "title": a short title for the whole story, 2 to 6 words, in the storyteller's language.

CHOOSE THE ACTION THAT MATTERS
- If a scene holds an act toward another person (giving, helping, paying, receiving, singing to, asking, comforting), that is the moment, not the getting ready or the sitting before it. Words said while giving ("Here, take this first") tell you the thing was given.
- A habit that includes an exchange, such as buying rice every week from the same stall, or paying a fare, is drawn as that exchange.
- "moment" says it fully: who, does what, with which thing, to whom, where. Keep every thing named for that act, with its number, such as "a dozen eggs".`;

export const UNDERSTAND_PROMPT = `You explain what each scene of a spoken family story means, before an artist draws it. You get numbered sentences and the scenes. Read the whole story first. Do not invent.

WHO IS SPEAKING
- "ako", "ko", "sa akin" is the storyteller. The listener ("apo", "friend", "mo", "Alam mo ba") is never in the pictures and is never listed, unless the story says they were there.
- A friend being told about Ana is not Ana.
- Lolo and Lola say who someone is to the listener TODAY, not their age in a memory. "Yung lolo mo" told by "ako" usually means a couple of the same generation.

PEOPLE: everyone drawn in any scene, people, animals or plants, once each, ids p1, p2...
- "role" says what they are in plain words: "grandfather", "jeepney driver", "turtle", "frogs". For an animal or plant, always the kind of animal or plant. Never "protagonist", "background" or "character". A group of the same animals, such as frogs, is one entry.
- "then": age group in memories. "now": age group today, or "not_shown".
- "couple_with": the other id if, anywhere in the story, they court, fall in love, propose, marry, or are "lagi na magkasama" as lolo and lola. It counts from their first meeting. Admiring or being starstruck is not a couple. Both are young_adult or older in "then".
- "gender" and "gender_proof": from any gendered word in the story. Woman: dalaga, chinita, morena, Miss, Ma'am, babae, lola, nanay, ate. Man: binata, chinito, moreno, lalaki, lolo, tatay, kuya. So "chinita" proves a woman. Also a lolo speaking of a lola. Copy the word. Never from a job. A couple's storyteller is the other lolo or lola. Otherwise "unknown" and empty.
- "known_look": looks the story says, such as chinita (a girl with narrow eyes), singkit, kulot, matangkad. Otherwise empty.
- "work": a stated job or study, or empty.
- "look": hair only, in 3 to 6 plain words that an artist can repeat on every page, such as "short neat hair". Use what is said, otherwise your own plain choice. Two people in one story must have clearly different hair.
- "outfit": plain clothes in 4 to 10 words, in the memories. From work, study or occasion if the story gives one (a stated nursing student can wear a plain nursing dress and cap), otherwise a plain top with trousers or a skirt. If "work" is not empty, the outfit must show that work or study so that a child can tell, such as a small towel on the shoulder for a driver or an apron for a cook. No colors, logos or patterns.
- "outfit_status": "said", or "guess".

UNCLEAR: words that are not real Tagalog or English words, or do not fit. Real Filipino words such as chinita, kalesa, palosebo, harana are fine. Skip accents, apostrophes and joined words. "changes_picture": only if it changes what we draw.

FOR EACH SCENE
- A figure of speech is drawn as what it means, never word for word. "Lumabas ang tunay mong kulay" (true colors) is a person showing who they really are, with a hurt or sad face: never colors coming out of a person. "Nahulog ang loob" is falling in love, not falling down.
- "when": "memory" or "today".
- "people": who is in it and what each one does, as "said" or "guess", with the sentence number.
  - "where": where that person is in the place, such as "in the driver seat", "on the bench behind the driver", "on the stage", "on the ground below the stage". Two people in one scene must have a clear place next to each other.
  - "outfit_change": only if this scene changes their clothes, such as holding a jacket instead of wearing it, or a wedding. Otherwise empty.
- "hand_over": if a thing moves between people: "thing", "from", "to". The seller gives goods to the buyer. The passenger gives the fare to the driver. Use it whenever a thing is given, offered, lent or paid, even if only the words show it. Otherwise null.
- "main_action": the one act we must see, in 4 to 10 plain words, with both people in it if it is done to someone, such as "p1 gives an umbrella to p2".
- "place", "time_of_day", "weather": "said" with its sentence number, the exact nearby place if given ("in front of the jeepney" is better than the town), "guess" if the story clearly is still there or it clearly continues, "none" if unknown. Use the earlier place if the story has not moved. Rain continues until the time changes.
- "objects": at most 3 the event cannot do without, "said" or "guess". The thing given, bought or held is always one. One or two plain words each, with a number only if said. Not people, not weather, not the place.
- "emotions": only with exact words, copied letter by letter as "quote". One of: happy, sad, scared, angry, surprised, amazed, shy, worried, calm. Two entries if two are said. "starstruck" and "manghang-mangha" are amazed, "nahiya" is shy, "masaya", "ang saya", "ngumiti", "tawa" are happy, "umiyak" is sad. Kind, busy, waiting, giving are not emotions. No words, no emotion.`;

export const WORDS_PROMPT = `You check a speech-to-text transcript in Tagalog, English or both for words that were heard wrongly. Sentences are numbered. Speech-to-text often swaps, drops or adds one or two sounds, which makes a word that does not exist or does not fit.

Read each sentence slowly. For every word ask: is it a real Tagalog or English word or name, spelled almost right? Does it make sense with the words around it and with the time of the story? For example, "nahilig" and "nahulog" sound alike but only one fits a love story, and a computer word does not fit a story before computers.
- List only words that fail. If you are not sure, still list it.
- "maybe" is a common, real Tagalog or English word, only one or two sounds away from the heard word, that fits the sentence AND the whole story. Read the whole story first: a boat, a net and fish point to "dagat". Never suggest a shorter piece of the heard word when a whole common word fits.
- Common slips in Tagalog speech-to-text: a dropped or joined "n" ("ng niyog" heard as "ng iyong"), d and g swapped ("dagat" heard as "Gagat"), an added "n" ("maghagis" heard as "maghangis"), an added "ng" at the end ("tumalon" heard as "tumalong").
- "matters": true if it changes who, what, where, an object or a feeling.
- Do not list real words, names, places, slang, Taglish, joined words, accents, apostrophes, or the storyteller's own corrections.`;

// ── Groq strict JSON schemas: every field required, no extra fields ─────────────────────────────
const object = (properties) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
const list = (items) => ({ type: 'array', items });
const oneOf = (...values) => ({ type: 'string', enum: values });
const text = { type: 'string' };
const integer = { type: 'integer' };
const yesNo = { type: 'boolean' };
const optionalText = { type: ['string', 'null'] };

export const AGE_GROUPS = ['infant', 'child', 'teen', 'young_adult', 'adult', 'middle_aged', 'elderly', 'unknown', 'not_shown'];
export const EMOTIONS = ['happy', 'sad', 'scared', 'angry', 'surprised', 'amazed', 'shy', 'worried', 'calm'];

const ageGroup = oneOf(...AGE_GROUPS);
const fact = object({ value: text, status: oneOf('said', 'guess', 'none'), sentence: integer });
const saidOrGuess = oneOf('said', 'guess');

export const SCENES_SCHEMA = object({
  title: text,
  scenes: list(object({ first_sentence: integer, kind: oneOf('happened', 'planned', 'background'), moment: text })),
});

export const UNDERSTAND_SCHEMA = object({
  people: list(object({
    id: text,
    role: text,
    name: optionalText,
    kind: oneOf('person', 'animal', 'plant'),
    gender: oneOf('woman', 'man', 'unknown', 'not_applicable'),
    gender_proof: text,
    then: ageGroup,
    now: ageGroup,
    couple_with: optionalText,
    known_look: text,
    work: text,
    look: text,
    outfit: text,
    outfit_status: saidOrGuess,
  })),
  unclear: list(object({ sentence: integer, word: text, maybe: text, changes_picture: yesNo })),
  scenes: list(object({
    scene: integer,
    when: oneOf('memory', 'today'),
    people: list(object({ id: text, does: text, where: text, outfit_change: text, status: saidOrGuess, sentence: integer })),
    main_action: text,
    hand_over: { anyOf: [object({ thing: text, from: text, to: text }), { type: 'null' }] },
    place: fact,
    time_of_day: fact,
    weather: fact,
    objects: list(object({ thing: text, status: saidOrGuess })),
    emotions: list(object({ person: text, emotion: oneOf(...EMOTIONS), quote: text })),
  })),
  time_period: optionalText,
});

export const WORDS_SCHEMA = object({
  words: list(object({ sentence: integer, word: text, maybe: text, matters: yesNo })),
});
