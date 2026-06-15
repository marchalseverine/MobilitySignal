import { supabase, isSupabaseConfigured } from './supabaseClient'

export interface AgentWatchlist {
  id: string
  name: string
  active: boolean
  schedule: string
  schedulePreset?: string
  queries: string[]
  filters: {
    minImpact?: string
    classifications?: string[]
    requiredTags?: string[]
    minSignals?: number
    maxSignals?: number
  }
  delivery: {
    email?: { enabled: boolean; recipients?: string[]; subject?: string }
    slack?: { enabled: boolean; webhookUrl?: string; channel?: string }
    webhook?: { enabled: boolean; url?: string }
  }
  claudeApiKeySet?: boolean
}

export interface AgentConfigResponse {
  watchlist: AgentWatchlist | null
}

export interface AgentStatusResponse {
  lastRun: {
    runId: string
    status: string
    startTime: string
    durationMs: number
    signalsEvaluated: number
    signalsSelected: number
  } | null
  nextRun: string | null
  active: boolean
}

export interface HistoryRun {
  runId: string
  watchlistId: string
  watchlistName: string
  startTime: string
  endTime: string
  durationMs: number
  status: string
  signalsEvaluated: number
  signalsSelected: number
  minSignalsTarget?: number | null
  deliveryResults: { channel: string; success: boolean }[]
  briefPreview: string
  error?: string
}

const DEFAULT_WATCHLIST_ID = 'mobility-default'

interface WatchlistRow {
  id: string
  name: string | null
  active: boolean | null
  schedule: string | null
  schedule_preset: string | null
  queries: string[] | null
  filters: AgentWatchlist['filters'] | null
  delivery: AgentWatchlist['delivery'] | null
}

interface RunRow {
  run_id: string
  watchlist_id: string | null
  watchlist_name: string | null
  start_time: string | null
  end_time: string | null
  duration_ms: number | null
  status: string | null
  signals_evaluated: number | null
  signals_selected: number | null
  min_signals_target: number | null
  delivery_results: { channel: string; success: boolean }[] | null
  brief: string | null
  brief_preview: string | null
  error: string | null
}

function toWatchlist(row: WatchlistRow): AgentWatchlist {
  return {
    id: row.id,
    name: row.name ?? '',
    active: Boolean(row.active),
    schedule: row.schedule ?? '',
    schedulePreset: row.schedule_preset ?? undefined,
    queries: row.queries ?? [],
    filters: row.filters ?? {},
    delivery: row.delivery ?? {},
    claudeApiKeySet: false,
  }
}

function toHistoryRun(row: RunRow): HistoryRun {
  return {
    runId: row.run_id,
    watchlistId: row.watchlist_id ?? '',
    watchlistName: row.watchlist_name ?? '',
    startTime: row.start_time ?? '',
    endTime: row.end_time ?? '',
    durationMs: row.duration_ms ?? 0,
    status: row.status ?? '',
    signalsEvaluated: row.signals_evaluated ?? 0,
    signalsSelected: row.signals_selected ?? 0,
    minSignalsTarget: row.min_signals_target,
    deliveryResults: row.delivery_results ?? [],
    briefPreview: row.brief_preview ?? '',
    error: row.error ?? undefined,
  }
}

export async function fetchAgentConfig(): Promise<AgentConfigResponse> {
  if (!isSupabaseConfigured) return { watchlist: null }
  const { data, error } = await supabase
    .from('watchlists')
    .select('id, name, active, schedule, schedule_preset, queries, filters, delivery')
    .order('active', { ascending: false })
    .limit(1)
  if (error) throw new Error(error.message)
  const row = (data ?? [])[0] as WatchlistRow | undefined
  return { watchlist: row ? toWatchlist(row) : null }
}

export async function saveAgentConfig(
  body: Partial<AgentWatchlist> & { claudeApiKey?: string; openaiApiKey?: string },
): Promise<void> {
  const row = {
    id: body.id ?? DEFAULT_WATCHLIST_ID,
    name: body.name ?? 'Mobility Signal Intelligence — Default',
    active: body.active ?? true,
    schedule: body.schedule ?? '0 7 * * 1-5',
    schedule_preset: body.schedulePreset ?? 'daily',
    queries: body.queries ?? [],
    filters: body.filters ?? {},
    delivery: body.delivery ?? {},
  }
  const { error } = await supabase.from('watchlists').upsert(row, { onConflict: 'id' })
  if (error) throw new Error(error.message)
}

export async function setAgentActive(active: boolean): Promise<void> {
  const { error } = await supabase.from('watchlists').update({ active }).neq('id', '')
  if (error) throw new Error(error.message)
}

export async function triggerAgentRun(): Promise<{ status: string; runId: string }> {
  const { data, error } = await supabase.functions.invoke('agent-run', { body: {} })
  if (error) throw new Error(error.message)
  const payload = data as { status?: string; runId?: string; error?: string }
  if (payload?.error) throw new Error(payload.error)
  return { status: payload?.status ?? 'completed', runId: payload?.runId ?? '' }
}

export async function fetchAgentStatus(): Promise<AgentStatusResponse> {
  if (!isSupabaseConfigured) return { lastRun: null, nextRun: null, active: false }
  const [{ data: runs }, { data: wl }] = await Promise.all([
    supabase
      .from('agent_runs')
      .select('run_id, status, start_time, duration_ms, signals_evaluated, signals_selected')
      .neq('watchlist_id', 'enrichment')
      .order('created_at', { ascending: false })
      .limit(1),
    supabase.from('watchlists').select('active').order('active', { ascending: false }).limit(1),
  ])
  const r = (runs ?? [])[0] as RunRow | undefined
  const active = Boolean(((wl ?? [])[0] as { active?: boolean } | undefined)?.active)
  return {
    lastRun: r
      ? {
          runId: r.run_id,
          status: r.status ?? '',
          startTime: r.start_time ?? '',
          durationMs: r.duration_ms ?? 0,
          signalsEvaluated: r.signals_evaluated ?? 0,
          signalsSelected: r.signals_selected ?? 0,
        }
      : null,
    // No scheduler in the Supabase (manual-run) architecture.
    nextRun: null,
    active,
  }
}

export async function fetchHistory(limit = 30): Promise<HistoryRun[]> {
  if (!isSupabaseConfigured) return []
  const { data, error } = await supabase
    .from('agent_runs')
    .select(
      'run_id, watchlist_id, watchlist_name, start_time, end_time, duration_ms, status, signals_evaluated, signals_selected, min_signals_target, delivery_results, brief_preview, error',
    )
    .neq('watchlist_id', 'enrichment')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw new Error(error.message)
  return ((data ?? []) as unknown as RunRow[]).map(toHistoryRun)
}

export async function fetchRun(runId: string): Promise<HistoryRun | null> {
  const { data, error } = await supabase
    .from('agent_runs')
    .select(
      'run_id, watchlist_id, watchlist_name, start_time, end_time, duration_ms, status, signals_evaluated, signals_selected, min_signals_target, delivery_results, brief_preview, error',
    )
    .eq('run_id', runId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data ? toHistoryRun(data as unknown as RunRow) : null
}

export async function fetchRunBrief(runId: string): Promise<string> {
  const { data, error } = await supabase
    .from('agent_runs')
    .select('brief')
    .eq('run_id', runId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return (data as { brief?: string } | null)?.brief ?? ''
}
