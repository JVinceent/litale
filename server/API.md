# Litale Backend API Reference

Base URL (local): `http://localhost:3000`
Auth header (when `STORAGE_MODE=supabase`): `Authorization: Bearer <supabase-access-token>`
*(When `STORAGE_MODE=memory`, auth defaults to dev user `"Lola"` and accepts optional `x-dev-user-id` / `x-dev-family-id` headers.)*

All storage buckets (`recordings`, `artworks`, `illustrations`) are **private**. DB tables store paths only; responses include short-lived signed URLs (`audioUrl`, `rawUrl`, `pageUrl`, `artworkUrl`, `url`).

---

## Health & Onboarding

| Method & Path | Auth | Request | Response |
|---|---|---|---|
| `GET /health` | Public | — | `200` `{ status: "ok", service: "litale-backend" }` |
| `POST /api/families` | JWT only *(no family needed yet)* | `{ name, displayName?, role?, voiceId? }` | `201` `{ family, member }` |

## Auth & Family

| Method & Path | Request | Response |
|---|---|---|
| `GET /api/auth/me` | — | `200` `{ id, familyId, name, voiceId }` |
| `GET /api/families/me` | — | `200` `{ family, members }` |
| `POST /api/families/members` | `{ userId, displayName, role?, voiceId? }` | `201` `FamilyMember` |

`role`: `storyteller | guardian | child`

## Stories & Workflow

| Method & Path | Request | Response |
|---|---|---|
| `GET /api/stories` | — | `200` `Story[]` *(newest first, with signed `audioUrl`)* |
| `POST /api/stories` | `multipart/form-data`: `audio` (file, optional), `durationSeconds`, `promptId?`, `title`, `narratorName` | `201` `Story` |
| `GET /api/stories/:id` | — | `200` `Story` *(with 4 scenes once processed)* |
| `PUT /api/stories/:id` | JSON `Story` patch (`title`, `scenes`, `illustrations`, `status`, etc.) | `200` `Story` |
| `POST /api/stories/:id/process` | — *(runs `SpeechToText` → `SceneDivider`)* | `200` `Story` *(populated `transcript`, `word_timings`, `storyCharacters`, 4 `scenes` with `characters`, `setting`, `time`, `objects`)* |
| `POST /api/stories/:id/approve-story` | `{ title?, scenes, characters? }` *(exact 4 scenes; send scenes back with their `characters`, `setting`, `time`, `objects`; `characters` = corrected story characters)* | `200` `Story` (`storyApproved: true`) |
| `POST /api/stories/:id/approve-characters` | `{ characterIds: string[] }` | `200` `Story` (`charactersApproved: true`) |

## Coloring Pages (Per Scene — Never Overwrites)

| Method & Path | Request | Response |
|---|---|---|
| `POST /api/stories/:id/scenes/:sceneId/coloring-pages` | `{ cast: [{ storyCharacterId, characterId, design, lifeStage }] }` for scenes with structured details (`design`: `female` or `male`; reference images load from `characterRefPath(characterId, lifeStage, "face")`). Older scenes without details: `{ characters?: [{ characterId, life_stage }], referencePaths?: string[] }` *(max 4 refs)* | `201` `ColoringPage` *(with signed `rawUrl`, `pageUrl`)* — returns **`409`** if story or characters not approved, **`400`** if a person in the scene has no `cast` entry |
| `GET /api/stories/:id/scenes/:sceneId/coloring-pages` | — | `200` `ColoringPage[]` *(version history, newest first)* |
| `PATCH /api/stories/:id/scenes/:sceneId/coloring-pages/:generationId` | `{ status: "accepted" \| "rejected" }` | `200` `ColoringPage` |

## Child Artworks & Private Signed URLs

| Method & Path | Request | Response |
|---|---|---|
| `POST /api/stories/:id/scenes/:sceneId/artworks` | `multipart/form-data`: `file` (PNG) | `201` `{ id, familyId, sceneId, artwork_path, artworkUrl, createdAt }` |
| `GET /api/stories/:id/scenes/:sceneId/artworks` | — | `200` `Artwork[]` *(with signed `artworkUrl`)* |
| `POST /api/files` | `multipart/form-data`: `file`, `kind`, `storyId?`, `sceneId?` | `201` `{ bucket, key, path, url }` |
| `GET /api/files/:encodedKey` | `encodedKey` = `encodeURIComponent("<bucket>/<familyId>/...")` | `200` `{ url }` *(returns **`403`** if path belongs to another family)* |

## Family Characters (Customizable Defaults + Custom per Life Stage & Expression)

Auto-seeds 2 customizable default characters (`Lola` / `female`, `Lolo` / `male`) on first `GET /api/characters`. Each character holds traits across all 6 life stages (`infant | child | teen | adult | middle_aged | elderly`) plus `expression` (`happy | sad | surprised | calm | excited | angry`).

| Method & Path | Request | Response |
|---|---|---|
| `GET /api/characters/options` | — | `200` catalog of valid `designs`, `lifeStages`, `views`, `expressions`, `hairStyles`, `accessories`, `clothing`, colors, `maxReferenceDimension` (`511`) |
| `GET /api/characters` | — | `200` `FamilyCharacter[]` *(auto-seeds defaults if empty; includes signed `referenceUrls`)* |
| `POST /api/characters` | `{ name, design?, defaultExpression?, stages? }` | `201` `FamilyCharacter` *(custom character)* |
| `GET /api/characters/:id` | — | `200` `FamilyCharacter` |
| `PUT /api/characters/:id` | `{ name?, design?, defaultExpression?, stages? }` | `200` `FamilyCharacter` *(works on both default and custom characters; sets `isCustomized: true`)* |
| `PATCH /api/characters/:id/stages/:lifeStage` | `{ expression?, skinColor?, hairStyle?, hairColor?, accessories?, facialHair?, clothing?, clothingColor?, notes? }` | `200` `FamilyCharacter` *(updates a single life stage)* |
| `POST /api/characters/:id/reset` | — | `200` `FamilyCharacter` *(resets a default character back to its original template)* |
| `DELETE /api/characters/:id` | — | `200` `{ deleted: true, id }` *(custom characters only; `400` on defaults)* |
| `POST /api/characters/:id/references` | `multipart/form-data`: `file` (PNG `< 512×512`), `lifeStage`, `view?` (`face \| full_body`) | `201` `{ path, url, width, height, character }` *(stored in private `illustrations` bucket at `{familyId}/characters/{characterId}/{lifeStage}_{view}.png` with upsert)* |

## Common Error Codes
- `400` — validation error (bad status, invalid role, >4 reference images, missing file)
- `401` — missing or expired Supabase JWT
- `403` — user has no family yet (call `POST /api/families`) or cross-family file access
- `404` — story / scene / coloring page not found for caller's family
- `409` — workflow rule violation (attempted coloring page generation before story + characters approved)
