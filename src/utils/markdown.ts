import DOMPurify from 'dompurify'
import { marked } from 'marked'

/**
 * Renders markdown to sanitized HTML (DOMPurify + marked).
 * Shared by BriefGenerator and AgentView for consistent brief display.
 */
export function renderMarkdownSafe(markdown: string): string {
  if (!markdown?.trim()) return ''
  const raw = marked.parse(markdown, { async: false }) as string
  return DOMPurify.sanitize(raw)
}
