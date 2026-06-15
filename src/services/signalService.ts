import { STATIC_SIGNALS, type Signal } from '../data/signals.fallback'
import { supabase, isSupabaseConfigured } from './supabaseClient'

export type SignalSource = 'live' | 'fallback'

let lastSource: SignalSource = 'fallback'

export function getLastSignalsSource(): SignalSource {
  return lastSource
}

export async function fetchSignals(): Promise<Signal[]> {
  if (!isSupabaseConfigured) {
    lastSource = 'fallback'
    return STATIC_SIGNALS
  }
  try {
    const { data, error } = await supabase
      .from('signals')
      .select('id, title, source, time, classification, tags, summary, impact, url, provider')
      .order('created_at', { ascending: false })
    if (error) throw error
    if (Array.isArray(data) && data.length > 0) {
      lastSource = 'live'
      return data as unknown as Signal[]
    }
    lastSource = 'fallback'
    return STATIC_SIGNALS
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn(
      '[signalService] Using fallback:',
      err instanceof Error ? err.message : String(err),
    )
    lastSource = 'fallback'
    return STATIC_SIGNALS
  }
}
