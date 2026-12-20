import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  // PKCE returns ?code= in the query; the default implicit flow writes tokens
  // into the #hash, which HashRouter already uses for routes.
  { auth: { flowType: 'pkce' } },
)
