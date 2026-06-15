import { STATIC_PARTNERSHIPS, type Partnership } from '../data/partnerships.fallback'
import { supabase, isSupabaseConfigured, newPartnershipId } from './supabaseClient'

// Columns returned to the UI, aliased back to the camelCase Partnership shape.
const PARTNERSHIP_SELECT =
  'id, oem, techPartner:tech_partner, type, region, year, status, description, signal, source'

/** Map a camelCase Partnership (from the UI) to a snake_case DB row. */
function toRow(p: Partnership): Record<string, unknown> {
  return {
    id: p.id ?? newPartnershipId(),
    oem: p.oem,
    tech_partner: p.techPartner ?? p.tech ?? '',
    type: p.type,
    region: p.region,
    year: p.year,
    status: p.status,
    description: p.description ?? p.desc ?? '',
    signal: p.signal ?? '',
    source: p.source ?? '',
  }
}

async function countPartnerships(): Promise<number> {
  const { count } = await supabase
    .from('partnerships')
    .select('*', { count: 'exact', head: true })
  return count ?? 0
}

// ─── Read ──────────────────────────────────────────────────────────────────────

export async function fetchPartnerships(): Promise<Partnership[]> {
  if (!isSupabaseConfigured) return STATIC_PARTNERSHIPS
  try {
    const { data, error } = await supabase
      .from('partnerships')
      .select(PARTNERSHIP_SELECT)
      .order('created_at', { ascending: true })
    if (error) throw error
    return Array.isArray(data) && data.length > 0
      ? (data as unknown as Partnership[])
      : STATIC_PARTNERSHIPS
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn(
      '[partnershipService] Using fallback:',
      err instanceof Error ? err.message : String(err),
    )
    return STATIC_PARTNERSHIPS
  }
}

// ─── Import (manual JSON) ─────────────────────────────────────────────────────

export interface ImportResult {
  ok: boolean
  mode: string
  added: number
  skipped: number
  total: number
}

/**
 * Merge (or replace) partnerships in the Supabase `partnerships` table.
 * @param data   Array of Partnership objects
 * @param mode   'merge' (default) upserts by id; 'replace' clears the table first
 */
export async function importPartnerships(
  data: Partnership[],
  mode: 'merge' | 'replace' = 'merge',
): Promise<ImportResult> {
  const rows = data.map(toRow)
  if (mode === 'replace') {
    const { error: delErr } = await supabase.from('partnerships').delete().neq('id', '')
    if (delErr) throw new Error(delErr.message)
  }
  const { error } = await supabase.from('partnerships').upsert(rows, { onConflict: 'id' })
  if (error) throw new Error(error.message)
  const total = await countPartnerships()
  return { ok: true, mode, added: rows.length, skipped: 0, total }
}

// ─── Google Sheets sync (Edge Function) ───────────────────────────────────────

export interface SyncSheetResult {
  ok: boolean
  total: number
  url: string
}

/** Fetch partnerships from a public Google Sheets CSV export URL via the `sync-sheet` Edge Function. */
export async function syncSheet(url: string): Promise<SyncSheetResult> {
  const { data, error } = await supabase.functions.invoke('sync-sheet', { body: { url } })
  if (error) throw new Error(error.message)
  const payload = data as Partial<SyncSheetResult> & { error?: string }
  if (payload?.error) throw new Error(payload.error)
  return { ok: true, total: payload.total ?? 0, url }
}

// ─── Delete ───────────────────────────────────────────────────────────────────

export async function deletePartnership(id: string): Promise<{ ok: boolean; total: number }> {
  const { error } = await supabase.from('partnerships').delete().eq('id', id)
  if (error) throw new Error(error.message)
  return { ok: true, total: await countPartnerships() }
}

export async function deletePartnerships(
  ids: string[],
): Promise<{ ok: boolean; deleted: number; total: number }> {
  const { error } = await supabase.from('partnerships').delete().in('id', ids)
  if (error) throw new Error(error.message)
  return { ok: true, deleted: ids.length, total: await countPartnerships() }
}

// ─── Pending suggestions (Option B) ──────────────────────────────────────────

export interface PendingEntry {
  id: string
  createdAt: string
  confidence: number
  sourceArticle: { title: string; url: string }
  partnership: Partial<Partnership>
}

