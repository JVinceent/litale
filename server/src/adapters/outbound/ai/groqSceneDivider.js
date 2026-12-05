/**
 * SceneDivider adapter: GPT-OSS-120B on Groq. Understands a spoken story before it is drawn.
 *
 *   divide({ text, words }) -> {
 *     title,
 *     characters: [{ id, role, name, clothing, kind, gender, genderProof, look, outfit, ageThen, ageNow, ... }],
 *     scenes: [{ position, sentence_start, sentence_end, text, visual,
 *                characters: [{ character_id, life_stage, action, where, status }],
 *                setting, time, objects, details, audio_start?, audio_end? }],   // 1 to 4 scenes
 *     notes: { questions, unclearWords, planned, fixes, warnings },
 *   }
 *
 * Three requests: scenes (looked at again once if fewer than 4), understanding, misheard words.
 * The prompts are in storyUnderstandingPrompts.js; the checks on the answers are in
 * domain/storyRules.js. Pure data: no storage or database access. The API key is passed in.
 * A person still reviews the story before anything is drawn.
 */

import { appError } from '../../../domain/errors.js';
import { buildStoryUnderstanding, pickScenes } from '../../../domain/storyRules.js';
import { MAX_SCENES } from '../../../domain/entities.js';
import {
  SCENES_PROMPT, SCENES_SCHEMA, UNDERSTAND_PROMPT, UNDERSTAND_SCHEMA, WORDS_PROMPT, WORDS_SCHEMA,
} from './storyUnderstandingPrompts.js';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
export const SCENE_DIVIDER_MODEL = 'openai/gpt-oss-120b';

// Used by the scene reviser, which edits one scene with the six life stages the app shows.
export const LIFE_STAGES = ['infant', 'child', 'teen', 'adult', 'middle_aged', 'elderly'];
export const UNKNOWN_STAGE = 'unknown'; // the story does not say the age at that moment

// Silence (seconds) treated as a sentence end when Whisper left out the period.
// Picked from test recordings, where real sentence breaks had 0.7-1.4 s pauses.
const PAUSE = 0.6;
const END = /[.!?]["”’']?$/;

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
  url = GROQ_URL, // another OpenAI-style chat endpoint (Cloudflare) when used as a backup
  maxTokens = 4200, // per request; Cloudflare's copy of the model needs more room
  fetchImpl = fetch,
  wait = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000)),
} = {}) {
  if (!apiKey) throw new Error('createGroqSceneDivider needs a Groq API key.');

  // POST, waiting up to twice if Groq says "too many requests" (HTTP 429).
  async function post(body) {
    for (let attempt = 1; ; attempt++) {
      const res = await fetchImpl(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.status !== 429 || attempt === 3) return res;
      await wait(Number(res.headers.get('retry-after')) || 10);
    }
  }

  /** One request with a strict JSON answer. */
  async function ask(name, schema, system, user) {
    const res = await post({
      model,
      temperature: 0.2,
      max_completion_tokens: maxTokens, // the answer and the model's reasoning both count
      reasoning_effort: 'medium',
      response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    });
    // HTTP 400 usually means the model could not produce valid JSON; calling again can work.
    if (!res.ok) throw new Error(`Story understanding (${name}) failed: HTTP ${res.status} - ${await errorMessage(res)}`);
    const data = await res.json();
    try {
      return JSON.parse(data.choices?.[0]?.message?.content ?? '');
    } catch {
      throw new Error(`Story understanding (${name}) did not return valid JSON.`);
    }
  }

  return {
    async divide(transcript) {
      const { sentences, times } = splitSentences(transcript);
      if (!sentences.length) {
        throw appError(422, 'STORY_TOO_SHORT', 'The story is too short: no sentences were found.', { sentenceCount: 0, minSentences: 1 });
      }
      const numbered = sentences.map((s, i) => `[${i + 1}] ${s}`).join('\n');

      // 1. Scenes. If fewer than 4, look once more for events that were missed or joined.
      let first = await ask('scenes', SCENES_SCHEMA, SCENES_PROMPT, numbered);
      let picked = pickScenes(first.scenes, sentences.length);
      if (picked.scenes.length < MAX_SCENES) {
        const found = picked.scenes.map((s) => s.moment).join(' | ') || 'none';
        const again = await ask('scenes', SCENES_SCHEMA, SCENES_PROMPT,
          `${numbered}\n\nA first reading found ${picked.scenes.length} scene(s): ${found}. Look again for events or habits that were missed or joined. If there are none, return the same. Do not invent.`);
        const second = pickScenes(again.scenes, sentences.length);
        if (second.scenes.length >= picked.scenes.length) { first = again; picked = second; }
      }
      if (!picked.scenes.length) {
        throw appError(422, 'STORY_TOO_SHORT', 'The story has no event that can be drawn yet.', {
          sentenceCount: sentences.length, minSentences: 1, planned: picked.planned,
        });
      }

      // 2. What each scene means. 3. Words that were probably heard wrongly.
      const sceneList = picked.scenes.map((s) => `${s.n}. sentences ${s.start}-${s.end}: ${s.moment}`).join('\n');
      const understanding = await ask('understand', UNDERSTAND_SCHEMA, UNDERSTAND_PROMPT, `SENTENCES\n${numbered}\n\nSCENES\n${sceneList}`);
      const { words } = await ask('words', WORDS_SCHEMA, WORDS_PROMPT, numbered);

      const story = buildStoryUnderstanding({
        sentences, scenes: picked.scenes, understanding, words,
        title: first.title, planned: picked.planned, fixes: picked.fixes,
      });

      // Where each scene sits in the recording, when the transcript has word timestamps.
      if (times) {
        for (const sc of story.scenes) {
          sc.audio_start = times[sc.sentence_start - 1].start;
          sc.audio_end = times[sc.sentence_end - 1].end;
        }
      }
      return story;
    },
  };
}
