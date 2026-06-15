// POST { prompt: string, maxTokens?: number } → { text: string }
// Ported from backend/routes/brief.js

import { corsHeaders, json } from '../_shared/cors.ts'
import { callLLM } from '../_shared/llm.ts'

const BRIEF_MODEL = 'gpt-4.1-mini'
const DEFAULT_MAX_TOKENS = 1000

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  let body: { prompt?: unknown; maxTokens?: unknown }
  try {
    body = await req.json()
  } catch {
    body = {}
  }

  const { prompt, maxTokens = DEFAULT_MAX_TOKENS } = body || {}
  if (!prompt || typeof prompt !== 'string') {
    return json({ error: 'Missing or invalid prompt' }, 400)
  }

  try {
    const text = await callLLM(prompt, {
      model: BRIEF_MODEL,
      maxTokens: Math.min(Number(maxTokens) || DEFAULT_MAX_TOKENS, 4096),
    })
    return json({ text })
  } catch (err) {
    console.error('[brief] LLM request failed:', (err as Error)?.message || err)
    return json({ error: (err as Error)?.message || 'Failed to generate brief' }, 502)
  }
})
