# Litale — Full-Stack Hexagonal Monorepo

*Turning Family Stories into a Child's First Books.*

Frontend (React 18 + Vite + Tailwind CSS 3) and Backend (Node.js ES modules + Express + Supabase) in one repository, both following **Hexagonal Architecture (Ports & Adapters)** so Doria's pure data/bytes AI adapters plug straight into the backend without touching storage or DB tables.

## Quick Start

```bash
# 1. Install deps (frontend + backend)
npm install
npm --prefix server install

# 2. Run tests & build
npm run test:all
npm run build

# 3. Run frontend + backend locally (zero external keys needed in memory mode)
npm run dev:server   # http://localhost:3000 (STORAGE_MODE=memory)
npm run dev          # http://localhost:5173
```

To connect the frontend to your local backend, copy `.env.example` → `.env` and set `VITE_API_MODE=http`.

## Monorepo Hexagonal Layout

Dependency rule on both sides: **Adapters → Application → Domain**.

```
litale/
├── src/                                   # FRONTEND (React + Vite)
│   ├── domain/                            # Entities, approval guard, port contracts
│   ├── application/                       # Story use cases
│   ├── adapters/
│   │   ├── inbound/                       # AppServicesContext (React boundary)
│   │   └── outbound/                      # mock/, http/, browser/ (MediaRecorder), fake/ (Doria UI stubs)
│   └── config/container.js                # Frontend composition root
│
└── server/                                # BACKEND (Node.js ES modules)
    ├── supabase/schema.sql                # Postgres tables + 3 private buckets + RLS (no character tables)
    └── src/
        ├── domain/
        │   ├── entities.js                # UUID v4, LIFE_STAGES (middle_aged), 4-scene validator, ColoringPage
        │   ├── storagePaths.js            # Exact private bucket paths + family ownership guard
        │   └── ports.js                   # Owned ports + Doria pure data/bytes AI ports
        ├── application/
        │   └── storyService.js            # Core owns DB + storage + signed URLs; calls Doria pure adapters
        ├── adapters/
        │   ├── inbound/http/createApp.js  # Express API (auth, stories, recordings, private signed URLs)
        │   └── outbound/
        │       ├── memory/                # Zero-setup local dev & test adapters
        │       ├── supabase/              # Postgres + Auth JWT + private Storage signed URLs
        │       ├── doria/                 # Real AI adapters (Groq, Cloudflare), used when API keys are set
        │       └── fake/                  # Offline fake AI adapters (used when keys are not set)
        └── config/container.js            # Backend composition root (STORAGE_MODE=memory|supabase)
```

## Agreed Contract with Doria

### 1. IDs (UUID v4 / Supabase `gen_random_uuid()`)
- Main backend creates `familyId`, `storyId`, `sceneId`, `generationId`.
- Doria's side creates `characterId`.

### 2. Private Supabase Storage (DB keeps paths only; API issues short-lived signed URLs)
| Bucket | Path Convention |
|---|---|
| `recordings` | `{familyId}/{storyId}.{ext}` |
| `artworks` | `{familyId}/{sceneId}/{artworkId}.png` |
| `illustrations` | `{familyId}/characters/{characterId}/{lifeStage}_{view}.png` |
| `illustrations` | `{familyId}/scenes/{sceneId}/{generationId}.raw.jpg` |
| `illustrations` | `{familyId}/scenes/{sceneId}/{generationId}.png` |

- `lifeStage`: `infant | child | teen | adult | middle_aged | elderly`
- `view`: `face | full_body`
- Regenerating a scene creates a new `generationId` — never overwrites an existing page.

### 3. Plugging In Doria's Adapters (`server/src/config/container.js`)
Doria's ES modules plug into `server/src/config/container.js` behind these pure data/bytes ports (no DB/storage inside AI adapters):
- `SpeechToText.transcribe(audio)` → `{ text, words: [{ word, start, end }] }`
- `SceneDivider.divide(transcript)` → `{ title, scenes: [4 scenes] }` *(core strips `sentence_start`/`sentence_end` after validation)*
- `IllustrationGenerator.generate(prompt, referenceImages)` → raw image bytes *(max 4 refs, `<512×512`)*
- `ImageCleaner.clean(imageBytes)` → PNG bytes
- `ScenePromptBuilder.build(scene, storyCharacters, cast)` → `{ prompt, references, notes }` *(no API; builds each page's prompt from scene data)*
- `FamilyCharacters` → TBD by Doria (no character tables or endpoints created yet)

Real adapters for the first four live in `server/src/adapters/outbound/doria/` and are used when
`GROQ_API_KEY` and `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN` are set (the image cleaner
switches on with the Cloudflare keys). See
[docs/AI_ADAPTERS.md](docs/AI_ADAPTERS.md) for inputs, outputs, open decisions and known limits.

**Workflow rule enforced in domain & backend service:** Coloring pages generate only after **both** story approval and character approval (`canGenerateColoringPages`).

## Switching Backend to Supabase

1. In the Supabase SQL Editor, run these in order. Each one is safe to run again:
   1. `server/supabase/schema.sql` (tables, RLS and 3 private buckets; only for a new project)
   2. `server/supabase/migrations/20261201000000_add_scene_details.sql`
   3. `server/supabase/migrations/20261204000000_add_story_understanding.sql`
   4. `server/supabase/migrations/20261205000000_keep_story_progress.sql`
2. Copy `server/.env.example` → `server/.env`, set:
   ```env
   STORAGE_MODE=supabase
   SUPABASE_URL=https://<project>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
   ```
3. Restart `npm run dev:server`.

**Before the login screen exists:** set `AUTH_MODE=dev`. Every request then uses one test family
("Litale Test Family"), created in Supabase on first use, so the whole team can see its books in
the Supabase dashboard. It has no login, so it is for local development only; the server refuses
to start with it when `NODE_ENV=production`.

Saved in Supabase: books, scenes and their checked details, the parent's questions, every coloring
page and which one was accepted, the cover, and the child's coloring (saved a few seconds after
each change).
