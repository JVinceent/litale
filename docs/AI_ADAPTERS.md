# AI Adapters (Speech-to-Text, Scene Division, Illustration)

Real implementations of the Doria-owned AI ports in `server/src/domain/ports.js`. They follow
the contracts in `docs/TEAM_HANDOFF.md`: plain data and bytes in and out, no storage or database
access, keys passed in by the composition root.

| File (`server/src/adapters/outbound/doria/`) | Port | Service |
|---|---|---|
| `groqSpeechToText.js` | `speechToText.transcribe(audioBytes)` | Whisper Large v3 on Groq |
| `groqSceneDivider.js` | `sceneDivider.divide(transcript)` | GPT-OSS-120B on Groq (3 requests; prompts in `storyUnderstandingPrompts.js`, checks in `server/src/domain/storyRules.js`) |
| `openaiIllustrationGenerator.js` | `illustrationGenerator.generate(prompt, referenceImages)` | GPT Image 2.6 sunburst on the OpenAI Images API |
| `cloudflareIllustrationGenerator.js` | `illustrationGenerator.generate(prompt, referenceImages)` | FLUX.2 klein 4B on Cloudflare Workers AI (used when there is no OpenAI key) |
| `storyWordsPromptBuilder.js` | `scenePromptBuilder.build(scene, storyCharacters, cast)` | No API; the story's words + checked facts, for GPT Image 2.6 |
| `scenePromptBuilder.js` | `scenePromptBuilder.build(scene, storyCharacters, cast)` | No API; the short prompt for FLUX |
| `assetStylePages.js` | `stylePages.load(set)` | No API; the style pages in `server/assets/style/{people,animals}/` |
| `sharpImageCleaner.js` | `imageCleaner.clean(imageBytes)` | No API; turns the page into black lines on white |
| `builtinCharacterFaces.js` | `builtinCharacterFaces.load(design, lifeStage)` | No API; the approved face images in `server/assets/characters/` |
| `groqSceneReviser.js` | `sceneReviser.revise({ scene, storyCharacters, request })` | GPT-OSS-120B on Groq; applies a parent's request to one scene |

`familyCharacters` (the character registry) is not built yet.

## Configuration

`server/src/config/container.js` uses a real adapter when its keys are set and the fake one
otherwise, so local development and tests run offline without keys.

| Variable | Used by |
|---|---|
| `GROQ_API_KEY` | `speechToText`, `sceneDivider`, `sceneReviser` |
| `OPENAI_API_KEY` | `illustrationGenerator` (GPT Image 2.6), `scenePromptBuilder` (story words), `imageCleaner` |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | `illustrationGenerator` (FLUX), `imageCleaner`. With `OPENAI_API_KEY` set too, FLUX is only the backup when GPT Image fails |

When both keys are set, `fallbackIllustrationGenerator.js` tries GPT Image 2.6 first. If it fails
(an outage, or the prepaid credit has run out), FLUX draws the page with the same prompt and the
style pages made smaller than 512×512 (at most 4). The page's `model` then ends in ` (backup)`, and
the scene popup tells the parent the style may look different. If both fail, the page is saved as
failed with both errors. The server prints which setup it uses at startup (`pictures=...`).

`imageCleaner` needs no key, but it is switched on together with a real generator, because the
fake generator returns placeholder bytes instead of an image.

Each GPT Image 2.6 page is paid (about $0.05 at medium quality). Use a key limited to Images, a
prepaid balance without auto-reload, and a monthly spend limit. Failed calls are not retried.

The API adapters use Node's built-in `fetch`, `FormData` and `Blob` (Node 18 or newer).
`imageCleaner` uses the `sharp` package, which `npm --prefix server ci` installs.

## Inputs and outputs

**`speechToText.transcribe(audioBytes, { fileName }?)`** → `{ text, words: [{ word, start, end }] }`
- The audio format is detected from the bytes (m4a, mp3, wav, ogg, flac, webm). `fileName` is
  only needed for other formats.
- Empty bytes throw an error. Groq's free tier accepts files up to 25 MB.

