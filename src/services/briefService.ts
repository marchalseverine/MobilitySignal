import { supabase } from './supabaseClient'

export interface GenerateBriefOptions {
  prompt: string
  maxTokens?: number
}

/** Génère un brief via l'Edge Function Supabase `brief` (clé LLM côté serveur). */
export async function generateBriefViaBackend({
  prompt,
  maxTokens = 1000,
}: GenerateBriefOptions): Promise<string> {
  const { data, error } = await supabase.functions.invoke('brief', {
    body: { prompt, maxTokens },
  })
  if (error) {
    throw new Error(error.message ?? 'Failed to generate brief')
  }
  const payload = data as { error?: string; text?: string }
  if (payload?.error) {
    throw new Error(payload.error)
  }
  return payload?.text ?? ''
}
