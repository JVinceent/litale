import { assertPort } from '../domain/ports.js';
import { makeUuid } from '../domain/entities.js';
import {
  CUSTOMIZATION_OPTIONS,
  DEFAULT_CHARACTER_TEMPLATES,
  buildDefaultStages,
  normalizeAllStages,
  normalizeStageTraits,
  validateDesign,
  validateExpression,
  validateLifeStage,
  validatePngReference,
  validateView,
} from '../domain/characters.js';
import { BUCKETS, characterRefPath } from '../domain/storagePaths.js';

const DEFAULT_SIGNED_URL_TTL_SECONDS = 3600;

const badRequest = (message) => Object.assign(new Error(message), { statusCode: 400 });
const notFound = (message) => Object.assign(new Error(message), { statusCode: 404 });

/**
 * Application Service for Family Characters (defaults + custom characters).
 *
 * - Auto-seeds customizable default characters (`female` / `male`) for a family on first load.
 * - Stores traits across all 6 life stages (`infant` -> `elderly`) + expressions.
 * - Uploads `< 512x512` PNG references to private `illustrations` bucket at
 *   `{familyId}/characters/{characterId}/{lifeStage}_{view}.png` so FLUX.2 loads them directly.
 */
export function createCharacterService({
  characterRepository,
  fileStorage,
  signedUrlTtlSeconds = DEFAULT_SIGNED_URL_TTL_SECONDS,
}) {
  assertPort('characterRepository', characterRepository);
  assertPort('fileStorage', fileStorage);

  const hydrateCharacter = async (character) => {
    if (!character) return null;
    const referencePaths = character.referencePaths ?? {};
    const referenceUrls = {};

    for (const [stage, views] of Object.entries(referencePaths)) {
      if (!views || typeof views !== 'object') continue;
      referenceUrls[stage] = {};
      for (const [view, path] of Object.entries(views)) {
        if (!path) continue;
        referenceUrls[stage][view] = await fileStorage.createSignedUrl({
          bucket: BUCKETS.ILLUSTRATIONS,
          path,
          expiresInSeconds: signedUrlTtlSeconds,
        });
      }
    }

    return {
      ...character,
      referencePaths,
      referenceUrls,
    };
  };

  const requireOwnedCharacter = async (familyId, characterId) => {
    const character = await characterRepository.getCharacterById({ familyId, characterId });
    if (!character || character.familyId !== familyId) {
      throw notFound(`Character "${characterId}" not found for this family.`);
    }
    return character;
  };

  const ensureDefaultCharacters = async (familyId) => {
    const existing = await characterRepository.listCharacters({ familyId });
    if (existing.length > 0) return existing;

    const now = new Date().toISOString();
    const seeded = [];
    for (const template of Object.values(DEFAULT_CHARACTER_TEMPLATES)) {
      const created = await characterRepository.createCharacter({
        id: makeUuid(),
        familyId,
        name: template.name,
        design: template.design,
        isDefault: true,
        isCustomized: false,
        templateKey: template.templateKey,
        defaultExpression: template.defaultExpression,
        stages: buildDefaultStages(template.design),
        referencePaths: {},
        createdAt: now,
        updatedAt: now,
      });
      seeded.push(created);
    }
    return seeded;
  };

  return {
    getOptions() {
      return CUSTOMIZATION_OPTIONS;
    },

    async listFamilyCharacters({ familyId }) {
      const list = await ensureDefaultCharacters(familyId);
      return Promise.all(list.map(hydrateCharacter));
    },

    async getCharacter({ familyId, characterId }) {
      const character = await requireOwnedCharacter(familyId, characterId);
      return hydrateCharacter(character);
    },

    async createCharacter({ familyId, name, design = 'female', defaultExpression = 'happy', stages = {} }) {
      const cleanName = (name ?? '').trim();
      if (!cleanName) {
        throw badRequest('Character name is required.');
      }
      const validDesign = validateDesign(design);
      const validExpression = validateExpression(defaultExpression);
      const now = new Date().toISOString();

      const created = await characterRepository.createCharacter({
        id: makeUuid(),
        familyId,
        name: cleanName,
        design: validDesign,
        isDefault: false,
        isCustomized: true,
        templateKey: null,
        defaultExpression: validExpression,
        stages: normalizeAllStages(stages, validDesign),
        referencePaths: {},
        createdAt: now,
        updatedAt: now,
      });

      return hydrateCharacter(created);
    },

    async updateCharacter({ familyId, characterId, patch = {} }) {
      const existing = await requireOwnedCharacter(familyId, characterId);

      const nextName = patch.name !== undefined ? String(patch.name).trim() : existing.name;
      if (!nextName) {
        throw badRequest('Character name cannot be empty.');
      }

      const nextDesign = patch.design !== undefined ? validateDesign(patch.design) : existing.design;
      const nextExpression =
        patch.defaultExpression !== undefined
          ? validateExpression(patch.defaultExpression)
          : existing.defaultExpression;

      // If design changed without explicit stages, keep existing stage overrides or rebuild safely
      const nextStages = normalizeAllStages(patch.stages ?? {}, nextDesign, existing.stages);

      const saved = await characterRepository.saveCharacter({
        ...existing,
        name: nextName,
        design: nextDesign,
        defaultExpression: nextExpression,
        stages: nextStages,
        isCustomized: true,
        updatedAt: new Date().toISOString(),
      });

      return hydrateCharacter(saved);
    },

    async updateCharacterStage({ familyId, characterId, lifeStage, traits = {} }) {
      const validStage = validateLifeStage(lifeStage);
      const existing = await requireOwnedCharacter(familyId, characterId);
      const defaults = buildDefaultStages(existing.design);
      const currentStage = existing.stages?.[validStage] ?? defaults[validStage];

      const nextStages = {
        ...normalizeAllStages({}, existing.design, existing.stages),
        [validStage]: normalizeStageTraits(validStage, traits, currentStage),
      };

      const saved = await characterRepository.saveCharacter({
        ...existing,
        stages: nextStages,
        isCustomized: true,
        updatedAt: new Date().toISOString(),
      });

      return hydrateCharacter(saved);
    },

    async resetDefaultCharacter({ familyId, characterId }) {
      const existing = await requireOwnedCharacter(familyId, characterId);
      const template = existing.templateKey ? DEFAULT_CHARACTER_TEMPLATES[existing.templateKey] : null;
      if (!existing.isDefault || !template) {
        throw badRequest('Only default characters can be reset to a default template.');
      }

      const saved = await characterRepository.saveCharacter({
        ...existing,
        name: template.name,
        design: template.design,
        defaultExpression: template.defaultExpression,
        stages: buildDefaultStages(template.design),
        isCustomized: false,
        updatedAt: new Date().toISOString(),
      });

      return hydrateCharacter(saved);
    },

    async deleteCharacter({ familyId, characterId }) {
      const existing = await requireOwnedCharacter(familyId, characterId);
      if (existing.isDefault) {
        throw badRequest('Default characters cannot be deleted; customize or reset them instead.');
      }
      await characterRepository.deleteCharacter({ familyId, characterId });
      return { deleted: true, id: characterId };
    },

    /**
     * Uploads a `< 512x512` PNG reference image for one life stage & view.
     * Saved at `illustrations/{familyId}/characters/{characterId}/{lifeStage}_{view}.png`
     * with `upsert: true` so re-customizing updates the character's reference image cleanly.
     */
    async uploadCharacterReference({ familyId, characterId, lifeStage, view = 'face', bytes }) {
      const validStage = validateLifeStage(lifeStage);
      const validView = validateView(view);
      const existing = await requireOwnedCharacter(familyId, characterId);
      const { width, height, contentType } = validatePngReference(bytes);

      const path = characterRefPath({
        familyId,
        characterId: existing.id,
        lifeStage: validStage,
        view: validView,
      });

      await fileStorage.uploadBytes({
        bucket: BUCKETS.ILLUSTRATIONS,
        path,
        bytes,
        contentType,
        upsert: true,
      });

      const nextReferencePaths = {
        ...(existing.referencePaths ?? {}),
        [validStage]: {
          ...(existing.referencePaths?.[validStage] ?? {}),
          [validView]: path,
        },
      };

      const saved = await characterRepository.saveCharacter({
        ...existing,
        referencePaths: nextReferencePaths,
        isCustomized: true,
        updatedAt: new Date().toISOString(),
      });

      const hydrated = await hydrateCharacter(saved);
      return {
        path,
        url: hydrated.referenceUrls[validStage][validView],
        width,
        height,
        character: hydrated,
      };
    },
  };
}
