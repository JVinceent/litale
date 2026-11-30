/**
 * Mock AuthPort adapter until accounts & family auth are wired.
 */
export function createMockAuthAdapter(
  user = { id: 'local-lola', familyId: 'local-family', name: 'Lola', voiceId: null },
) {
  return {
    async getCurrentUser() {
      return { ...user };
    },
  };
}
