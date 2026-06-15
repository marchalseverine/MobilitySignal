// Universal LLM client for Deno — switch between OpenAI and Claude via LLM_PROVIDER.
// Ported from backend/services/llmClient.js (axios → native fetch, process.env → Deno.env).

export interface LLMOptions {
  maxTokens?: number
  temperature?: number
  model?: string
  apiKey?: string // override env-var key (e.g. per-watchlist key)
}

interface RetryOptions extends LLMOptions {
  retries?: number // total attempts (default 2)
  retryDelay?: number // ms between attempts (default 5000)
}

const TIMEOUT_MS = 30000

/**
 * Call the configured LLM provider with a prompt.
 * Reads LLM_PROVIDER from env ('openai' | 'claude'). Defaults to 'openai'.
 */
export async function callLLM(prompt: string, options: LLMOptions = {}): Promise<string> {
  const provider = Deno.env.get('LLM_PROVIDER') || 'openai'

  if (provider === 'claude') {
    const apiKey = Deno.env.get('CLAUDE_API_KEY_ENRICHMENT')
    if (!apiKey) {
      throw new Error('[llm] LLM_PROVIDER=claude but CLAUDE_API_KEY_ENRICHMENT is not set')
    }
    return await callClaude(prompt, apiKey, options)
  } else {
    const apiKey = options.apiKey || Deno.env.get('OPENAI_API_KEY')
    if (!apiKey) {
      throw new Error('[llm] LLM_PROVIDER=openai but OPENAI_API_KEY is not set')
    }
    return await callOpenAI(prompt, apiKey, options)
  }
}

/**
 * callLLM with automatic retry on transient errors.
 */
export async function callLLMWithRetry(prompt: string, options: RetryOptions = {}): Promise<string> {
  const attempts = options.retries ?? 2
  const delay = options.retryDelay ?? 5000

  for (let i = 0; i < attempts; i++) {
    try {
      return await callLLM(prompt, options)
    } catch (err) {
      if (i < attempts - 1) {
        console.warn(
          `[llm] Attempt ${i + 1}/${attempts} failed, retrying in ${delay / 1000}s…`,
          (err as Error).message,
        )
        await new Promise((r) => setTimeout(r, delay))
      } else {
        throw err
      }
    }
  }
  // Unreachable, but satisfies the type checker.
  throw new Error('[llm] callLLMWithRetry exhausted attempts')
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Call the Claude (Anthropic) API.
 */
export async function callClaude(prompt: string, apiKey: string, options: LLMOptions = {}): Promise<string> {
  const body: Record<string, unknown> = {
    model: 'claude-sonnet-4-20250514',
    max_tokens: options.maxTokens || 500,
    messages: [{ role: 'user', content: prompt }],
  }
  if (options.temperature !== undefined) body.temperature = options.temperature

  const response = await fetchWithTimeout('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const errText = await response.text().catch(() => '')
    throw new Error(`[llm] Claude HTTP ${response.status}: ${errText}`)
  }

  const data = await response.json()
  const text = data?.content?.[0]?.text
  if (!text) throw new Error('[llm] Empty Claude response')
  return text
}

/**
 * Call the OpenAI API.
 */
export async function callOpenAI(prompt: string, apiKey: string, options: LLMOptions = {}): Promise<string> {
  const body: Record<string, unknown> = {
    model: options.model || 'gpt-4o',
    max_tokens: options.maxTokens || 500,
    messages: [{ role: 'user', content: prompt }],
  }
  if (options.temperature !== undefined) body.temperature = options.temperature

  const response = await fetchWithTimeout('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const errText = await response.text().catch(() => '')
    throw new Error(`[llm] OpenAI HTTP ${response.status}: ${errText}`)
  }

  const data = await response.json()
  const text = data?.choices?.[0]?.message?.content
  if (!text) throw new Error('[llm] Empty OpenAI response')
  return text
}
