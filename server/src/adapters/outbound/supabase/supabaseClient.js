import { createClient } from '@supabase/supabase-js';

/**
 * Creates a server-side Supabase admin client (service role key stays strictly on server).
 */
export function createSupabaseAdminClient({ url, serviceRoleKey }) {
  if (!url || !serviceRoleKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required when STORAGE_MODE=supabase.');
  }
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
