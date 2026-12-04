# Litale — Team Integration & Handoff Guide (For Bool & Doria)

> **Maintained by:** Perez (Backend & Architecture)
> **Base branch:** `staging`
> **Stack:** React 18 + Vite + Tailwind CSS (`src/`) · Node.js ES Modules + Express + Supabase (`server/`)

This document covers everything **Bool (Frontend / UI)** and **Doria (AI & Family Characters)** need to work on top of `staging` cleanly without stepping on each other's code.

---

## 0. Quick Start (Both Teammates)

```bash
git checkout staging
git pull origin staging

# Install frontend + backend dependencies
npm install
npm --prefix server install

# Verify everything passes before making changes
npm run test:all
npm run build
```

### Running Locally
```bash
# Terminal 1 — Backend (http://localhost:3000)
# Defaults to STORAGE_MODE=memory (no Supabase keys needed for local dev)
npm run dev:server

# Terminal 2 — Frontend (http://localhost:5173)
npm run dev
```

> **Security rule:** Never commit `.env` or `server/.env`. Never put `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, or `CLOUDFLARE_API_TOKEN` in any frontend file or `VITE_*` variable.

---

## 1. Shared Rules & Agreed Contracts

### Hexagonal Dependency Rule
Both `src/` (frontend) and `server/src/` (backend) follow **Hexagonal Architecture (Ports & Adapters)**:
- **`domain/`** — Pure entities, validation, workflow rules, port contracts. Zero framework/DB/HTTP imports.
- **`application/`** — Use cases orchestrating domain + ports.
- **`adapters/inbound/`** — Driving adapters (React context on frontend; Express routes on backend).
- **`adapters/outbound/`** — Swappable implementations (`mock/`, `http/`, `browser/`, `memory/`, `supabase/`, `fake/`).
- **`config/container.js`** — Composition root wiring env → adapters → use cases.

### Shared IDs (UUID v4 / Supabase `gen_random_uuid()`)
| ID | Created By |
|---|---|
| `familyId`, `storyId`, `sceneId`, `generationId`, `artworkId` | **Backend (Perez)** |
| `characterId` | **Doria** |

### Private Supabase Storage Layout
All 3 buckets are **private** (no public URLs). Database tables store **file paths only**; the backend verifies family membership and returns **short-lived signed URLs** (`audioUrl`, `rawUrl`, `pageUrl`, `artworkUrl`, `url`).

| Bucket | Path Convention |
|---|---|
| `recordings` | `{familyId}/{storyId}.{ext}` |
| `artworks` | `{familyId}/{sceneId}/{artworkId}.png` |
| `illustrations` | `{familyId}/characters/{characterId}/{lifeStage}_{view}.png` |
| `illustrations` | `{familyId}/scenes/{sceneId}/{generationId}.raw.jpg` |
| `illustrations` | `{familyId}/scenes/{sceneId}/{generationId}.png` |

- **`lifeStage`:** `infant | child | teen | adult | middle_aged | elderly` *(note underscore in `middle_aged`)*
- **`view`:** `face | full_body`
- **No overwrite rule:** Regenerating a coloring page always creates a new `generationId`.

### Enforced Workflow Rule
Final coloring pages **cannot** be generated until **both** the story draft and its characters are approved (`storyApproved && charactersApproved`). The backend rejects early attempts with **`409 Conflict`**.

---

## 2. Handoff for Bool (Frontend / UI)

### Golden Rules for Frontend Code
1. **Never call `fetch()` or Supabase directly inside screens/components.** Use `useAppServices()` from `src/adapters/inbound/AppServicesContext.jsx` (and add new use cases/adapter methods in `src/application/` + `src/adapters/outbound/http/` when connecting new endpoints).
2. **Switch offline vs live backend via root `.env`** (copy `.env.example` → `.env`):
   ```env
   # Offline UI work (in-memory mock data, no backend needed)
   VITE_API_MODE=mock

   # Connected to local Node backend
   VITE_API_MODE=http
   VITE_API_BASE_URL=http://localhost:3000

   # Browser mic: "auto" (real MediaRecorder + automatic mock fallback) | "mock"
   VITE_RECORDER_MODE=auto
   ```
3. **Doria-owned frontend ports (`src/adapters/outbound/fake/doriaFakeAdapters.js`) stay fake** for now until Doria's endpoints/character flows are wired through the backend.

### Wiring Supabase Auth (Sign-In & Family Onboarding)
When you build the Sign-In / Family screens:
1. Ask Perez for the **Supabase Project URL** and **Publishable key (`sb_publishable_...`)** *(never the Secret key)*.
2. Use `@supabase/supabase-js` on the frontend **only for Auth sign-in/sign-up** to obtain `session.access_token`.
3. Pass the token getter into `createAppServices({ getAuthToken })` in `src/main.jsx` — every `httpClient` request will automatically include `Authorization: Bearer <token>`.
4. **First-time user onboarding flow:**
   - After login, call `GET /api/auth/me`.
   - If it returns **`403`** (`"User does not belong to a family yet"`), show the **Create Family** screen and `POST /api/families` with `{ name, displayName, role }`.
   - Once created, `GET /api/auth/me` and all `/api/*` endpoints work normally.

### Backend REST API Reference
Full spec also lives in `server/API.md`. Base URL: `http://localhost:3000`.

#### Health & Onboarding
| Endpoint | Auth | Request | Response |
|---|---|---|---|
| `GET /health` | Public | — | `200` `{ status: "ok", service: "litale-backend" }` |
| `POST /api/families` | JWT only | `{ name, displayName?, role?, voiceId? }` | `201` `{ family, member }` |

#### Auth & Family
| Endpoint | Request | Response |
|---|---|---|
| `GET /api/auth/me` | — | `200` `{ id, familyId, name, voiceId }` |
| `GET /api/families/me` | — | `200` `{ family, members }` |
| `POST /api/families/members` | `{ userId, displayName, role?, voiceId? }` (`storyteller \| guardian \| child`) | `201` `FamilyMember` |

#### Stories & Workflow
| Endpoint | Request | Response |
|---|---|---|
| `GET /api/stories` | — | `200` `Story[]` *(newest first, signed `audioUrl`)* |
| `POST /api/stories` | `multipart/form-data`: `audio` (optional file), `durationSeconds`, `promptId?`, `title`, `narratorName` | `201` `Story` |
| `GET /api/stories/:id` | — | `200` `Story` *(with 4 scenes once processed)* |
| `PUT /api/stories/:id` | JSON `Story` patch (`title`, `scenes`, `illustrations`, `status`) | `200` `Story` |
| `POST /api/stories/:id/process` | — *(triggers SpeechToText → SceneDivider)* | `200` `Story` *(populated `transcript`, `word_timings`, 4 `scenes`)* |
| `POST /api/stories/:id/approve-story` | `{ title?, scenes, characters? }` *(exact 4 scenes; send scenes back with their `characters`, `setting`, `time`, `objects`; `characters` = corrected story characters)* | `200` `Story` (`storyApproved: true`) |
| `POST /api/stories/:id/approve-characters` | `{ characterIds: string[] }` | `200` `Story` (`charactersApproved: true`) |

#### Coloring Pages & Child Artworks
| Endpoint | Request | Response |
|---|---|---|
| `POST /api/stories/:id/scenes/:sceneId/coloring-pages` | `{ cast: [{ storyCharacterId, characterId, design, lifeStage }] }` for scenes with structured details (`design`: `female` or `male`; reference images load from `characterRefPath(characterId, lifeStage, "face")`). Older scenes without details: `{ characters?: [{ characterId, life_stage }], referencePaths?: string[] }` *(max 4 refs)* | `201` `ColoringPage` *(signed `rawUrl`, `pageUrl`)* — **`409`** if unapproved, **`400`** if a person in the scene has no `cast` entry |
| `GET /api/stories/:id/scenes/:sceneId/coloring-pages` | — | `200` `ColoringPage[]` *(version history)* |
| `PATCH /api/stories/:id/scenes/:sceneId/coloring-pages/:generationId` | `{ status: "accepted" \| "rejected" }` | `200` `ColoringPage` |
| `POST /api/stories/:id/scenes/:sceneId/artworks` | `multipart/form-data`: `file` (PNG) | `201` `{ id, familyId, sceneId, artwork_path, artworkUrl, createdAt }` |
| `GET /api/stories/:id/scenes/:sceneId/artworks` | — | `200` `Artwork[]` *(signed `artworkUrl`)* |
| `POST /api/files` | `multipart/form-data`: `file`, `kind`, `storyId?`, `sceneId?` | `201` `{ bucket, key, path, url }` |
| `GET /api/files/:encodedKey` | `encodeURIComponent("<bucket>/<familyId>/...")` | `200` `{ url }` *(**`403`** on cross-family path)* |

### Remaining UI Screens Owned by Bool
- **Sign-In / Sign-Up & Create Family** screen (Supabase Auth + `POST /api/families`).
- **Scenes UI update:** support Doria's 4-scene shape (`position` 1–4, `text`, `visual`, `audio_start`/`audio_end`, plus `characters`, `setting`, `time`, `objects` to send back unchanged or corrected on approval) and generated 1024×768 coloring pages (`pageUrl`) + **Accept / Reject / Regenerate** controls per scene.
- **Character Approval screen** (between Step 2 Review and Step 3 Illustrate) — coordinate final fields with Doria once `FamilyCharacters` is defined.

---

## 3. Handoff for Doria (AI & Family Characters)

### Where Your Code Plugs Into `server/`
The Node.js backend (`server/`, `"type": "module"`) is already wired for your ES modules behind hexagonal ports:

- **Port contracts:** `server/src/domain/ports.js`
- **Entities & validators:** `server/src/domain/entities.js`
- **Storage path builders:** `server/src/domain/storagePaths.js`
- **Orchestration service (already written):** `server/src/application/storyService.js`
- **Current fake adapters (reference shapes):** `server/src/adapters/outbound/fake/doriaFakeAdapters.js`
- **Composition root (swap fakes → your real adapters here):** `server/src/config/container.js`

Recommended folder for your real adapters when merging into this repo:
`server/src/adapters/outbound/doria/`

### Exact Backend Port Signatures (Pure Data / Bytes Only)
Your AI adapters **do not** touch Supabase Storage or story/scene/coloring_page tables — `storyService.js` loads bytes from private buckets, calls your adapter, uploads outputs, and writes DB rows.

#### 1. `SpeechToText`
```js
// audioBytes: Uint8Array (downloaded by core from private "recordings" bucket)
async transcribe(audioBytes) -> {
  text: string,
  words: Array<{ word: string, start: number, end: number }> // seconds
}
```

#### 2. `SceneDivider`
```js
// transcript: { text, words } from SpeechToText
async divide(transcript) -> {
  title: string,
  scenes: Array<{
    position: 1 | 2 | 3 | 4,        // always exactly 4 scenes
    sentence_start: number,         // validated by core, NOT stored in DB
    sentence_end: number,           // validated by core, NOT stored in DB
    text: string,                   // what the child reads
    visual: string,                 // drawing prompt
    audio_start?: number | null,    // seconds (nullable if no word timestamps)
    audio_end?: number | null,
  }>
}
```
*Note: Core validates `scenes.length === 4`, `position` 1–4, and `sentence_start <= sentence_end`, strips `sentence_start`/`sentence_end`, and assigns UUID `sceneId`s.*

#### 3. `IllustrationGenerator`
```js
// prompt: string (scene.visual)
// referenceImages: Uint8Array[] (max 4, loaded by core from private "illustrations" bucket)
async generate(prompt, referenceImages) ->
  Uint8Array
  // OR (preferred if you want model & seed stored in coloring_pages):
  { bytes: Uint8Array, model?: string, seed?: number }
```

#### 4. `ImageCleaner`
```js
// imageBytes: Uint8Array (raw output from IllustrationGenerator)
async clean(imageBytes) -> Uint8Array // black-and-white coloring page PNG bytes
```

### What Backend Core Already Does Automatically Around Your Adapters
When `storyService.generateSceneColoringPage(...)` runs:
1. Checks `canGenerateColoringPages(story)` → blocks with `409` unless both story and characters are approved.
2. Enforces `referencePaths.length <= 4` and verifies every path starts with `{familyId}/`.
3. Downloads reference image bytes from private bucket `illustrations`.
4. Generates a new UUID `generationId` (never overwrites).
5. Calls `illustrationGenerator.generate(...)` → uploads raw bytes to `illustrations/{familyId}/scenes/{sceneId}/{generationId}.raw.jpg`.
6. Calls `imageCleaner.clean(rawBytes)` → uploads PNG bytes to `illustrations/{familyId}/scenes/{sceneId}/{generationId}.png`.
7. Saves the `coloring_pages` row (`status: 'ready_for_review'`, `raw_path`, `page_path`, `width: 1024`, `height: 1024`, `model`, `seed`, `characters`).
8. If `generate` or `clean` throws, catches it and saves `status: 'failed'`, `raw_path: null`, `page_path: null`, `error_message` automatically.

### Server Environment Variables (Already Reserved)
`server/.env.example` already reserves:
```env
GROQ_API_KEY=
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_API_TOKEN=
```

### Still Open for Doria
1. ~~Port the image cleanup Python script to a Node ES module implementing `ImageCleaner.clean(imageBytes) -> Uint8Array`.~~ Done: `server/src/adapters/outbound/doria/sharpImageCleaner.js`.
2. Define the **`FamilyCharacters`** port interface + character tables/migrations (intentionally **omitted** from `server/supabase/schema.sql`).
3. Confirm whether character reference images (`{familyId}/characters/{characterId}/{lifeStage}_{view}.png`) will be uploaded through `FileStorage` or a dedicated character upload endpoint once `FamilyCharacters` is defined.
4. Plug your 4 AI adapters into `server/src/config/container.js` and run `npm --prefix server test`.

---

## 4. Database Schema Status (`server/supabase/schema.sql`)

Already applied to Supabase (with RLS enabled + 3 private buckets):
- `families`
- `family_members`
- `stories` (`audio_path`, `transcript`, `word_timings`, `story_approved`, `characters_approved`, `approved_character_ids`, `illustrations`)
- `scenes` (`id`, `story_id`, `position` 1–4, `title`, `text`, `visual`, `audio_start`, `audio_end`)
- `coloring_pages` (`generation_id`, `scene_id`, `story_id`, `family_id`, `status`, `raw_path`, `page_path`, `width`, `height`, `model`, `seed`, `characters`, `error_message`)
- `artworks` (`id`, `family_id`, `scene_id`, `artwork_path`)

*Character tables are intentionally NOT in `schema.sql` — owned by Doria.*

---

## 5. Git Conventions

- Branch off **`staging`**: `feat/<short-name>`, `refactor/<short-name>`, `fix/<short-name>`, `docs/<short-name>`.
- Use Conventional Commits: `feat(ui): ...`, `feat(ai): ...`, `feat(backend): ...`, `fix(api): ...`.
- Open Pull Requests targeting **`staging`** (never push directly to `main`).
- Run `npm run test:all && npm run build` before opening a PR.
