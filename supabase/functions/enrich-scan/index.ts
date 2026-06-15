// POST { articles: { title: string; summary: string; url?: string }[] }
//   → { ok: true, scanned: number, added: number }
// Ported from the /pending/scan route in backend/routes/partnerships.js
// + enrichmentDedup.js (dedupKey).

import { corsHeaders, json } from '../_shared/cors.ts'
import { callLLM } from '../_shared/llm.ts'
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts'

// Keyword heuristic to pre-filter articles before calling the LLM (saves credits).
const OEM_KEYWORDS = ['volkswagen', 'vw', 'bmw', 'mercedes', 'stellantis', 'toyota', 'honda', 'hyundai', 'kia', 'ford', 'gm', 'general motors', 'renault', 'volvo', 'byd', 'saic', 'geely', 'nio', 'rivian', 'lucid', 'audi', 'porsche', 'peugeot', 'citroën', 'citroen']
const TECH_KEYWORDS = ['openai', 'chatgpt', 'gpt', 'google', 'gemini', 'microsoft', 'copilot', 'amazon', 'aws', 'alexa', 'nvidia', 'drive thor', 'qualcomm', 'snapdragon', 'mobileye', 'soundhound', 'waymo', 'ibm', 'watson', 'baidu', 'huawei', 'bosch', 'continental', 'aptiv', 'tesla', 'apple']

function articleLikelyPartnership(title: string, description: string): boolean {
  const text = `${title} ${description}`.toLowerCase()
  const hasOEM = OEM_KEYWORDS.some((k) => text.includes(k))
  const hasTech = TECH_KEYWORDS.some((k) => text.includes(k))
  return hasOEM && hasTech
}

/**
 * dedupKey ported from backend/agent/enrichmentDedup.js.
 * Accepts both snake_case (tech_partner) and camelCase (techPartner / tech).
 */
