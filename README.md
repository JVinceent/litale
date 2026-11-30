# Litale — Frontend (Hexagonal Architecture)

*Turning Family Stories into a Child's First Books.*

React 18 + Vite + Tailwind CSS 3 + Lucide icons, structured with **Hexagonal Architecture (Ports & Adapters)** so UI and domain rules stay decoupled from the backend and Doria's AI/character services.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173 (mock + fake adapters by default)
npm test         # runs domain, workflow-guard, and adapter contract tests
npm run build    # production build in dist/
```

## Hexagonal Architecture

Dependency rule: **Adapters → Application → Domain**.
`src/domain/` and `src/application/` have zero React, DOM, or `fetch` imports.

```
src/
├── domain/                              # CORE — entities, workflow rules, port contracts
│   ├── story.js                         # Story/Scene/Character types, approval guard (canGenerateColoringPages)
│   └── ports.js                         # Owned ports + Doria's 5 ports
├── application/                         # USE CASES — orchestrate domain + ports
│   └── storyUseCases.js                 # Story workflow + character approval + single-scene coloring generation
├── adapters/
│   ├── inbound/                         # DRIVING ADAPTER (React UI boundary)
│   │   └── AppServicesContext.jsx       # React Context + useAppServices()
│   └── outbound/                        # DRIVEN ADAPTERS
│       ├── mock/                        # Offline mocks for owned ports (stories, auth, fileStorage, voiceNarrator)
│       ├── http/                        # REST fetch adapters for owned backend ports (stories, auth, fileStorage)
│       ├── browser/                     # Real MediaRecorder adapter with graceful mock fallback
│       └── fake/                        # Fake adapters ONLY for Doria-owned ports (sample data, draft shapes)
├── config/
│   └── container.js                     # COMPOSITION ROOT — wires env → adapters → use cases
├── screens/                             # Step 1–4 screens (consume useAppServices())
├── hooks/                               # useRecorder (AudioRecorderPort), useReadAloud (VoiceNarratorPort)
├── components/                          # Pure UI components
├── constants/                           # Steps, prompts, palettes, sample seed stories
└── utils/formatTime.js
```

## Port Ownership Split

### Owned by Main Repo (Mock + HTTP/Browser adapters)
- `StoryRepositoryPort` — stories & recording metadata (`GET/POST /api/stories`, `PUT /api/stories/:id`)
- `AuthPort` — accounts, sign-in, active `familyId` (`GET /api/auth/me`)
- `FileStoragePort` — general file storage (`POST /api/files`, `GET /api/files/:key`) *(confirm final contract with Doria)*
- `AudioRecorderPort` — browser `MediaRecorder` with automatic mock fallback
- `VoiceNarratorPort` — narration playback hook (fake adapter for now; falls back to browser `speechSynthesis`)

### Owned by Doria (Separate Repo — Ports + Fake Adapters ONLY here)
Do not implement real adapters, AI calls, prompts, or character DB tables in this repo until integrated:
1. `SpeechToText` — story recording → `{ text, words: [{ word, start, end }] }` *(draft)*
2. `SceneDivider` — transcript → `{ title, scenes: [4 scenes, positions 1–4] }` *(draft)*
3. `FamilyCharacters` — character extraction + saved family characters (`infant | child | teen | adult | middle-aged | elderly`) + approval
4. `IllustrationGenerator` — scene visual + character refs → 1024×1024 image per scene (regeneratable per scene)
5. `ImageCleaner` — generated image → black-and-white coloring page

**Workflow rule enforced in domain & use cases:** Final coloring pages can only be generated after **both** the story and its characters are approved (`canGenerateColoringPages(story)`).

**Shared IDs to agree on with Doria:** `familyId`, `storyId`, `sceneId`, and `FileStoragePort`.

## Connecting Your Main Backend

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

- **Offline demo (default):** `VITE_API_MODE=mock`
- **Live main backend:** `VITE_API_MODE=http` and `VITE_API_BASE_URL=http://localhost:3000`
- **Microphone recording:** `VITE_RECORDER_MODE=auto` (uses real `MediaRecorder`, falls back to mock if unavailable/denied)

| Owned Backend Endpoint | Request | Response |
|---|---|---|
| `GET /api/auth/me` *(optional)* | — | `{ id, familyId, name, voiceId }` |
| `GET /api/stories?familyId=...` | — | `Story[]` (or `{ stories: Story[] }`) |
| `POST /api/stories` | `multipart/form-data`: `audio` (optional), `familyId`, `durationSeconds`, `promptId`, `title`, `narratorName` | `201` `Story` |
| `PUT /api/stories/:id` | JSON `Story` | `200` `Story` |
| `POST /api/files` *(draft)* | `multipart/form-data`: `file`, `familyId`, `storyId?`, `sceneId?`, `kind` | `201` `{ key, url }` |
| `GET /api/files/:key` *(draft)* | — | `{ url }` |

To attach a Supabase/Firebase JWT to every request, pass `getAuthToken` into `createAppServices({ getAuthToken })` in `src/main.jsx`.

## Design System & Accessibility

Tokens live in `tailwind.config.js` under `colors.litale`. Built for ages 6–9 and 70+ with WCAG AA contrast, large touch targets, reduced-motion support, and `aria-live="polite"` feedback through Pagong.