**`sceneDivider.divide({ text, words })`** → the story, understood, with proof for each fact:

Scene 3 of the jeep test story (`server/tests/fixtures/doria/jeep.understanding-responses.json`):

```js
{
  title: 'Ang Jeep ni Isko',
  characters: [/* char_001 (the storyteller), */ {
    id: 'char_002', role: 'Isko', name: 'Isko', clothing: 'plain driver uniform',
    kind: 'person', gender: 'man', genderProof: 'lolo', knownLook: '', look: 'short neat hair',
    outfit: 'plain driver uniform', outfitStatus: 'said', work: 'jeepney driver',
    ageThen: 'adult', ageNow: 'elderly', coupleWith: 'char_001',
  }],
  scenes: [/* 1 to 4 scenes; never invented to fill a count */ {
    position: 3, sentence_start: 10, sentence_end: 20,
    text: 'Hinubad ni Isko yung jacket niya. Tapos ...',   // the storyteller's own words, unchanged
    visual: 'Isko takes off his jacket and gives it to the narrator, ...', // the moment, in English
    characters: [
      { character_id: 'char_002', life_stage: 'adult', action: 'takes off jacket and gives it',
        where: 'standing by the jeep', status: 'said', kind: 'person' },
      { character_id: 'char_001', life_stage: 'adult', action: 'receives jacket',
        where: 'on the passenger seat', status: 'said', kind: 'person' },
    ],
    setting: 'inside jeepney', time: null, objects: ['jacket'],
    details: {
      when: 'memory', mainAction: 'char_002 gives jacket to char_001',
      handOver: { thing: 'jacket', from: 'char_002', to: 'char_001' },
      place: { value: 'inside jeepney', status: 'said', sentence: 10 },   // said | guess | none
      timeOfDay: { value: 'none', status: 'none', sentence: 0 },
      weather: { value: 'rain', status: 'guess', sentence: 8 },          // rain carried on
      emotions: [],                                       // [{ characterId, emotion, quote }]
      guessedObjects: [],
    },
    audio_start: 36.1, audio_end: 62.22,
  }],
  notes: {
    questions: ['Did you say "masusakay" instead of "masumasakay"?' /* ... at most 6 */],
    unclearWords: [{ sentence: 3, word: 'masumasakay', maybe: 'masusakay', matters: true }],
    planned: [], fixes: [], warnings: [],
  },
}
```

How it works:
1. **Scenes**: the numbered sentences go in; 1 to 4 events that can be seen come out. Plans
   ("bukas", "next summer") and talk are not drawn. With fewer than 4, it looks once more.
2. **Understanding**: who is in each scene, what they do and where, who gives what to whom,
   place, time, weather, objects and feelings. Each fact is "said" (with its sentence) or "guess".
3. **Misheard words**: words that speech-to-text probably got wrong, such as "Tatae" for "Tatay".

Then `storyRules.js` checks the answers:
- Gender needs a word from the story (dalaga, lolo...); otherwise "unknown" (drawn from the back).
- "Lolo" or "Lola" in an old memory is drawn young. A couple is drawn as grown-ups.
- A feeling is kept only if its quote is really in that scene. Unproven facts become guesses.
- Rain carries on to the next scene unless the time changes.
- Questions for the parent come from anything unclear. The story text is never changed.

- Character ids such as `char_001` are local to one story, not database ids.
- `life_stage` keeps the six stages the app shows (`young_adult` becomes `adult`); the exact age
  group is in the character's `ageThen` / `ageNow`.
- A story with no event to draw yet is a `422 STORY_TOO_SHORT`. It waits and retries up to twice
  on HTTP 429 (rate limit). Other failures can be tried again.
- Settings for all three requests: temperature 0.2, up to 4,200 tokens, reasoning effort medium,
  strict JSON schema.

