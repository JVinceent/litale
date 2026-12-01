const clone = (v) => structuredClone(v);

/**
 * In-memory CharacterRepository adapter for local dev and automated tests.
 */
export function createMemoryCharacterRepository() {
  const characters = new Map();

  return {
    async listCharacters({ familyId }) {
      return clone(
        [...characters.values()]
          .filter((c) => c.familyId === familyId)
          .sort((a, b) => {
            if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
            return (a.createdAt ?? '').localeCompare(b.createdAt ?? '');
          }),
      );
    },

    async getCharacterById({ familyId, characterId }) {
      const char = characters.get(characterId);
      if (!char || char.familyId !== familyId) return null;
      return clone(char);
    },

    async createCharacter(character) {
      const copy = clone(character);
      characters.set(copy.id, copy);
      return clone(copy);
    },

    async saveCharacter(character) {
      const copy = clone(character);
      characters.set(copy.id, copy);
      return clone(copy);
    },

    async deleteCharacter({ familyId, characterId }) {
      const char = characters.get(characterId);
      if (char && char.familyId === familyId) {
        characters.delete(characterId);
      }
    },
  };
}
