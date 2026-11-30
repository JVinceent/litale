import { CHARACTER_VIEWS, LIFE_STAGES } from './entities.js';

/**
 * Private Supabase Storage buckets and path conventions agreed with Doria.
 * Database tables store ONLY these relative paths — API issues short-lived signed URLs.
 */
export const BUCKETS = Object.freeze({
  RECORDINGS: 'recordings',
  ARTWORKS: 'artworks',
  ILLUSTRATIONS: 'illustrations',
});

function assertId(name, value) {
  if (!value || typeof value !== 'string' || value.includes('/') || value.includes('..')) {
    throw new Error(`Invalid storage identifier for ${name}.`);
  }
  return value;
}

export function recordingPath({ familyId, storyId, ext = 'webm' }) {
  const cleanExt = String(ext).replace(/[^a-z0-9]/gi, '').toLowerCase() || 'webm';
  return `${assertId('familyId', familyId)}/${assertId('storyId', storyId)}.${cleanExt}`;
}

export function artworkPath({ familyId, sceneId, artworkId }) {
  return `${assertId('familyId', familyId)}/${assertId('sceneId', sceneId)}/${assertId('artworkId', artworkId)}.png`;
}

export function characterRefPath({ familyId, characterId, lifeStage, view }) {
  if (!LIFE_STAGES.includes(lifeStage)) {
    throw new Error(`Invalid lifeStage "${lifeStage}". Expected one of: ${LIFE_STAGES.join(', ')}.`);
  }
  if (!CHARACTER_VIEWS.includes(view)) {
    throw new Error(`Invalid view "${view}". Expected one of: ${CHARACTER_VIEWS.join(', ')}.`);
  }
  return `${assertId('familyId', familyId)}/characters/${assertId('characterId', characterId)}/${lifeStage}_${view}.png`;
}

export function sceneRawPath({ familyId, sceneId, generationId }) {
  return `${assertId('familyId', familyId)}/scenes/${assertId('sceneId', sceneId)}/${assertId('generationId', generationId)}.raw.jpg`;
}

export function scenePagePath({ familyId, sceneId, generationId }) {
  return `${assertId('familyId', familyId)}/scenes/${assertId('sceneId', sceneId)}/${assertId('generationId', generationId)}.png`;
}

/**
 * Security guard: verifies a storage path belongs to the caller's family before signing/downloading.
 */
export function assertFamilyOwnsPath(familyId, path) {
  assertId('familyId', familyId);
  if (!path || typeof path !== 'string' || path.includes('..') || !path.startsWith(`${familyId}/`)) {
    const err = new Error('Forbidden: file path does not belong to this family.');
    err.statusCode = 403;
    throw err;
  }
}
