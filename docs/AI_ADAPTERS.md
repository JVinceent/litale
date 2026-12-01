# AI Adapters (Speech-to-Text, Scene Division, Illustration)

Real implementations of the Doria-owned AI ports in `server/src/domain/ports.js`. They follow
the contracts in `docs/TEAM_HANDOFF.md`: plain data and bytes in and out, no storage or database
access, keys passed in by the composition root.

| File (`server/src/adapters/outbound/doria/`) | Port | Service |
|---|---|---|
| `groqSpeechToText.js` | `speechToText.transcribe(audioBytes)` | Whisper Large v3 on Groq |
| `groqSceneDivider.js` | `sceneDivider.divide(transcript)` | GPT-OSS-120B on Groq |
| `cloudflareIllustrationGenerator.js` | `illustrationGenerator.generate(prompt, referenceImages)` | FLUX.2 klein 4B on Cloudflare Workers AI |
| `scenePromptBuilder.js` | none yet (see decision 2) | No API; builds the image prompt |

`imageCleaner` still uses the fake adapter. `familyCharacters` (the character registry) is not
built yet.

## Configuration

`server/src/config/container.js` uses a real adapter when its keys are set and the fake one
otherwise, so local development and tests run offline without keys.

| Variable | Used by |
|---|---|
| `GROQ_API_KEY` | `speechToText`, `sceneDivider` |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | `illustrationGenerator` |

No extra npm dependencies are needed. The adapters use Node's built-in `fetch`, `FormData` and
`Blob` (Node 18 or newer).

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

**`illustrationGenerator.generate(prompt, referenceImages)`** → `{ bytes, model, seed }`
- `referenceImages`: up to 4 PNG or JPEG `Uint8Array`s, each smaller than 512×512. The prompt
  refers to them as "image 0" to "image 3", in that order.
- Output is a JPEG, 1024×768 (landscape).
- Each call uses a new random seed, so regenerating gives a different picture.

**`buildScenePrompt(scene, characters, cast)`** → `{ prompt, references, notes }`
- `cast` is chosen by a person: `{ char_001: { design: 'female', lifeStage: 'adult' }, ... }`.
  Ages always come from `cast`, because the model's ages are often wrong. `notes` lists where
  the model suggested a different age.
- `references` is the ordered list of images to send, `{ characterId, design, lifeStage,
  view: 'face' }`, which maps to `characterRefPath({ familyId, characterId, lifeStage, view })`.
- The prompt applies the agreed page style: clean medium-weight outlines, white inside every
  shape, simple layered background, landscape.

## Open decisions

Found by running `storyService` with these adapters against the memory backend:

1. **Keep the structured scene data.** `validateAndPrepareScenes` keeps only `id, position,
   title, text, visual, audio_start, audio_end`, so `characters`, `setting`, `time` and
   `objects` are dropped. The prompt builder needs them. Proposal: store them on the scene.
2. **Build the prompt from scene data.** `generateSceneColoringPage` sends
   `scene.visual ?? scene.text`, so pages get no page style and use the model's own wording,
   including age mistakes a reviewer may have corrected. Proposal: call `buildScenePrompt`
   with the approved cast and send its `prompt`. The port stays the same.
3. **Page size.** Coloring page records are saved as 1024×1024, but pages are 1024×768.
   Proposal: record the size the adapter returns, or set 1024×768.
4. **Character data.** `buildScenePrompt` needs a design and life stage per character, plus
   their reference images. This belongs to the `familyCharacters` port.

## Known limits

- **Speech-to-text:** some words are misheard, such as "Hinilig" instead of "Kinilig".
- **Scene division:** facts can be wrong: reversed actions (who gives and who receives), wrong
  ages and invented details. Scenes need a person's review before approval.
- **Images:** pages can show extra or missing people, merged hands, gray or color fill, or the
  wrong vehicle. Each page needs review (accept or reject) before a child sees it.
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
`scenePromptBuilder.test.js`, `illustrationGenerator.test.js`) make no network calls. They use
saved responses from a real run on a test story, in `server/tests/fixtures/doria/`.
