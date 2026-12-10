# Litale Backend API Reference

Base URL (local): `http://localhost:3000`
Auth header (when `STORAGE_MODE=supabase`): `Authorization: Bearer <supabase-access-token>`
*(When `STORAGE_MODE=memory`, auth defaults to dev user `"Lola"` and accepts optional `x-dev-user-id` / `x-dev-family-id` headers.)*

All storage buckets (`recordings`, `artworks`, `illustrations`) are **private**. DB tables store paths only; responses include short-lived signed URLs (`audioUrl`, `rawUrl`, `pageUrl`, `artworkUrl`, `url`).
*(When `STORAGE_MODE=memory`, signed URLs point to `GET /mock-signed/<bucket>/<path>?exp=<unix seconds>`, which serves the file until it expires (`403` after, `404` if missing). The route exists only in memory mode, for local development.)*

---

## Health, Auth & Onboarding

| Method & Path | Auth | Request | Response |
|---|---|---|---|
| `GET /health` | Public | — | `200` `{ status: "ok", service: "litale-backend" }` |
| `POST /api/auth/signup` | Public | `{ email, password, name? }` | `201` `{ accessToken, refreshToken, user, familyId, needsOnboarding, emailConfirmationRequired? }` |
| `POST /api/auth/login` | Public | `{ email, password }` | `200` `{ accessToken, refreshToken, user, familyId, needsOnboarding }` |
| `POST /api/auth/refresh` | Public | `{ refreshToken }` | `200` `{ accessToken, refreshToken, user, familyId, needsOnboarding }` |
| `POST /api/auth/logout` | Public / Bearer | `{ refreshToken? }` | `200` `{ signedOut: true }` |
| `POST /api/families` | JWT only *(no family needed yet)* | `{ name, displayName?, role?, voiceId? }` | `201` `{ family, member }` *(family includes 6-char `inviteCode`)* |
| `POST /api/families/join` | JWT only *(no family needed yet)* | `{ inviteCode, displayName?, role?, voiceId? }` | `200` `{ family, member }` (`404` if invite code invalid) |

## Auth & Family

| Method & Path | Request | Response |
|---|---|---|
| `GET /api/auth/me` | — | `200` `{ id, familyId, name, voiceId }` |
| `GET /api/families/me` | — | `200` `{ family, members }` |
| `PATCH /api/families/me` | `{ name }` | `200` `Family` |
| `GET /api/families/stats` | — | `200` `{ totalStories, completedBooks, totalArtworks, memberCount }` |
| `POST /api/families/members` | `{ userId, displayName, role?, voiceId? }` | `201` `FamilyMember` |
| `PATCH /api/families/members/:memberId` | `{ displayName?, role?, voiceId? }` | `200` `FamilyMember` |
| `DELETE /api/families/members/:memberId` | — | `200` `{ deleted: true, id }` (`400` if last member) |

`role`: `storyteller | guardian | child`

## Stories & Workflow

| Method & Path | Request | Response |
|---|---|---|
| `GET /api/stories` | — | `200` `Story[]` *(newest first, with signed `audioUrl`)* |
| `POST /api/stories` | `multipart/form-data`: `audio` (file, optional), `durationSeconds`, `promptId?`, `title`, `narratorName` | `201` `Story` |
| `GET /api/stories/:id` | — | `200` `Story` *(with 4 scenes once processed)* |
| `PUT /api/stories/:id` | JSON `Story` patch (`title`, `scenes`, `illustrations`, `status`, etc.) | `200` `Story` |
| `DELETE /api/stories/:id` | — | `200` `{ deleted: true, id }` |
| `POST /api/stories/:id/process` | — *(runs `SpeechToText` → `SceneDivider`)* | `200` `Story` *(populated `transcript`, `word_timings`, `storyCharacters`, `storyNotes` (questions for the parent, misheard words, planned events), and 1 to 4 `scenes` with `characters`, `setting`, `time`, `objects`, `details`)*. Returns **`422`** `STORY_TOO_SHORT` (no event that can be drawn yet; `details`: `sentenceCount`, `minSentences`, `planned`, `transcript`) or `NO_SPEECH` (empty recording), and **`502`** `AI_UNAVAILABLE` when a model fails (`details.transcript` when speech was heard). For a story without scenes, the transcript is stored even when dividing fails |
| `POST /api/stories/:id/approve-story` | `{ title?, scenes, characters? }` *(1 to 4 scenes; send scenes back with their `characters`, `setting`, `time`, `objects`, `details`; `characters` = corrected story characters)* | `200` `Story` (`storyApproved: true`) |
| `POST /api/stories/:id/approve-characters` | `{ characterIds: string[] }` | `200` `Story` (`charactersApproved: true`) |

## Scene Revision ("Ask")

