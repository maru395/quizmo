import { AppError } from '../../core/errors.js';

/** Creates the one Supabase client. PKCE keeps OAuth and email links out of the URL hash, which the router owns. */
export function createSupabaseClient(config) {
  const lib = globalThis.supabase;
  if (!lib?.createClient) {
    throw new AppError('The Supabase library did not load. Check your connection and reload.', { code: 'lib_missing' });
  }
  return lib.createClient(config.supabaseUrl, config.supabaseKey, {
    auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true },
  });
}