**`illustrationGenerator.generate(prompt, referenceImages)`** → `{ bytes, model, seed, width, height }`
- **GPT Image 2.6** (`openaiIllustrationGenerator.js`):
  - Sends `POST /v1/images/edits` with model `gpt-image-2.6-sunburst`, size 1536×1024, quality
    medium, one picture, and each reference as `image[]` (PNG or JPEG, up to 16).
  - Needs at least one reference: the style pages.
  - Fits the drawing into a white 1024×768 page and returns it as a JPEG, so the coloring
    screens work as before. `seed` is 0, because this API has no seed.
  - A failed call is not retried, because each call is paid.
- **FLUX** (`cloudflareIllustrationGenerator.js`):
  - `referenceImages`: up to 4 PNG or JPEG `Uint8Array`s, each smaller than 512×512. The prompt
    refers to them as "image 0" to "image 3", in that order.
  - Output is a JPEG, 1024×768 (landscape). Each call uses a new random seed.

**`scenePromptBuilder.build(scene, storyCharacters, cast)`** with GPT Image 2.6
(`storyWordsPromptBuilder.js`) → `{ prompt, references: [], characters, notes, styleSet }`
- The prompt, in this order:
  1. Copy the style of the reference images (line thickness, faces, white space), but not
     their people or scenes.
  2. The page style, with grown-ups drawn with adult bodies and a plain background.
  3. The storyteller's own words for the scene, in quotes.
  4. "Draw only what happens in this moment, nothing planned for the future."
  5. Facts: who is in it and nobody else; each character only once, doing the main action; who
     "I" and "ako" are; each person's age in years, hair and clothes; who gives what to whom;
     weather and time only if the story said them; the place.
  6. "No text, letters, numbers or watermarks."
- A family's `cast` choice wins for age and man or woman. Without one, the facts from story
  understanding are used. Animals and plants need no cast.
- `styleSet` is `animals` when everyone in the scene is an animal or plant, otherwise `people`.
  The service loads those pages through `stylePages.load(styleSet)` and sends them first.

**`scenePromptBuilder.build(scene, storyCharacters, cast)`** → `{ prompt, references, characters, notes }`
- `cast` is chosen by a person: `{ char_001: { design: 'female', lifeStage: 'adult' }, ... }`.
  Ages always come from `cast`, because the model's ages are often wrong. `notes` lists where
  the model suggested a different age.
- `references` is the ordered list of images to send, `{ characterId, design, lifeStage,
  view: 'face' }`, which maps to `characterRefPath({ familyId, characterId, lifeStage, view })`.
- The prompt applies the agreed page style (`PAGE_STYLE`): simple kawaii line art, thick rounded
  outlines, chubby characters with dot eyes, few objects, lots of white space, landscape.
- `characters` lists everyone in the scene. A cast entry with `reference: false` is described in
  words only and has no entry in `references`.

**`imageCleaner.clean(imageBytes)`** → grayscale PNG `Uint8Array`, same size as the input
- Pixels darker than 100 (of 255) become black, all others white, so gray and light color fill
  disappear.
- Solid black areas 13 pixels wide or more keep only their outline; thinner lines stay as they
  are. Both settings can be changed: `createSharpImageCleaner({ threshold, hollow, lineWidth })`.
- `lineWidth` (the app uses 7) thickens a page whose typical line is thinner, by at most 3 pixels.
  Lines are never made thinner. Diagonal lines can measure about 1 pixel more.
- With `lineWidth` off (the default), it gives the same result, pixel for pixel, as the cleanup
  script used in the experiments.

**`sceneReviser.revise({ scene, storyCharacters, request })`** → `{ visual, characters, setting, time, objects }`
- `request` is the parent's own words, such as "Lolo should be driving the jeep". Only what it
  asks for changes; the storyteller's words (`text`) never change.
- It throws if the answer names unknown people, lists someone twice, mentions people who are
  not in the scene, or uses an invalid life stage. Calling again usually works. It waits and
  retries up to twice on HTTP 429.
- `POST /scenes/:sceneId/revise` returns the result as a proposal and saves nothing.

## How a coloring page is made