interface PendingRow {
  id: string
  created_at: string
  confidence: number | null
  source_title: string | null
  source_url: string | null
  oem: string
  tech_partner: string | null
  type: string | null
  region: string | null
  year: number | null
  status: string | null
  description: string | null
  signal: string | null
  source: string | null
}

function toPendingEntry(r: PendingRow): PendingEntry {
  return {
    id: r.id,
    createdAt: r.created_at,
    confidence: r.confidence ?? 0,
    sourceArticle: { title: r.source_title ?? '', url: r.source_url ?? '' },
    partnership: {
      oem: r.oem,
      techPartner: r.tech_partner ?? '',
      type: (r.type ?? '') as Partnership['type'],
      region: r.region ?? '',
      year: r.year ?? new Date().getFullYear(),
      status: (r.status ?? '') as Partnership['status'],
      description: r.description ?? '',
      signal: r.signal ?? '',
      source: r.source ?? '',
    },
  }
}

export async function fetchPending(): Promise<PendingEntry[]> {
  if (!isSupabaseConfigured) return []
  const { data, error } = await supabase
    .from('pending_partnerships')
    .select(
      'id, created_at, confidence, source_title, source_url, oem, tech_partner, type, region, year, status, description, signal, source',
    )
    .order('created_at', { ascending: false })
  if (error) return []
  return ((data ?? []) as unknown as PendingRow[]).map(toPendingEntry)
}

export async function scanArticles(
  articles: { title: string; summary: string; url?: string | null }[],
): Promise<{ ok: boolean; scanned: number; added: number }> {
  const { data, error } = await supabase.functions.invoke('enrich-scan', {
    body: { articles },
  })
  if (error) return { ok: false, scanned: 0, added: 0 }
  const payload = data as { ok?: boolean; scanned?: number; added?: number }
  return { ok: payload?.ok ?? true, scanned: payload?.scanned ?? 0, added: payload?.added ?? 0 }
}

async function promotePending(ids?: string[]): Promise<number> {
  let query = supabase
    .from('pending_partnerships')
    .select(
      'id, oem, tech_partner, type, region, year, status, description, signal, source',
    )
  if (ids) query = query.in('id', ids)
  const { data, error } = await query
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as Array<Record<string, unknown>>
  if (!rows.length) return 0
  const partnerships = rows.map((r) => ({
    id: newPartnershipId(),
    oem: r.oem,
    tech_partner: r.tech_partner ?? '',
    type: r.type,
    region: r.region,
    year: r.year,
    status: r.status,
    description: r.description ?? '',
    signal: r.signal ?? '',
    source: r.source ?? '',
  }))
  const { error: insErr } = await supabase.from('partnerships').insert(partnerships)
  if (insErr) throw new Error(insErr.message)
  const pendingIds = rows.map((r) => r.id as string)
  const { error: delErr } = await supabase
    .from('pending_partnerships')
    .delete()
    .in('id', pendingIds)
  if (delErr) throw new Error(delErr.message)
  return partnerships.length
}

export async function approvePending(id: string): Promise<{ ok: boolean }> {
  await promotePending([id])
  return { ok: true }
}

export async function approveAllPending(): Promise<{ ok: boolean; added: number }> {
  const added = await promotePending()
  return { ok: true, added }
}

export async function rejectPending(id: string): Promise<{ ok: boolean }> {
  const { error } = await supabase.from('pending_partnerships').delete().eq('id', id)
  if (error) throw new Error(error.message)
  return { ok: true }
}

export async function resetScannedUrls(): Promise<{ ok: boolean }> {
  const { error } = await supabase.from('scanned_urls').delete().neq('url', '')
  if (error) throw new Error(error.message)
  return { ok: true }
}

// ─── Extract from Signal (Edge Function) ──────────────────────────────────────

export interface ExtractResult {
  ok: boolean
  partnership: Partial<Partnership>
}

/**
 * Call the `extract-partnership` Edge Function (server-side LLM) to extract
 * partnership fields from a Signal article. Does NOT save — returns fields for review.
 */
export async function extractPartnership(article: {
  title: string
  description: string
  url?: string | null
}): Promise<ExtractResult> {
  const { data, error } = await supabase.functions.invoke('extract-partnership', {
    body: {
      title: article.title,
      description: article.description,
      url: article.url ?? '',
    },
  })
  if (error) throw new Error(error.message)
  const payload = data as ExtractResult & { error?: string }
  if (payload?.error) throw new Error(payload.error)
  return { ok: payload?.ok ?? true, partnership: payload?.partnership ?? {} }
}
