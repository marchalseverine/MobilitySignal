// POST { url: string } → { ok: true, total: number, url: string }
// Ported from fetchFromSheet + /sync-sheet in backend/routes/partnerships.js.
// Fetches a Google Sheets CSV export, parses, upserts into partnerships.

import { corsHeaders, json } from '../_shared/cors.ts'
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts'

/**
 * Minimal RFC-4180-ish CSV parser supporting quoted fields, embedded commas,
 * escaped quotes ("") and CRLF/LF line endings.
 */
function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let field = ''
  let row: string[] = []
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
    } else {
      if (ch === '"') {
        inQuotes = true
      } else if (ch === ',') {
        row.push(field)
        field = ''
      } else if (ch === '\n') {
        row.push(field)
        rows.push(row)
        row = []
        field = ''
      } else if (ch === '\r') {
        // ignore; handled by \n
      } else {
        field += ch
      }
    }
  }
  // Flush last field/row if present.
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

/**
 * Parse CSV text into objects keyed by header row, then map to partnership rows.
 * Accepts both old schema (tech/desc) and new schema (techPartner/description).
 */
function rowsToPartnerships(csvText: string): Record<string, unknown>[] {
  const matrix = parseCsv(csvText).filter((r) => r.some((c) => c.trim().length > 0))
  if (matrix.length === 0) return []

  const headers = matrix[0].map((h) => h.trim())
  const records = matrix.slice(1).map((cells) => {
    const obj: Record<string, string> = {}
    headers.forEach((h, i) => {
      obj[h] = (cells[i] ?? '').trim()
    })
    return obj
  })

  const currentYear = new Date().getFullYear()
  return records
    .filter((r) => r.oem && (r.techPartner || r.tech))
    .map((r, i) => ({
      id: r.id || `p${String(i + 1).padStart(3, '0')}`,
      oem: (r.oem || '').trim(),
      tech_partner: (r.techPartner || r.tech || '').trim(),
      type: (r.type || '').trim(),
      region: (r.region || '').trim(),
      year: parseInt(r.year, 10) || currentYear,
      status: (r.status || 'Active').trim(),
      description: (r.description || r.desc || '').trim(),
      signal: (r.signal || '').trim(),
      source: (r.source || '').trim(),
    }))
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    let body: { url?: string }
    try {
      body = await req.json()
    } catch {
      body = {}
    }

    const url = body?.url
    if (!url || typeof url !== 'string') {
      return json({ error: 'Body must contain { url: string }' }, 400)
    }
    if (!url.startsWith('https://')) {
      return json({ error: 'URL must start with https://' }, 400)
    }

    const resp = await fetch(url)
    if (!resp.ok) {
      return json({ error: `Sheet fetch failed: HTTP ${resp.status}` }, 502)
    }
    const csvText = await resp.text()

    const partnerships = rowsToPartnerships(csvText)

    if (partnerships.length > 0) {
      const { error } = await supabaseAdmin
        .from('partnerships')
        .upsert(partnerships, { onConflict: 'id' })
      if (error) {
        return json({ error: error.message }, 500)
      }
    }

    return json({ ok: true, total: partnerships.length, url })
  } catch (err) {
    console.error('[sync-sheet] error:', (err as Error)?.message || err)
    return json({ error: (err as Error)?.message || 'Sheet sync failed' }, 500)
  }
})
