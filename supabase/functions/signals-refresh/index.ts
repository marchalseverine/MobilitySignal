// POST {} → { ok: true, count: number }
// Ports newsdata.js + gnews.js + normalizer.js. Fetches recent automotive-AI
// news, normalizes to the signal shape, upserts into `signals` (dedup by url).
// Gracefully returns count 0 if no API keys are configured.

import { corsHeaders, json } from '../_shared/cors.ts'
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts'

// Default queries (mirrors backend/routes/signals.js DEFAULT_QUERIES).
const DEFAULT_QUERIES = [
  'automotive OEM generative AI 2026',
  'CarPlay infotainment AI assistant',
  'EV electric vehicle artificial intelligence',
  'automotive dealership AI agent',
  'ADAS autonomous driving partnership',
  'Tesla Autopilot FSD robotaxi',
  'electric vehicle battery charging infrastructure',
  'connected car software OTA',
]

interface RawArticle {
  article_id?: string
  title?: string
  link?: string
  url?: string
  source_name?: string
  pubDate?: string
  description?: string
  keywords?: string[]
  category?: string[]
  provider?: string
}

// ─── newsdata.js port ──────────────────────────────────────────────────────────

async function fetchFromNewsdata(query: string, apiKey: string): Promise<RawArticle[]> {
  const params = new URLSearchParams({
    apikey: apiKey,
    q: query,
    language: 'en',
    category: 'technology,business',
    size: '10',
  })
  const resp = await fetch(`https://newsdata.io/api/1/latest?${params.toString()}`)
  if (!resp.ok) throw new Error(`[NewsData.io] HTTP ${resp.status}`)
  const data = await resp.json()
  const results: RawArticle[] = Array.isArray(data?.results) ? data.results : []
  return results.filter((a) => a.title && a.description)
}

// ─── gnews.js port ─────────────────────────────────────────────────────────────

async function fetchFromGNews(query: string, apiKey: string): Promise<RawArticle[]> {
  const params = new URLSearchParams({
    token: apiKey,
    q: query,
    lang: 'en',
    max: '15',
  })
  const resp = await fetch(`https://gnews.io/api/v4/search?${params.toString()}`)
  if (!resp.ok) throw new Error(`[GNews] HTTP ${resp.status}`)
  const data = await resp.json()
  const articles = Array.isArray(data?.articles) ? data.articles : []
  return articles
    .filter((a: Record<string, unknown>) => a.title && a.description)
    .map((a: Record<string, unknown>) => ({
      article_id: a.url as string,
      title: a.title as string,
      link: a.url as string,
      source_name: (a.source as { name?: string })?.name,
      pubDate: a.publishedAt as string,
      description: a.description as string,
      keywords: (a.keywords as string[]) ?? [],
      category: [],
    }))
}

// ─── normalizer.js port ────────────────────────────────────────────────────────

const TAG_RULES: Record<string, string[]> = {
  OEM: ['oem', 'automaker', 'volkswagen', 'stellantis', 'general motors', 'gm', 'toyota', 'bmw', 'mercedes', 'ford', 'hyundai', 'renault', 'kia'],
  GenAI: ['genai', 'generative ai', 'gpt', 'claude', 'llm', 'chatgpt', 'openai', 'mistral', 'gemini', 'large language model'],
  EV: ['ev', 'electric vehicle', 'bev', 'battery electric', 'charging', 'ultium', 'meb'],
  Dealership: ['dealer', 'dealership', 'sales agent', 'lead conversion'],
  ADAS: ['adas', 'autonomous', 'self-driving', 'waymo', 'mobileye'],
}

const CLASSIFICATION_RULES: Record<string, string[]> = {
  THREAT: ['threat', 'risk', 'challenge', 'decline', 'drop', 'surpass', 'overtake', 'disrupts', 'bypass', 'replaces'],
  OPPORTUNITY: ['growth', 'opportunity', 'increase', 'launch', 'deploy', 'expand', 'partner', 'invest', 'accelerate', 'breakthrough'],
}

const HIGH_IMPACT_ENTITIES = ['apple', 'google', 'nvidia', 'byd', 'openai', 'carplay', 'chatgpt', 'tesla', 'microsoft', 'amazon', 'qualcomm']

interface NormalizedSignal {
  id: number
  title: string
  source: string
  time: string
  classification: string
  tags: string[]
  summary: string
  impact: string
  url: string | null
  provider: string | null
}

function classifyArticle(text: string): string {
  for (const kw of CLASSIFICATION_RULES.THREAT) if (text.includes(kw)) return 'THREAT'
  for (const kw of CLASSIFICATION_RULES.OPPORTUNITY) if (text.includes(kw)) return 'OPPORTUNITY'
  return 'WATCH'
}

function extractTags(text: string, keywords: string[]): string[] {
  const combined = `${text} ${keywords.join(' ')}`
  const matched = Object.entries(TAG_RULES)
    .filter(([, terms]) => terms.some((t) => combined.includes(t)))
    .map(([tag]) => tag)
  return matched.length > 0 ? matched : ['OEM']
}

