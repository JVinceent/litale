/**
 * SceneDivider adapter: GPT-OSS-120B on Groq. Splits a transcript into exactly 4 scenes and
 * extracts the people in the story (story understanding).
 *
 *   divide({ text, words }) -> {
 *     title,
 *     characters: [{ id, role, name, clothing }],              // ids are story-local: char_001...
 *     scenes: [{ position, sentence_start, sentence_end, text, visual,
 *                characters: [{ character_id, life_stage, action }],
 *                setting, time, objects, audio_start?, audio_end? }],
 *   }
 *
 * Pure data: no storage or database access. The API key is passed in.
 * The checks test the format only. A person must still review the story facts and ages.
 */

import { appError } from '../../../domain/errors.js';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MIN_SENTENCES = 4; // one for each scene
export const SCENE_DIVIDER_MODEL = 'openai/gpt-oss-120b';

export const LIFE_STAGES = ['infant', 'child', 'teen', 'adult', 'middle_aged', 'elderly'];
export const UNKNOWN_STAGE = 'unknown'; // the story does not say the age at that moment

// Silence (seconds) treated as a sentence end when Whisper left out the period.
// Picked from test recordings, where real sentence breaks had 0.7-1.4 s pauses.
const PAUSE = 0.6;
const END = /[.!?]["”’']?$/;

const BASE_PROMPT = `You turn a grandparent's spoken story into a children's book for Grade 1-3
readers in the Philippines. The story is given as numbered sentences taken from an
automatic speech-to-text transcript. The child will read each scene while hearing
the grandparent's own recording, so the text must match what was said.

Split it into exactly 4 scenes, in the original order.
- A new scene starts when the time, the place or the main event changes.
- Every sentence number belongs to exactly one scene. Scene 1 starts at sentence 1,
  each scene starts right after the previous one ends, and scene 4 ends at the last sentence.
  Before answering, check that no number is skipped or used twice.

Write each scene's "text":
- Copy the storyteller's sentences in order, in their own words. Do not summarize or paraphrase.
- Never translate. An English phrase such as "last week" stays "last week", and a
  Tagalog phrase stays Tagalog.
- Change only these: fix a word that is clearly misheard, add missing punctuation,
  and remove fillers and accidental repeats.
- If it is not clear what a misheard word means, leave it out. Never guess a name.
- If the storyteller corrects themselves, keep the whole correction as it was said.
- Never add events, people, places or feelings.

Write each scene's "visual" in English, for an artist who has not read the story:
- Describe exactly one moment from that scene, in one or two sentences.
- The storyteller ("ako") is the grandparent, not the child listening. In past events,
  show them at the age they were then.
- Do not use names. Give each main person a short description (age, man or woman, hair,
  clothes) and repeat exactly the same words in every visual where they appear.
- Describe what a Filipino object, vehicle or flower looks like, not only its name.
- If the storyteller corrected a fact, draw only the corrected fact.
- Do not ask for any text, signs or lettering.`;

const CHARACTER_RULES = `

Also list the people, in English.
"characters": every person who is visible in a scene, once each, with ids char_001,
char_002 and so on in order of first appearance. The storyteller counts as a person.
The same person at different ages keeps one id. Never merge two different people.
- "role": a short label for who they are in the story.
- "name": only if the story says it, otherwise null.
- "clothing": only if the story describes it, otherwise null.

For each scene, describing the same moment as "visual":
- "characters": only the people visible in that moment. Leave out the listener unless
  they are part of the event.
  - "life_stage": exactly one of infant, child, teen, adult, middle_aged, elderly or
    unknown. Use unknown unless the story states or clearly implies the age at that
    moment. An anniversary alone does not mean old age.
  - "action": a short phrase starting with a verb: where the person is and what they
    visibly do. Write another person as their id, for example "gives a flower necklace
    to char_002". Make clear who gives and who receives.
- "setting": where the moment happens.
- "time": the time of day if the story says it, otherwise null.
- "objects": up to 3 important things in the picture. Describe Filipino objects and
  flowers by how they look.`;

const FACT_RULES = `

Follow the story exactly, in every field.
- Check who does what to whom. When someone buys something, the buyer receives it and
  the seller hands it over.
- A person who is being courted or married is not a child. Childhood words earlier in
  the story do not set the age for later moments. If the age at that moment is unclear,
  use unknown and do not call them a child in "visual" or "action".
- Add no objects, decorations or events that the story does not mention.
- When people are on different sides of a window or door, each action says who is inside
  and who is outside. The person inside a window is seen from the waist up. "setting"
  names one place, as seen by the viewer.`;

export const SCENE_DIVIDER_PROMPT = BASE_PROMPT + CHARACTER_RULES + FACT_RULES;

// Groq strict structured outputs: every field required, no extra fields.
const object = (properties) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
const list = (items) => ({ type: 'array', items });
const text = { type: 'string' };
const optionalText = { type: ['string', 'null'] };
const integer = { type: 'integer' };

export const SCENE_DIVIDER_SCHEMA = object({
  title: text,
  characters: list(object({ id: text, role: text, name: optionalText, clothing: optionalText })),
  scenes: list(object({
    position: integer,
    sentence_start: integer,
    sentence_end: integer,
    text,
    visual: text,
    characters: list(object({
      character_id: text,
      life_stage: { type: 'string', enum: [...LIFE_STAGES, UNKNOWN_STAGE] },
      action: text,
    })),
    setting: text,
    time: optionalText,
    objects: list(text),
  })),
});

/**
 * Sentences for the model. With word timestamps, a sentence ends at . ! ? or at a pause, because
 * Whisper often drops periods; `times` holds each sentence's start and end second. Without them,
 * the text is split at . ! ? and blank lines, and `times` is null.
 */
export function splitSentences({ text = '', words } = {}) {
  if (!Array.isArray(words) || !words.length) {
    return {
      times: null,
      sentences: String(text).trim().split(/(?<=[.!?]["”’']?)\s+|\n\s*\n/).map((s) => s.trim()).filter(Boolean),
    };
  }
  const sentences = [];
  const times = [];
  let cur = [];
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    if (!next || END.test(w.word.trim()) || next.start - w.end >= PAUSE) {
      sentences.push(cur.map((c) => c.word.trim()).join(' '));
      times.push({ start: cur[0].start, end: w.end });
      cur = [];
    }
  });
  return { sentences, times };
}

/** PASS/FAIL checks on the model output. `n` is the number of sentences sent. */
export function checkStory(output, n) {
  const scenes = Array.isArray(output?.scenes) ? output.scenes : [];
  const people = Array.isArray(output?.characters) ? output.characters : [];
  const known = new Set(people.map((p) => p.id));
  const check = (name, pass) => ({ name, pass });
  const everyCast = (test) => scenes.length > 0 && scenes.every((s) => Array.isArray(s.characters) && test(s.characters));

  // Scenes must cover sentences 1..n in order: each starts right after the previous one ends.
  let next = 1;
  const contiguous = scenes.length > 0 && scenes.every((sc) => {
    const ok = sc.sentence_start === next && Number.isInteger(sc.sentence_end) && sc.sentence_end >= next;
    next = sc.sentence_end + 1;
    return ok;
  });

  return [
    check('valid JSON', output !== null && typeof output === 'object'),
    check('exactly 4 scenes', scenes.length === 4),
    check('positions 1-4 in order', scenes.length === 4 && scenes.every((sc, i) => sc.position === i + 1)),
    check('every sentence used exactly once', contiguous && next === n + 1),
    check('character ids are char_NNN and unique',
      people.length > 0 && known.size === people.length && people.every((p) => /^char_\d{3}$/.test(p.id))),
    check('scene characters are listed once each',
      everyCast((cast) => new Set(cast.map((c) => c.character_id)).size === cast.length
        && cast.every((c) => known.has(c.character_id)))),
    check('actions mention only people in the scene',
      everyCast((cast) => cast.every((c) => (String(c.action).match(/char_\d+/g) ?? [])
        .every((id) => cast.some((o) => o.character_id === id))))),
    check('life stages are valid',
      everyCast((cast) => cast.every((c) => c.life_stage === UNKNOWN_STAGE || LIFE_STAGES.includes(c.life_stage)))),
  ];
}

export async function errorMessage(res) {
  const body = await res.text();
  try {
    return JSON.parse(body).error?.message ?? body;
  } catch {
    return body;
  }
}

export function createGroqSceneDivider({
  apiKey,
  model = SCENE_DIVIDER_MODEL,
  fetchImpl = fetch,
  wait = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000)),
} = {}) {
  if (!apiKey) throw new Error('createGroqSceneDivider needs a Groq API key.');

  // POST, waiting up to twice if Groq says "too many requests" (HTTP 429).
  async function chat(body) {
    for (let attempt = 1; ; attempt++) {
      const res = await fetchImpl(GROQ_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.status !== 429 || attempt === 3) return res;
      await wait(Number(res.headers.get('retry-after')) || 10);
    }
  }

  return {
    async divide(transcript) {
      const { sentences, times } = splitSentences(transcript);
      if (sentences.length < MIN_SENTENCES) {
        throw appError(
          422,
          'STORY_TOO_SHORT',
          `The story is too short: it needs at least ${MIN_SENTENCES} sentences, found ${sentences.length}.`,
          { sentenceCount: sentences.length, minSentences: MIN_SENTENCES },
        );
      }

      const res = await chat({
        model,
        temperature: 0.2,
        // The structured output is long and was cut off at the default limit. Reasoning counts too.
        max_completion_tokens: 5000,
        response_format: { type: 'json_schema', json_schema: { name: 'scenes', strict: true, schema: SCENE_DIVIDER_SCHEMA } },
        messages: [
          { role: 'system', content: SCENE_DIVIDER_PROMPT },
          { role: 'user', content: sentences.map((s, i) => `[${i + 1}] ${s}`).join('\n') },
        ],
      });
      // HTTP 400 usually means the model could not produce valid JSON; calling again can work.
      if (!res.ok) throw new Error(`Scene division failed: HTTP ${res.status} - ${await errorMessage(res)}`);

      const data = await res.json();
      let output = null;
      try {
        output = JSON.parse(data.choices?.[0]?.message?.content ?? '');
      } catch {
        // reported by the checks below
      }
      const failed = checkStory(output, sentences.length).filter((c) => !c.pass).map((c) => c.name);
      if (failed.length) throw new Error(`Scene division failed these checks: ${failed.join(', ')}.`);

      // Where each scene sits in the recording, when the transcript has word timestamps.
      if (times) {
        for (const sc of output.scenes) {
          sc.audio_start = times[sc.sentence_start - 1].start;
          sc.audio_end = times[sc.sentence_end - 1].end;
        }
      }
      return output;
    },
  };
}
