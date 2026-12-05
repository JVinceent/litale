import { findLookAlike } from './story.js';

/**
 * Toto's questions on Review: which are open, and what each answer changes.
 *
 * The server sends `storyNotes.asks` (at most 5, only what changes the picture):
 *   { id, kind: 'word'|'gender'|'age'|'place'|'objects', text, choices: [{ label, value }],
 *     characterIds?, scene?, word?, maybe?, things? }
 * The app adds look-alikes (two people who would get the same built-in character), which come
 * first and can't be skipped, because the picture can't be made until one age changes.
 * Everything here is pure: it returns a new draft and cast, and never saves anything.
 */

export const AGE_CHOICES = [
  { label: 'Child', value: 'child' },
  { label: 'Teen', value: 'teen' },
  { label: 'Adult', value: 'adult' },
  { label: 'Middle-aged', value: 'middle_aged' },
  { label: 'Elderly', value: 'elderly' },
];

// "Isko (grandfather)" is named; "father" reads better as "the father".
const named = (label) => (/\(/.test(label) ? label : `the ${label}`);
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function lookAlikeAsks(scenes, cast, people) {
  const label = (id) => named(people.find((p) => p.id === id)?.label ?? 'person');
  const asks = [];
  for (const scene of scenes ?? []) {
    const same = findLookAlike(scene, cast, people);
    if (!same || asks.some((a) => a.characterIds[0] === same.secondId)) continue;
    asks.push({
      id: `lookalike:${same.secondId}`,
      kind: 'lookalike',
      text: `${capital(label(same.firstId))} and ${label(same.secondId)} would look the same. How old was ${label(same.secondId)}?`,
      characterIds: [same.secondId],
      choices: AGE_CHOICES,
      skippable: false,
    });
  }
  return asks;
}

// Who is who comes first (man or woman, then age); stories saved before the server ordered them too.
const KIND_ORDER = ['gender', 'age'];
const kindRank = (ask) => {
  const i = KIND_ORDER.indexOf(ask.kind);
  return i === -1 ? KIND_ORDER.length : i;
};

/**
 * The questions Toto still has: look-alikes, then man or woman, then age, then the rest in the
 * server's order. `handled` holds the ids answered or skipped.
 */
export function openAsks({ asks, scenes, cast, people, handled }) {
  const fromServer = (Array.isArray(asks) ? asks : [])
    .filter((ask) => !handled.has(ask.id))
    .map((ask, i) => ({ ask: { ...ask, skippable: true }, i }))
    .sort((a, b) => kindRank(a.ask) - kindRank(b.ask) || a.i - b.i)
    .map(({ ask }) => ask);
  return [...lookAlikeAsks(scenes, cast, people), ...fromServer];
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function replaceWord(text, word, maybe) {
  if (typeof text !== 'string' || !word) return text;
  const pattern = new RegExp(`(?<![\\p{L}])${escape(word)}(?![\\p{L}])`, 'giu');
  // A capital only where a sentence starts: mid-sentence, speech-to-text capitals are guesses at a name.
  return text.replace(pattern, (found, offset) => {
    const startsSentence = /(^|[.!?]\s+)$/.test(text.slice(0, offset));
    const wasCapital = found[0] !== found[0].toLowerCase();
    return startsSentence && wasCapital ? capital(maybe) : maybe;
  });
}

/** Fixes a misheard word everywhere it shows: the words, each scene's text, place, things and actions. */
export function fixWord(draft, word, maybe) {
  const swap = (text) => replaceWord(text, word, maybe);
  return {
    ...draft,
    transcript: (draft.transcript ?? []).map(swap),
    scenes: (draft.scenes ?? []).map((scene) => ({
      ...scene,
      text: swap(scene.text),
      ...(typeof scene.setting === 'string' && { setting: swap(scene.setting) }),
      ...(Array.isArray(scene.objects) && { objects: scene.objects.map(swap) }),
      ...(Array.isArray(scene.characters) && {
        characters: scene.characters.map((c) => (typeof c.action === 'string' ? { ...c, action: swap(c.action) } : c)),
      }),
    })),
  };
}

/** A place typed for one scene becomes that scene's place. */
export function typedPlace(draft, sceneNumber, text) {
  const place = String(text ?? '').trim();
  if (!place) return draft;
  return {
    ...draft,
    scenes: draft.scenes.map((scene) => (scene.position === sceneNumber ? { ...scene, setting: place } : scene)),
  };
}

/** What a tapped answer changes. Returns the same draft or cast object when nothing changes. */
export function applyChoice({ ask, value, draft, cast }) {
  const setCast = (change) => ({
    draft,
    cast: {
      ...cast,
      ...Object.fromEntries((ask.characterIds ?? []).map((id) => [id, { ...cast[id], ...change }])),
    },
  });
  switch (ask.kind) {
    case 'gender':
      return setCast({ design: value });
    case 'age':
    case 'lookalike':
      return setCast({ lifeStage: value });
    case 'objects': {
      if (value !== 'no') return { draft, cast };
      const drop = new Set((ask.things ?? []).map((t) => t.toLowerCase()));
      return {
        cast,
        draft: {
          ...draft,
          scenes: draft.scenes.map((scene) =>
            scene.position === ask.scene
              ? { ...scene, objects: (scene.objects ?? []).filter((o) => !drop.has(String(o).toLowerCase())) }
              : scene,
          ),
        },
      };
    }
    case 'word':
      return value === 'yes' ? { draft: fixWord(draft, ask.word, ask.maybe), cast } : { draft, cast };
    default:
      return { draft, cast };
  }
}

/** The scenes a typed answer should change: those with the person, the one scene asked about, or all. */
export function scenesForAsk(ask, scenes) {
  if (Array.isArray(ask.characterIds) && ask.characterIds.length) {
    return scenes.filter((s) => (s.characters ?? []).some((c) => ask.characterIds.includes(c.character_id)));
  }
  if (ask.scene) return scenes.filter((s) => s.position === ask.scene);
  return scenes;
}