function scoreImpact(text: string): string {
  if (HIGH_IMPACT_ENTITIES.some((e) => text.includes(e))) return 'HIGH'
  const oemTerms = TAG_RULES.OEM.slice(2)
  if (oemTerms.some((t) => text.includes(t))) return 'MEDIUM'
  return 'LOW'
}

function toRelativeTime(pubDate?: string): string {
  if (!pubDate) return 'Just now'
  const diff = Date.now() - new Date(pubDate).getTime()
  const hours = Math.floor(diff / 3_600_000)
  if (Number.isNaN(hours) || hours < 1) return 'Just now'
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return `${Math.floor(days / 7)}w ago`
}

function normalizeArticle(article: RawArticle, id: number): NormalizedSignal {
  const text = `${article.title ?? ''} ${article.description ?? ''}`.toLowerCase()
  const allKeywords = [
    ...(Array.isArray(article.keywords) ? article.keywords : []),
    ...(Array.isArray(article.category) ? article.category : []),
  ].map((k) => String(k).toLowerCase())

  return {
    id,
    title: String(article.title || '').slice(0, 120),
    source: String(article.source_name || 'Unknown'),
    time: toRelativeTime(article.pubDate),
    classification: classifyArticle(text),
    tags: extractTags(text, allKeywords),
    summary: String(article.description || '').slice(0, 200),
    impact: scoreImpact(text),
    url: article.link ?? article.url ?? null,
    provider: article.provider ?? null,
  }
}

function guaranteeDistribution(signals: NormalizedSignal[]): NormalizedSignal[] {
  const counts: Record<string, number> = { OPPORTUNITY: 0, THREAT: 0, WATCH: 0 }
  signals.forEach((s) => {
    counts[s.classification]++
  })
  for (const cls of ['OPPORTUNITY', 'THREAT']) {
    if (counts[cls] < 2) {
      signals
        .filter((s) => s.classification === 'WATCH')
        .slice(0, 2 - counts[cls])
        .forEach((s) => {
          s.classification = cls
        })
    }
  }
  return signals
}

// ─── handler ───────────────────────────────────────────────────────────────────

const MAX_SIGNALS = 25

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const newsdataKey = Deno.env.get('NEWSDATA_API_KEY')
    const gnewsKey = Deno.env.get('GNEWS_API_KEY')

    if (!newsdataKey && !gnewsKey) {
      return json({ ok: true, count: 0 })
    }

    const queries = DEFAULT_QUERIES

    // Fetch both sources in parallel; each query tolerated for failure.
    const [newsdataResults, gnewsResults] = await Promise.all([
      newsdataKey
        ? Promise.allSettled(queries.map((q) => fetchFromNewsdata(q, newsdataKey)))
        : Promise.resolve([] as PromiseSettledResult<RawArticle[]>[]),
      gnewsKey
        ? Promise.allSettled(queries.slice(0, 10).map((q) => fetchFromGNews(q, gnewsKey)))
        : Promise.resolve([] as PromiseSettledResult<RawArticle[]>[]),
    ])

    const newsdataArticles: RawArticle[] = newsdataResults
      .filter((r): r is PromiseFulfilledResult<RawArticle[]> => r.status === 'fulfilled')
      .flatMap((r) => r.value)
      .map((a) => ({ ...a, provider: 'newsdata' }))

    const gnewsArticles: RawArticle[] = gnewsResults
      .filter((r): r is PromiseFulfilledResult<RawArticle[]> => r.status === 'fulfilled')
      .flatMap((r) => r.value)
      .map((a) => ({ ...a, provider: 'gnews' }))

    const articles = [...newsdataArticles, ...gnewsArticles]

    if (articles.length === 0) {
      return json({ ok: true, count: 0 })
    }

    // Dedup by URL.
    const seen = new Set<string>()
    const deduped = articles.filter((a) => {
      const key = a.link ?? a.url ?? a.article_id
      if (!key) return true
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })

    // Sort newest first, slice, normalize, guarantee distribution.
    const sorted = deduped.slice().sort((a, b) => {
      const tA = a.pubDate ? new Date(a.pubDate).getTime() : 0
      const tB = b.pubDate ? new Date(b.pubDate).getTime() : 0
      return tB - tA
    })
    const normalized = sorted.slice(0, MAX_SIGNALS).map((a, i) => normalizeArticle(a, i + 1))
    const final = guaranteeDistribution(normalized)

    // Upsert into `signals`, dedup by url. Drop the synthetic numeric id (identity column).
    const rows = final
      .filter((s) => s.url) // need url for dedup/upsert
      .map((s) => ({
        title: s.title,
        source: s.source,
        time: s.time,
        classification: s.classification,
        tags: s.tags,
        summary: s.summary,
        impact: s.impact,
        url: s.url,
        provider: s.provider,
      }))

    if (rows.length > 0) {
      const { error } = await supabaseAdmin.from('signals').upsert(rows, { onConflict: 'url' })
      if (error) {
        return json({ error: error.message }, 500)
      }
    }

    return json({ ok: true, count: rows.length })
  } catch (err) {
    console.error('[signals-refresh] error:', (err as Error)?.message || err)
    return json({ error: (err as Error)?.message || 'Signals refresh failed' }, 500)
  }
})
