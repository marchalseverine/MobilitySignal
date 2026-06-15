import { createClient } from 'jsr:@supabase/supabase-js@2'

// Service-role client: bypasses RLS for server-side writes.
export const supabaseAdmin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)
