/**
 * Deterministic text projection for session-anchored evidence. The projection
 * is intentionally versioned and independent of DSH's search index so a sealed
 * snapshot can be re-created byte-for-byte from the same event range.
 * @module dsh-research-report/session-evidence
 */

import type { SessionEvent } from '@deepseek-ai/dsh-session'

/** Version tag stored alongside every projected session snapshot. */
export const SESSION_PROJECTION_VERSION = 'dsh-research-report/session-text@v1'

/** One content-block-shaped value (first-party message blocks and their extensions). */
interface BlockLike {
  type?: unknown
  text?: unknown
  name?: unknown
  arguments?: unknown
}

/** Render the text-bearing blocks of a message content array. */
function blockText(content: unknown): string {
  if (!Array.isArray(content)) return ''
  const parts: string[] = []
  for (const value of content) {
    if (typeof value !== 'object' || value === null) continue
    const block = value as BlockLike
    if (block.type === 'text' && typeof block.text === 'string') {
      parts.push(block.text)
    } else if (block.type === 'tool-call') {
      if (typeof block.name === 'string') parts.push(block.name)
      if (typeof block.arguments === 'string') parts.push(block.arguments)
    }
  }
  return parts.map(part => part.trim()).filter(Boolean).join('\n')
}

/** Extract semantic text from one event without including structural seq numbers. */
function eventText(event: SessionEvent): string {
  switch (event.type) {
    case 'user/message':
      return blockText(event.data.content)
    case 'assistant/message':
      return blockText(event.data.message.content)
    case 'tool/call':
      return [event.data.name, event.data.arguments].map(part => part.trim()).filter(Boolean).join('\n')
    case 'tool/result':
      return [
        blockText(event.data.message.content),
        event.data.error?.name ?? '',
        event.data.error?.code ?? '',
      ].map(part => part.trim()).filter(Boolean).join('\n')
    case 'turn/end': {
      const reason = event.data.reason
      return reason.kind === 'error' ? reason.error.message : reason.kind === 'completed' ? '' : reason.kind
    }
    default:
      return ''
  }
}

/**
 * Project a contiguous event range as deterministic evidence text. Only the
 * event type and its semantic text are emitted; sequence numbers and raw JSON
 * envelopes are deliberately excluded so claims cannot accidentally match
 * structural metadata and quotes are not escaped.
 * @param events - selected session events in log order.
 * @returns the projection text; empty when no event carries semantic text.
 */
export function projectSessionEvents(events: readonly SessionEvent[]): string {
  const parts: string[] = []
  for (const event of events) {
    const text = eventText(event).trim()
    if (text === '') continue
    parts.push(`## ${event.type}\n${text}`)
  }
  return parts.join('\n\n')
}
