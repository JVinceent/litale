/**
 * SceneReviser adapter: GPT-OSS-120B on Groq. Applies a parent's request ("Lolo should be
 * driving the jeep") to one scene's picture details before the page is drawn.
 *
 *   revise({ scene, storyCharacters, request }) -> {
 *     visual,
 *     characters: [{ character_id, life_stage, action }],
 *     setting, time, objects,
 *   }
 *
 * The storyteller's words (`text`) are never changed. Pure data: no storage or database
 * access. The API key is passed in.
 */
import { LIFE_STAGES, SCENE_DIVIDER_MODEL, UNKNOWN_STAGE, errorMessage } from './groqSceneDivider.js';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

export const SCENE_REVISER_PROMPT = `You help a parent fix one scene of a children's coloring book before it is drawn.
You get the people in the story, one scene and the parent's request. Return the scene's
picture details with the parent's change applied.

- Change only what the request asks for. Keep every other detail exactly as it was.
- The storyteller's words ("text") stay as they are; use them only to understand the moment.
- Write in English. Refer to people by id, such as char_002, never by name.
- "characters": only the people visible in the moment, each once, taken from the story's
  people. Add a person only if the request asks for it. Never invent new people.
  - "life_stage": exactly one of infant, child, teen, adult, middle_aged, elderly or unknown.
    Keep the current one unless the request changes the age.
  - "action": a short phrase starting with a verb: where the person is and what they visibly
    do. Write another person as their id. Make clear who gives and who receives.
- "setting": one place, as seen by the viewer.
- "time": the time of day, or null.
- "objects": up to 3 important things in the picture. Describe Filipino objects, vehicles and
  flowers by how they look.
- "visual": one or two English sentences describing the whole moment for an artist, no names.
- Never ask for text, signs or lettering.
If the request cannot be done with the story's people, return the scene unchanged.`;

const object = (properties) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });

export const SCENE_REVISER_SCHEMA = object({
  visual: { type: 'string' },
  characters: {
    type: 'array',
    items: object({
      character_id: { type: 'string' },
      life_stage: { type: 'string', enum: [...LIFE_STAGES, UNKNOWN_STAGE] },
      action: { type: 'string' },
    }),
  },
  setting: { type: 'string' },
  time: { type: ['string', 'null'] },
  objects: { type: 'array', items: { type: 'string' } },
});

/** Names of the checks the model output fails (empty when it passes). */
export function checkRevision(output, storyCharacters = []) {
  if (output === null || typeof output !== 'object') return ['valid JSON'];
  const known = new Set(storyCharacters.map((c) => c.id));
  const cast = Array.isArray(output.characters) ? output.characters : null;
  const checks = [
    ['picture details are complete',
      cast !== null && typeof output.setting === 'string' && output.setting.trim() !== ''
        && typeof output.visual === 'string' && Array.isArray(output.objects)],
    ['characters are known people, listed once each',
      cast !== null && new Set(cast.map((c) => c.character_id)).size === cast.length
        && cast.every((c) => known.has(c.character_id))],
    ['actions mention only people in the scene',
      cast !== null && cast.every((c) => (String(c.action).match(/char_\d+/g) ?? [])
        .every((id) => cast.some((o) => o.character_id === id)))],
    ['life stages are valid',
      cast !== null && cast.every((c) => c.life_stage === UNKNOWN_STAGE || LIFE_STAGES.includes(c.life_stage))],
  ];
  return checks.filter(([, pass]) => !pass).map(([name]) => name);
}

export function createGroqSceneReviser({
  apiKey,
  model = SCENE_DIVIDER_MODEL,
  url = GROQ_URL, // another OpenAI-style chat endpoint (Cloudflare) when used as a backup
  maxTokens = 3000, // per request; Cloudflare's copy of the model needs more room
  fetchImpl = fetch,
  wait = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000)),
} = {}) {
  if (!apiKey) throw new Error('createGroqSceneReviser needs a Groq API key.');

  // POST, waiting up to twice if Groq says "too many requests" (HTTP 429).
  async function chat(body) {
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

  return {
    async revise({ scene, storyCharacters = [], request }) {
      if (typeof request !== 'string' || !request.trim()) {
        throw new Error('SceneReviser needs a request from the parent.');
      }
      const { text, visual, characters, setting, time, objects } = scene ?? {};
      const res = await chat({
        model,
        temperature: 0.2,
        max_completion_tokens: maxTokens,
        response_format: { type: 'json_schema', json_schema: { name: 'scene', strict: true, schema: SCENE_REVISER_SCHEMA } },
        messages: [
          { role: 'system', content: SCENE_REVISER_PROMPT },
          {
            role: 'user',
            content: JSON.stringify({
              people: storyCharacters.map(({ id, role, name, clothing }) => ({ id, role, name, clothing })),
              scene: { text, visual, characters, setting, time, objects },
              request: request.trim(),
            }),
          },
        ],
      });
      if (!res.ok) throw new Error(`Scene revision failed: HTTP ${res.status} - ${await errorMessage(res)}`);

      const data = await res.json();
      let output = null;
      try {
        output = JSON.parse(data.choices?.[0]?.message?.content ?? '');
      } catch {
        // reported by the checks below
      }
      const failed = checkRevision(output, storyCharacters);
      if (failed.length) throw new Error(`Scene revision failed these checks: ${failed.join(', ')}.`);
      return output;
    },
  };
}
