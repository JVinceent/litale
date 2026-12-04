# AI Adapters (Speech-to-Text, Scene Division, Illustration)

Real implementations of the Doria-owned AI ports in `server/src/domain/ports.js`. They follow
the contracts in `docs/TEAM_HANDOFF.md`: plain data and bytes in and out, no storage or database
access, keys passed in by the composition root.

| File (`server/src/adapters/outbound/doria/`) | Port | Service |
|---|---|---|
| `groqSpeechToText.js` | `speechToText.transcribe(audioBytes)` | Whisper Large v3 on Groq |
| `groqSceneDivider.js` | `sceneDivider.divide(transcript)` | GPT-OSS-120B on Groq |
| `cloudflareIllustrationGenerator.js` | `illustrationGenerator.generate(prompt, referenceImages)` | FLUX.2 klein 4B on Cloudflare Workers AI |
| `scenePromptBuilder.js` | `scenePromptBuilder.build(scene, storyCharacters, cast)` | No API; builds the image prompt |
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
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | `illustrationGenerator`, `imageCleaner` |

`imageCleaner` needs no key, but it is switched on together with the real generator, because the
fake generator returns placeholder bytes instead of an image.

The API adapters use Node's built-in `fetch`, `FormData` and `Blob` (Node 18 or newer).
`imageCleaner` uses the `sharp` package, which `npm --prefix server ci` installs.

## Inputs and outputs

**`speechToText.transcribe(audioBytes, { fileName }?)`** → `{ text, words: [{ word, start, end }] }`
- The audio format is detected from the bytes (m4a, mp3, wav, ogg, flac, webm). `fileName` is
  only needed for other formats.
- Empty bytes throw an error. Groq's free tier accepts files up to 25 MB.

**`sceneDivider.divide({ text, words })`** → the existing contract, plus character data:

```js
{
  title: 'Grandparent Story',
  characters: [{ id: 'char_002', role: 'grandfather', name: 'Isko', clothing: null }],
  scenes: [{
    position: 2, sentence_start: 8, sentence_end: 14,
    text: 'One day, umulan ng malakas. Nabasa yung mga libro ko. ...', // storyteller's own words
    visual: 'Lolo Isko hands his jacket to ...',                         // English description
    characters: [{ character_id: 'char_002', life_stage: 'middle_aged', action: 'gives a jacket to char_001' }],
    setting: 'outside during rain', time: null, objects: ['jacket', 'wet books'],
    audio_start: 32.02, audio_end: 48.5,
  } /* 4 scenes in total */],
}
```

- Character ids such as `char_001` are local to one story, not database ids.
- `life_stage` is one of `infant, child, teen, adult, middle_aged, elderly` or `unknown`.
- It throws if the answer fails the checks: exactly 4 scenes, positions 1–4, every sentence
  used once, valid character ids, and actions mentioning only people in the scene. Calling
  again usually works. It waits and retries up to twice on HTTP 429 (rate limit).

**`illustrationGenerator.generate(prompt, referenceImages)`** → `{ bytes, model, seed, width, height }`
- `referenceImages`: up to 4 PNG or JPEG `Uint8Array`s, each smaller than 512×512. The prompt
  refers to them as "image 0" to "image 3", in that order.
- Output is a JPEG, 1024×768 (landscape).
- Each call uses a new random seed, so regenerating gives a different picture.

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

1. `POST /process`: `SpeechToText` then `SceneDivider`. The story keeps `storyCharacters`, and each
   scene keeps `characters`, `setting`, `time` and `objects` (columns added in
   `server/supabase/migrations/20261201000000_add_scene_details.sql`).
2. `POST /approve-story`: the reviewer sends the scenes back, correcting actions, settings or
   story characters where the model was wrong.
3. `POST /scenes/:sceneId/coloring-pages` with a `cast`, chosen by the family:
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

- **Speech-to-text:** some words are misheard, such as "Hinilig" instead of "Kinilig".
- **Scene division:** facts can be wrong: reversed actions (who gives and who receives), wrong
  ages and invented details. Scenes need a person's review before approval.
- **Images:** pages can show extra or missing people, merged hands or the wrong vehicle.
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
`scenePromptBuilder.test.js`, `illustrationGenerator.test.js`, `imageCleaner.test.js`,
`sceneReviser.test.js`) make no
network calls. They use saved responses from a real run on a test story, in
`server/tests/fixtures/doria/`, or small images built in the test.
