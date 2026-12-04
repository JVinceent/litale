/**
 * Supabase Auth JWT verifier + family membership lookup.
 * Expects `Authorization: Bearer <supabase-access-token>`.
 */
export function createSupabaseAuthVerifier(supabase) {
  const verifyUserOnly = async (req) => {
    const header = req?.headers?.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      const err = new Error('Missing Bearer token.');
      err.statusCode = 401;
      err.code = 'UNAUTHORIZED';
      throw err;
    }

    const { data: userData, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userData?.user) {
      const err = new Error('Invalid or expired session token.');
      err.statusCode = 401;
      err.code = 'UNAUTHORIZED';
      throw err;
    }

    return {
      id: userData.user.id,
      email: userData.user.email ?? null,
      name: userData.user.user_metadata?.name || userData.user.email || 'Storyteller',
    };
  };

  return {
    verifyUserOnly,

    async verifyRequest(req) {
      const user = await verifyUserOnly(req);

      const { data: membership, error: memErr } = await supabase
        .from('family_members')
        .select('family_id, display_name, voice_id')
        .eq('user_id', user.id)
        .limit(1)
        .maybeSingle();

      if (memErr || !membership) {
        const err = new Error('User does not belong to a family yet. Create or join a family first.');
        err.statusCode = 403;
        err.code = 'NO_FAMILY';
        throw err;
      }

      return {
        id: user.id,
        email: user.email,
        familyId: membership.family_id,
        name: membership.display_name || user.name,
        voiceId: membership.voice_id ?? null,
      };
    },
  };
}
