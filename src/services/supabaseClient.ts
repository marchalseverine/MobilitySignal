import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL ?? ''
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''

/**
 * True when both Supabase env vars are present. When false, services fall back
 * to the static demo datasets so the UI keeps working with no backend.
 */
export const isSupabaseConfigured = Boolean(url && anonKey)

// Safe to construct even when not configured: read services check
// `isSupabaseConfigured` first, and write/AI actions surface a clear error.
export const supabase = createClient(url || 'http://localhost:54321', anonKey || 'anon-placeholder')

/** Generate a short partnership id for client-side inserts (e.g. manual import). */
export function newPartnershipId(): string {
  const rnd =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  return `p_${rnd}`
}
