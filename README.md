# Litale

*Turning Family Stories into a Child's First Books.*

A family member records a story. Litale turns it into 1 to 4 scenes, draws a coloring page for
each scene in the family's chosen style, the child colors the pages, and the family reads the
finished book together.

Frontend (React 18 + Vite + Tailwind CSS 3) and backend (Node.js ES modules + Express + Supabase)
live in one repository. Both follow **Hexagonal Architecture (Ports & Adapters)**: the AI adapters
take and return plain data or bytes and never touch storage or database tables.

## Quick Start

```bash
# 1. Install dependencies (frontend + backend)
npm install
npm --prefix server install

# 2. Run tests and build
npm run test:all
npm run build

# 3. Run backend + frontend locally (no keys needed in memory mode)
npm run dev:server   # http://localhost:3000
npm run dev          # http://localhost:5173
```

To connect the frontend to your local backend, copy `.env.example` → `.env` and set
`VITE_API_MODE=http` and `VITE_API_BASE_URL=http://localhost:3000`.

Without API keys the backend uses offline fake adapters, so everything runs and tests pass
without a network.

## How a Story Becomes a Book

1. **Record**: record in the browser, or upload an audio file.
2. **Speech-to-text**: Whisper Large v3 (Groq) turns the audio into text with word timings.
3. **Story understanding**: GPT-OSS-120B (Groq) finds 1 to 4 scenes and, for each scene, who is
   in it, their age, what they do, who gives what to whom, the place, the weather and feelings,
   each with proof from the story. Code checks every fact, and unclear words become questions
   for the parent.
4. **Review**: the parent fixes the words or scene details and answers the questions.
5. **Coloring pages**: GPT Image 2.6 draws each scene from the storyteller's own words, the
   checked facts and the family's style pages. FLUX is the backup when GPT Image fails. Every
   page is cleaned to black lines on white and needs the parent's approval.
6. **Illustrate**: the child colors the pages; the coloring saves itself as they go.
7. **Read**: the family reads the finished book together.

## Project Layout

Dependency rule on both sides: **Adapters → Application → Domain**.

```
litale/
├── src/                                   # FRONTEND (React + Vite)
│   ├── domain/                            # Story rules, approval guard, port contracts
│   ├── application/                       # Story use cases
│   ├── adapters/
│   │   ├── inbound/                       # AppServicesContext (React boundary)
│   │   └── outbound/                      # mock/, http/, browser/ (MediaRecorder), fake/ (offline AI stand-ins)
│   └── config/container.js                # Frontend composition root
│
└── server/                                # BACKEND (Node.js ES modules)
    ├── assets/                            # Built-in character faces and the style pages
    ├── supabase/                          # schema.sql and migrations/
    └── src/
        ├── domain/
        │   ├── entities.js                # IDs, life stages, 1-to-4-scene validator, coloring page records
        │   ├── storyRules.js              # Checks on what the language model understood
        │   ├── storagePaths.js            # Private bucket paths + family ownership guard
        │   └── ports.js                   # All port contracts
        ├── application/
        │   └── storyService.js            # Owns database, storage and signed URLs; calls the AI ports
        ├── adapters/
        │   ├── inbound/http/createApp.js  # Express API
        │   └── outbound/
        │       ├── memory/                # Zero-setup local development and tests
        │       ├── supabase/              # Postgres, Auth, private Storage
        │       ├── ai/                    # Real AI adapters (Groq, OpenAI, Cloudflare)
        │       └── fake/                  # Offline AI adapters (used when keys are not set)
        └── config/container.js            # Backend composition root
```

## AI Ports

The AI adapters plug into `server/src/config/container.js` behind these ports:

| Port | Does |
|---|---|
| `speechToText.transcribe(audio)` | → `{ text, words: [{ word, start, end }] }` |
| `sceneDivider.divide(transcript)` | → `{ title, characters, scenes (1 to 4), notes }` |
| `scenePromptBuilder.build(scene, storyCharacters, cast)` | → `{ prompt, references, characters, notes, styleSet? }` |
| `stylePages.load(set)` | → the family's style pages (`people` or `animals`) |
| `illustrationGenerator.generate(prompt, referenceImages)` | → `{ bytes, model, seed, width, height }` |
| `imageCleaner.clean(imageBytes)` | → black-and-white PNG |
| `sceneReviser.revise({ scene, storyCharacters, request })` | → updated picture details for one scene |
| `builtinCharacterFaces.load(design, lifeStage)` | → a built-in face image |

`familyCharacters` (saved family characters) is not built yet.

See [docs/AI_ADAPTERS.md](docs/AI_ADAPTERS.md) for inputs, outputs, settings and known limits.

**Workflow rule:** coloring pages are made only after **both** the story and its characters are
approved (`canGenerateColoringPages`).

## Configuration

Backend settings go in `server/.env` (copy `server/.env.example`). Never commit it.

| Setting | Purpose |
|---|---|
| `STORAGE_MODE` | `memory` (default, lost on restart) or `supabase` |
| `AUTH_MODE` | `supabase` (default, real login) or `dev` (one test family, no login; local only) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase project (backend only) |
| `GROQ_API_KEY` | Speech-to-text, story understanding and scene edits |
| `OPENAI_API_KEY` | Coloring pages with GPT Image 2.6 (paid, about $0.05 a page) |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | FLUX: the backup with an OpenAI key, or the only image model without one |
| `CORS_ORIGIN` | The frontend's address |

Frontend settings go in `.env` (copy `.env.example`): `VITE_API_MODE` (`mock` or `http`) and
`VITE_API_BASE_URL`.

The backend prints its setup when it starts, for example
`storage=supabase, auth=dev, pictures=gpt-image, flux backup`.

## Private Storage

The database keeps file paths only; the API gives out short-lived signed URLs.

| Bucket | Path |
|---|---|
| `recordings` | `{familyId}/{storyId}.{ext}` |
| `artworks` | `{familyId}/{sceneId}/{artworkId}.png` |
| `illustrations` | `{familyId}/characters/{characterId}/{lifeStage}_{view}.png` |
| `illustrations` | `{familyId}/scenes/{sceneId}/{generationId}.raw.jpg` |
| `illustrations` | `{familyId}/scenes/{sceneId}/{generationId}.png` |

- The backend creates `familyId`, `storyId`, `sceneId` and `generationId` (UUID v4).
- `lifeStage`: `infant | child | teen | adult | middle_aged | elderly`; `view`: `face | full_body`.
- Making a page again creates a new `generationId`; an existing page is never overwritten.

## Using Supabase

1. In the Supabase SQL Editor, run these in order. Each one is safe to run again:
   1. `server/supabase/schema.sql` (tables, RLS and 3 private buckets; only for a new project)
   2. `server/supabase/migrations/20261201000000_add_scene_details.sql`
   3. `server/supabase/migrations/20261204000000_add_story_understanding.sql`
   4. `server/supabase/migrations/20261205000000_keep_story_progress.sql`
2. In `server/.env`, set `STORAGE_MODE=supabase`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
3. Restart `npm run dev:server`.

**Before the login screen exists:** set `AUTH_MODE=dev`. Every request then uses one test family
("Litale Test Family"), created in Supabase on first use, so the whole team can see its books in
the Supabase dashboard. It has no login, so it is for local development only; the server refuses
to start with it when `NODE_ENV=production`.

Saved in Supabase: books, scenes and their checked details, the parent's questions, every coloring
page and which one was accepted, the cover, and the child's coloring (saved a few seconds after
each change).

## Branches and Releases

- New work goes on its own branch and into `staging` through a pull request.
- `main` holds releases: `staging` is merged into `main` when a version is ready, and `main` is
  what gets deployed.
- Commit and pull request messages follow Conventional Commits.
