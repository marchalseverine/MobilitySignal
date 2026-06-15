// POST {} → { status: 'completed', runId, signalsEvaluated, signalsSelected }
// Synchronous manual run. Ports runner.js + scoreSignals.js + promptBuilder.js.
// No cron, no email/Slack delivery.

import { corsHeaders, json } from '../_shared/cors.ts'
import { callLLMWithRetry } from '../_shared/llm.ts'
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts'

// ─── scoreSignals.js port ──────────────────────────────────────────────────────

const IMPACT_SCORE: Record<string, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 }
const CLASS_SCORE: Record<string, number> = { THREAT: 2, OPPORTUNITY: 2, WATCH: 1 }

interface Signal {
  id: number | string
  title: string
  source: string
  time: string
  classification: string
  tags: string[]
  summary: string
  impact: string
  score?: number
}

interface Filters {
  minImpact?: string
  classifications?: string[]
  requiredTags?: string[]
  minSignals?: number
  maxSignals?: number
}

function scoreAndSelect(signals: Signal[], filters: Filters): Signal[] {
  return signals
    .map((s) => ({
      ...s,
      score: IMPACT_SCORE[s.impact] * 2 + (CLASS_SCORE[s.classification] ?? 0),
    }))
    .filter((s) => {
      if (filters.minImpact && filters.minImpact !== 'ALL') {
        const minScore = IMPACT_SCORE[filters.minImpact]
        if (minScore !== undefined && IMPACT_SCORE[s.impact] < minScore) return false
      }
      if (Array.isArray(filters.classifications) && filters.classifications.length > 0) {
        if (!filters.classifications.includes(s.classification)) return false
      }
      if (Array.isArray(filters.requiredTags) && filters.requiredTags.length > 0) {
        if (!filters.requiredTags.some((tag) => (s.tags || []).includes(tag))) return false
      }
      return true
    })
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, filters.maxSignals ?? 10)
}

// ─── promptBuilder.js port ──────────────────────────────────────────────────────

function buildAgentPrompt(
  signals: Signal[],
  watchlist: { name: string },
  minSignalsTarget: number | null = null,
): string {
  const date = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })

  const signalList = signals
    .map(
      (s) => `
Signal ${s.id} [${s.classification} · ${s.impact} IMPACT]:
- Title: ${s.title}
- Source: ${s.source} (${s.time})
- Summary: ${s.summary}
- Tags: ${(s.tags || []).join(', ')}
`,
    )
    .join('\n')

  return `
You are the intelligence engine behind MobilitySignal, an automated market intelligence system for MobilitySignal Intelligence — the data & market intelligence division of MobilitySignal Group.

Today is ${date}.

This is an automated morning briefing run for the watchlist "${watchlist.name}".
You are NOT in an interactive session. Your output will be delivered directly to the Chief of Intelligence and the Group CEO via email and Slack, without any human review before delivery.

Tone: direct, analytical, no filler, no hedging. C-suite ready.

You have been given ${signals.length} pre-selected signals${
    minSignalsTarget && signals.length < minSignalsTarget ? ` (below the requested minimum of ${minSignalsTarget})` : ''
  }. These were selected by automated scoring on impact and classification.

${signalList}

Please respond in English using markdown with EXACTLY these sections and headings:

### Executive Summary
### Top Signals Today
### Risks & Opportunities
### Strategic Recommendation

Additional instructions:
- Executive Summary: 3-4 sentences max. What is the single most important thing happening today?
- Top Signals Today: list only the 2-3 most strategically relevant signals with a one-paragraph analysis each.
- Risks & Opportunities: bullet points only. Maximum 4 risks, 4 opportunities.
- Strategic Recommendation: one concrete action for the next 48 hours. Be specific.
- Do not repeat the signal titles verbatim — synthesize and interpret.
- If a signal is a direct threat to OEM software sovereignty, flag it explicitly.
`.trim()
}

// ─── runner.js port (synchronous manual run) ───────────────────────────────────

const DEFAULT_FILTERS: Filters = {
  minImpact: 'HIGH',
  classifications: ['OPPORTUNITY', 'THREAT'],
  requiredTags: [],
  minSignals: 3,
  maxSignals: 10,
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const runId = `run_${crypto.randomUUID()}`
  const startTimeMs = Date.now()
  const startIso = new Date().toISOString()

  // Default watchlist context (used even on the error path).
  let watchlistId = ''
  let watchlistName = ''

  try {
    // 1. Read the active watchlist (else first row).
    const { data: activeRows } = await supabaseAdmin
      .from('watchlists')
      .select('*')
      .eq('active', true)
      .limit(1)
    let watchlist = (activeRows && activeRows[0]) || null
    if (!watchlist) {
      const { data: anyRows } = await supabaseAdmin.from('watchlists').select('*').limit(1)
      watchlist = (anyRows && anyRows[0]) || null
    }
    if (!watchlist) {
      throw new Error('No watchlist configured')
    }
    watchlistId = watchlist.id ?? ''
    watchlistName = watchlist.name ?? ''

    const filters: Filters = (watchlist.filters as Filters) || DEFAULT_FILTERS
    const minSignalsTarget = filters.minSignals ?? 3

    // 2. Read signals.
    const { data: signalRows } = await supabaseAdmin.from('signals').select('*')
    const signals: Signal[] = (signalRows || []).map((s: Record<string, unknown>) => ({
      id: s.id as number,
      title: (s.title as string) ?? '',
      source: (s.source as string) ?? '',
      time: (s.time as string) ?? '',
      classification: (s.classification as string) ?? 'WATCH',
      tags: (s.tags as string[]) ?? [],
      summary: (s.summary as string) ?? '',
      impact: (s.impact as string) ?? 'LOW',
    }))

    // 3. Score + filter.
    const selected = scoreAndSelect(signals, filters)

    // 4. Build prompt and call the LLM (with retry).
    const prompt = buildAgentPrompt(selected, { name: watchlistName }, minSignalsTarget)
    const brief = await callLLMWithRetry(prompt, {
      model: 'gpt-4.1-mini',
      maxTokens: 1500,
    })

    const endIso = new Date().toISOString()
    const durationMs = Date.now() - startTimeMs

    // 5. Insert the run.
    await supabaseAdmin.from('agent_runs').insert({
      run_id: runId,
      watchlist_id: watchlistId,
      watchlist_name: watchlistName,
      start_time: startIso,
      end_time: endIso,
      duration_ms: durationMs,
      status: 'success',
      signals_evaluated: signals.length,
      signals_selected: selected.length,
      min_signals_target: minSignalsTarget,
      delivery_results: [],
      brief,
      brief_preview: brief.slice(0, 200),
      error: null,
    })

    // 6. Return summary.
    return json({
      status: 'completed',
      runId,
      signalsEvaluated: signals.length,
      signalsSelected: selected.length,
    })
  } catch (err) {
    const message = (err as Error)?.message || 'Agent run failed'
    console.error('[agent-run] error:', message)

    const endIso = new Date().toISOString()
    const durationMs = Date.now() - startTimeMs

    await supabaseAdmin.from('agent_runs').insert({
      run_id: runId,
      watchlist_id: watchlistId,
      watchlist_name: watchlistName,
      start_time: startIso,
      end_time: endIso,
      duration_ms: durationMs,
      status: 'error',
      signals_evaluated: 0,
      signals_selected: 0,
      delivery_results: [],
      error: message,
    })

    // Still return 200 with a status (per spec).
    return json({
      status: 'completed',
      runId,
      signalsEvaluated: 0,
      signalsSelected: 0,
      error: message,
    })
  }
})