function dedupKey(p: Record<string, unknown>): string {
  const partner = (p.techPartner ?? p.tech_partner ?? p.tech ?? '') as string
  return `${p.oem ?? ''}|${partner}|${p.type ?? ''}`
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function buildScanPrompt(title: string, description: string, url: string): string {
  const currentYear = new Date().getFullYear()
  return `You are an expert automotive industry analyst specializing in OEM × AI partnerships.

Your task: extract structured partnership data from the article below and return ONLY a JSON object.

## Field extraction rules

**oem** — The car manufacturer. Look in the TITLE first, then the description.
  Known OEMs: Volkswagen, VW, BMW, Mercedes, Stellantis, Toyota, Honda, Hyundai, Kia, Ford, GM, General Motors, Renault, Volvo, BYD, SAIC, Geely, Nio, Rivian, Lucid, Audi, Porsche, Peugeot, Citroën.

**techPartner** — The AI/tech company. Look in the TITLE first. Titles often use "OEM × TechPartner" or "OEM integrates TechPartner" patterns.
  Resolve brand aliases: ChatGPT → OpenAI | IDA → OpenAI | Watson → IBM | Alexa → Amazon | Gemini → Google | Copilot → Microsoft | DRIVE Thor/Orin → NVIDIA | Snapdragon → Qualcomm | FSD/Autopilot → Tesla.
  Known tech companies: OpenAI, Google, Microsoft, Amazon, AWS, NVIDIA, Qualcomm, Mobileye, SoundHound, Waymo, IBM, Baidu, Huawei, Bosch, Continental, Aptiv.

**type** — Pick the single best match:
  "Voice AI" (in-car voice assistant), "AI Platform" (data/cloud/analytics), "ADAS" (safety/driver assist), "AI Chip" (embedded compute), "GenAI" (generative AI broadly), "Autonomous" (L3+ self-driving), "AI Manufacturing" (factory/supply chain AI).

**region** — Pick one: Europe | North America | Asia | Global | China | China / Europe | China / Global.

**year** — Integer year of announcement. Default: ${currentYear}.

**status** — Pick one: Active | Pilot | Watch | Announced | Expanded.

**description** — 1-2 sentences, factual, what was announced and its scope.

**signal** — 1 sentence strategic insight: what does this signal mean for the automotive AI market?

**source** — Always: "${url}"

Also return a **confidence** field (0.0 to 1.0): how confident are you that this is a real OEM × AI partnership announcement?

## Example output
{"oem":"Volkswagen","techPartner":"OpenAI","type":"Voice AI","region":"Europe","year":2024,"status":"Active","description":"VW integrates ChatGPT into its IDA voice assistant across the Golf and ID series.","signal":"VW's LLM-powered HMI bet signals the race for AI-native voice experience.","source":"https://example.com","confidence":0.92}

## Article to analyze
Title: ${title}
Description: ${description}

Return ONLY the JSON object, no markdown, no explanation, no extra keys.`
}

function parseModelJson(raw: string): Record<string, unknown> {
  let cleaned = raw.trim()
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim()
  }
  return JSON.parse(cleaned)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    let body: { articles?: { title?: string; summary?: string; description?: string; url?: string }[] }
    try {
      body = await req.json()
    } catch {
      body = {}
    }

    const articles = Array.isArray(body?.articles) ? body.articles : []
    if (articles.length === 0) {
      return json({ error: 'articles array required' }, 400)
    }

    // 1. Pre-filter with the keyword heuristic (max 20 LLM calls per scan).
    const candidates = articles
      .filter((a) => articleLikelyPartnership(a.title || '', a.summary || a.description || ''))
      .slice(0, 20)

    // Build the set of already-scanned URLs.
    const { data: scannedRows } = await supabaseAdmin.from('scanned_urls').select('url')
    const scannedUrls = new Set((scannedRows || []).map((r: { url: string }) => r.url))

    // Build dedup-key sets from existing partnerships + pending_partnerships.
    const [{ data: partRows }, { data: pendRows }] = await Promise.all([
      supabaseAdmin.from('partnerships').select('oem, tech_partner, type'),
      supabaseAdmin.from('pending_partnerships').select('oem, tech_partner, type, dedup_key'),
    ])
    const existingKeys = new Set<string>()
    for (const r of partRows || []) existingKeys.add(dedupKey(r as Record<string, unknown>))
    for (const r of pendRows || []) {
      const k = (r as { dedup_key?: string }).dedup_key || dedupKey(r as Record<string, unknown>)
      existingKeys.add(k)
    }

    const currentYear = new Date().getFullYear()
    const urlsToMark: string[] = []
    let added = 0

    for (const article of candidates) {
      const url = article.url || ''

      // Skip URLs already processed (even if previously approved/rejected).
      if (url && scannedUrls.has(url)) continue

      const prompt = buildScanPrompt(article.title || '', article.summary || article.description || '', url)

      // Mark this URL as scanned regardless of outcome.
      if (url) urlsToMark.push(url)

      let raw: string
      try {
        raw = await callLLM(prompt, { model: 'gpt-4o-mini', temperature: 0, maxTokens: 500 })
      } catch {
        continue
      }

      let extracted: Record<string, unknown>
      try {
        extracted = parseModelJson(raw)
      } catch {
        continue
      }

      // Skip low-confidence or missing key fields.
      const confidence = parseFloat(String(extracted.confidence)) || 0
      if (confidence < 0.3 || !extracted.oem || !extracted.techPartner) continue

      // Normalize year.
      if (extracted.year) extracted.year = parseInt(String(extracted.year), 10) || currentYear
      const { confidence: _c, ...partnership } = extracted

      const key = dedupKey(partnership)
      if (existingKeys.has(key)) continue

      const insertErr = (
        await supabaseAdmin.from('pending_partnerships').insert({
          id: crypto.randomUUID(),
          oem: partnership.oem ?? null,
          tech_partner: partnership.techPartner ?? null,
          type: partnership.type ?? null,
          region: partnership.region ?? null,
          year: partnership.year ?? null,
          status: partnership.status ?? null,
          description: partnership.description ?? null,
          signal: partnership.signal ?? null,
          source: partnership.source ?? url,
          confidence,
          source_title: article.title || '',
          source_url: url || null,
          dedup_key: key,
        })
      ).error

      if (insertErr) {
        console.warn('[enrich-scan] insert failed:', insertErr.message)
        continue
      }

      existingKeys.add(key)
      added++
    }

    // Mark scanned URLs (upsert so re-scans never re-process them).
    if (urlsToMark.length > 0) {
      const nowIso = new Date().toISOString()
      const rows = urlsToMark.map((u) => ({ url: u, scanned_at: nowIso }))
      await supabaseAdmin.from('scanned_urls').upsert(rows, { onConflict: 'url' })
    }

    return json({ ok: true, scanned: articles.length, added })
  } catch (err) {
    console.error('[enrich-scan] error:', (err as Error)?.message || err)
    return json({ error: (err as Error)?.message || 'Scan failed' }, 500)
  }
})
