/**
 * Supabase Auth JWT verifier + family membership lookup.
 * Expects `Authorization: Bearer <supabase-access-token>`.
 */
export function createSupabaseAuthVerifier(supabase) {
  return {
    async verifyRequest(req) {
      const header = req?.headers?.authorization ?? '';
      const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
      if (!token) {
        const err = new Error('Missing Bearer token.');
        err.statusCode = 401;
        throw err;
      }

      const { data: userData, error: userErr } = await supabase.auth.getUser(token);
      if (userErr || !userData?.user) {
        const err = new Error('Invalid or expired session token.');
        err.statusCode = 401;
        throw err;
      }

      const userId = userData.user.id;
      const { data: membership, error: memErr } = await supabase
        .from('family_members')
        .select('family_id, display_name, voice_id')
        .eq('user_id', userId)
        .limit(1)
        .maybeSingle();

      if (memErr || !membership) {
        const err = new Error('User does not belong to a family yet.');
        err.statusCode = 403;
        throw err;
      }

      return {
        id: userId,
        familyId: membership.family_id,
        name: membership.display_name || userData.user.user_metadata?.name || 'Storyteller',
        voiceId: membership.voice_id ?? null,
      };
    },
  };
}