| Method & Path | Request | Response |
|---|---|---|
| `POST /api/stories/:id/scenes/:sceneId/revise` | `{ scene, request }` (`scene`: the reviewer's current draft of that scene, with `characters`, `setting`, `time`, `objects`; `request`: what should change, 1–300 characters, e.g. "Lolo should be driving the jeep") | `200` the scene with revised `visual`, `characters`, `setting`, `time`, `objects`. `text` is never changed and **nothing is saved**; the reviewer sends it back later with the story. Returns **`400`** for an empty or long request or a scene without picture details, **`404`** for an unknown scene, **`502`** when the model fails (try again) |

## Content Safety (Severe Words Only)

Text with clearly harmful words (a threat to kill or stab a person, sexual words, hate slurs; Tagalog and English) is refused with **`422`** `CONTENT_FLAGGED`:

```json
{ "error": "This part has words that are not okay for young readers. Please change it.", "code": "CONTENT_FLAGGED", "details": { "category": "violence | sexual | hate", "where": "scene:2 | title | transcript | request | caption:<sceneId>" } }
```

| Where | When it is refused |
|---|---|
| `POST /api/stories/:id/process` | Never refused: the draft is saved and `storyNotes.safety` is `{ flagged, category, where }` (or `null`) |
| `POST /api/stories/:id/approve-story` | A scene or the title has severe words |
| `PUT /api/stories/:id` | Approving it, a new title, or an edited scene of an approved story with severe words. A draft (not approved) always saves and updates `storyNotes.safety`. A flagged `illustrations[sceneId].caption` keeps its last saved words, the rest is saved, then `422` with the saved story in `details.story`. Approving clears `storyNotes.safety`; a recording-only note is checked again when the transcript changes |
| `POST /api/stories/:id/scenes/:sceneId/coloring-pages` | The scene or the title has severe words (demo preset scenes are never checked) |
| `POST /api/stories/:id/scenes/:sceneId/revise` | The request has severe words |

The word list always runs. With `OPENAI_MODERATION_KEY`, OpenAI's free moderation model also checks, at severe scores only. If OpenAI fails or is slow (5 s), the word list's answer stands, so the check never blocks a story because it is down. Only words that changed are checked (saving coloring makes no check). Logs carry the category and place, never the words.

## Coloring Pages (Per Scene — Never Overwrites)

| Method & Path | Request | Response |
|---|---|---|
| `POST /api/stories/:id/scenes/:sceneId/coloring-pages` | With `OPENAI_API_KEY` (GPT Image 2.6): `{ cast? }`; the prompt is the scene's words plus its checked facts, the family's cast choice wins for age and man or woman, animals and plants need no cast, and the server's style pages are the reference images. Otherwise (FLUX): `{ cast: [{ storyCharacterId, characterId?, design, lifeStage }] }` for scenes with structured details (`design`: `female` or `male`; with `characterId` the reference image loads from `characterRefPath(characterId, lifeStage, "face")`, without it the person is described in words only, or by the built-in face when `SEND_BUILTIN_FACES=true`). Older scenes without details: `{ characters?: [{ characterId, life_stage }], referencePaths?: string[] }` *(max 4 refs)* | `201` `ColoringPage` *(with signed `rawUrl`, `pageUrl`)* — returns **`409`** if story or characters not approved, **`400`** if a person in the scene has no `cast` entry |
| `GET /api/stories/:id/scenes/:sceneId/coloring-pages` | — | `200` `ColoringPage[]` *(version history, newest first)* |
| `PATCH /api/stories/:id/scenes/:sceneId/coloring-pages/:generationId` | `{ status: "accepted" \| "rejected" }` | `200` `ColoringPage` |

## Voice Narration (Edge Neural TTS)

| Method & Path | Request | Response |
|---|---|---|
| `POST /api/narrate` | `{ text, language?: "en" \| "tl", voiceId? }` | `200` `{ audioUrl: "data:audio/mpeg;base64,...", wordTimings: [{ word, startMs, endMs }] }` (`fil-PH-BlessicaNeural` for Tagalog/Taglish, `en-PH-RosaNeural` for English) |

## Child Artworks & Private Signed URLs

| Method & Path | Request | Response |
|---|---|---|
| `POST /api/stories/:id/scenes/:sceneId/artworks` | `multipart/form-data`: `file` (PNG) | `201` `{ id, familyId, sceneId, artwork_path, artworkUrl, createdAt }` |
| `GET /api/stories/:id/scenes/:sceneId/artworks` | — | `200` `Artwork[]` *(with signed `artworkUrl`)* |
| `POST /api/files` | `multipart/form-data`: `file`, `kind`, `storyId?`, `sceneId?` | `201` `{ bucket, key, path, url }` |
| `GET /api/files/:encodedKey` | `encodedKey` = `encodeURIComponent("<bucket>/<familyId>/...")` | `200` `{ url }` *(returns **`403`** if path belongs to another family)* |

## Request Limits

Over a limit the answer is `429` with a `Retry-After` header and
`{ "error": "That's a lot at once. Please try again in 12 minutes.", "code": "RATE_LIMITED", "details": { "retryAfterSeconds": 720 } }`.
`/health` is never limited. Counts are kept in memory and reset when the server restarts.
The numbers live in `src/adapters/inbound/http/rateLimit.js`.

| What | Limit | Counted per |
|---|---|---|
| Sign in | 10 per 15 min | address |
| Sign up | 5 per hour | address |
| Join a family by code | 10 per hour | address |
| `POST /api/stories/:id/process` | 10 per hour | family |
| Make a coloring page | 30 per hour | family |
| Revise a scene; narrate | 60 per hour each | family |
| New recording, artwork or file upload (shared) | 30 per hour | family |
| All `/api` requests | 300 per 5 min | address |

## Common Error Codes
Error bodies are `{ error }`, with `code` and `details` when the client can act on them.

- `400` — validation error (bad status, invalid role, >4 reference images, missing file)
- `401` — missing or expired Supabase JWT
- `403` — user has no family yet (call `POST /api/families`) or cross-family file access
- `404` — story / scene / coloring page not found for caller's family
- `409` — workflow rule violation (attempted coloring page generation before story + characters approved)
