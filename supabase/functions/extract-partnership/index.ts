// POST { title: string, description: string, url?: string }
//   → { ok: true, partnership: {...} }
// Ported from the /extract route in backend/routes/partnerships.js

import { corsHeaders, json } from '../_shared/cors.ts'
import { callLLM } from '../_shared/llm.ts'

/**
 * Build the structured-extraction prompt. Faithful to the original /extract prompt.
 */
function buildExtractPrompt(title: string, description: string, url: string): string {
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

## Example output
{"oem":"Volkswagen","techPartner":"OpenAI","type":"Voice AI","region":"Europe","year":2024,"status":"Active","description":"VW integrates ChatGPT into its IDA voice assistant across the Golf and ID series for natural language in-car interaction.","signal":"VW's LLM-powered HMI bet signals the race for AI-native voice experience as a key OEM differentiator.","source":"https://example.com"}

## Article to analyze
Title: ${title}
Description: ${description}

Return ONLY the JSON object, no markdown, no explanation, no extra keys.`
}

/**
 * Parse JSON from a model response, stripping ```json fences if present.
 */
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
    let body: { title?: string; description?: string; url?: string }
    try {
      body = await req.json()
    } catch {
      body = {}
    }

    const { title = '', description = '', url = '' } = body || {}
    if (!title && !description) {
      return json({ error: 'title or description is required' }, 400)
    }

    const prompt = buildExtractPrompt(title, description, url)

    const raw = await callLLM(prompt, { model: 'gpt-4o-mini', temperature: 0, maxTokens: 500 })

    let partnership: Record<string, unknown>
    try {
      partnership = parseModelJson(raw)
    } catch {
      return json({ error: 'Failed to parse OpenAI response', raw }, 502)
    }

    // Normalize year to number
    if (partnership.year) {
      partnership.year = parseInt(String(partnership.year), 10) || new Date().getFullYear()
    }

    return json({ ok: true, partnership: { ...partnership, source: url } })
  } catch (err) {
    console.error('[extract-partnership] error:', (err as Error)?.message || err)
    return json({ error: (err as Error)?.message || 'Extraction failed' }, 502)
  }
})