1. `POST /process`: `SpeechToText` then `SceneDivider`. The story keeps `storyCharacters` and
   `storyNotes` (the parent's questions), and each scene keeps `characters`, `setting`, `time`,
   `objects` and `details` (columns added in
   `server/supabase/migrations/20261201000000_add_scene_details.sql` and
   `20261204000000_add_story_understanding.sql`).
2. `POST /approve-story`: the reviewer sends the scenes back, correcting the words, actions,
   settings or story characters where the model was wrong.
3. **With `OPENAI_API_KEY`:** `POST /scenes/:sceneId/coloring-pages`, with or without a `cast`.
   The prompt comes from `storyWordsPromptBuilder`, and the three style pages for `people` or
   `animals` are sent as the reference images. The page records each person as
   `story:char_00N`, or the saved character when the cast names one.
4. **With FLUX (no OpenAI key):** `POST /scenes/:sceneId/coloring-pages` with a `cast`, chosen by
   the family:
   ```json
   { "cast": [
     { "storyCharacterId": "char_001", "characterId": "<uuid>", "design": "female", "lifeStage": "adult" },
     { "storyCharacterId": "char_002", "characterId": "<uuid>", "design": "male", "lifeStage": "adult" }
   ] }
   ```
   `storyService` asks `scenePromptBuilder` for the prompt, loads each person's reference image
   in the order the prompt names them, and records the page size the generator returns
   (1024×768). A person in the scene without a `cast` entry returns **400**.
   - With `characterId`: the saved character's image at
     `characterRefPath({ familyId, characterId, lifeStage, view: "face" })`.
   - Without `characterId`: the person is described in words only, because the built-in faces are
     drawn in a different style from the page style. Set `SEND_BUILTIN_FACES=true` to send the
     face from `server/assets/characters/{design}/{lifeStage}_face.png` instead. Either way the
     page records `builtin:female` or `builtin:male`. This needs no uploads, so it works in
     memory mode:
     ```json
     { "cast": [{ "storyCharacterId": "char_002", "design": "male", "lifeStage": "elderly" }] }
     ```

Scenes without structured details (older stories, or the fake `SceneDivider`) keep the previous
behaviour: the prompt is `visual`, and reference images come from `referencePaths`.

**Temporary:** `cast` in the request stands in for the character registry, and the built-in
faces stand in for saved characters. When `familyCharacters` exists, the design, life stage and
reference image come from saved family characters instead.

## Known limits

- **Speech-to-text:** some words are misheard, such as "Hinilig" instead of "Kinilig". The
  story text keeps what was heard; the misheard words become questions for the parent.
- **Story understanding:** facts can still be wrong, so scenes need a person's review before
  approval. The checks catch unproven gender, feelings and places, but not every mistake.
- **Images:** pages can show extra or missing people, merged hands or the wrong vehicle.
  Filipino things such as a jeepney or a bangka can look generic without a reference picture of
  them. Grown-ups can look young, because the style pages show mostly children and animals.
  Cleanup removes gray fill but cannot fix these, and dark fill can turn into extra lines. Each
  page needs review (accept or reject) before a child sees it.
- **Cloudflare:** calls sometimes fail with HTTP 408 (timeout) or 500; trying again usually
  works. The free plan allows 10,000 Neurons per day, roughly 100 pages at this size with two
  references.
- **Designs:** only one female and one male design exist, each with six life stages. Two
  people of the same design and age in one scene are refused.

## Tests

```bash
npm --prefix server test
```

The adapter tests (`server/tests/speechToText.test.js`, `sceneDivider.test.js`,
`storyRules.test.js`, `storyWordsPromptBuilder.test.js`, `openaiIllustrationGenerator.test.js`,
`scenePromptBuilder.test.js`, `illustrationGenerator.test.js`, `imageCleaner.test.js`,
`sceneReviser.test.js`) make no network calls and cost nothing. They use saved answers from
real runs on the jeep test story in `server/tests/fixtures/doria/`
(`jeep.understanding-responses.json` holds the three GPT-OSS answers), small made-up answers
written in the test, or images built in the test.
