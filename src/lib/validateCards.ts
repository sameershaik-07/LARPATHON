// Shared card-deck validation used by both `api/ai.ts` and the client deck loader.
// Pure functions, no browser or Node APIs.

import {
  isAppName,
  isPriority,
  isTone,
  type CardBase,
} from '../game/state'

export const LIMITS = {
  sender: 32,
  text: 90,
  id: 40,
  count: 24,
} as const

/** Strip control chars, collapse whitespace, trim and cap length. */
export function sanitizeText(value: string, max: number): string {
  return value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
}

function sanitizeId(value: string): string {
  return sanitizeText(value, LIMITS.id).replace(/[^a-zA-Z0-9_-]/g, '')
}

/**
 * Validate an AI/fallback payload (array or `{ cards: [...] }`).
 * Throws on any malformed item so callers fall back to the local deck as a whole.
 */
export function validateCards(raw: unknown, max: number, idPrefix = 'ai'): CardBase[] {
  const list: unknown[] | null = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { cards?: unknown }).cards)
      ? ((raw as { cards: unknown[] }).cards)
      : null
  if (!list) throw new Error('cards array missing')

  const limit = Math.min(Math.max(1, Math.floor(max)), LIMITS.count)
  const out: CardBase[] = []
  const usedIds = new Set<string>()
  for (let i = 0; i < list.length && out.length < limit; i += 1) {
    const item = list[i]
    if (!item || typeof item !== 'object') throw new Error('card is not an object')
    const o = item as Record<string, unknown>
    if (!isAppName(o.app)) throw new Error('card app not allowed')
    if (!isPriority(o.priority)) throw new Error('card priority invalid')
    if (!isTone(o.tone)) throw new Error('card tone invalid')
    if (typeof o.sender !== 'string' || typeof o.text !== 'string') {
      throw new Error('card sender/text missing')
    }
    const sender = sanitizeText(o.sender, LIMITS.sender)
    const text = sanitizeText(o.text, LIMITS.text)
    if (!sender || !text) throw new Error('card sender/text empty')
    let id = (typeof o.id === 'string' && sanitizeId(o.id)) || `${idPrefix}-${i + 1}`
    if (usedIds.has(id)) {
      let n = 2
      while (usedIds.has(`${id}-${n}`)) n += 1
      id = `${id}-${n}`
    }
    usedIds.add(id)
    out.push({
      id,
      app: o.app,
      sender,
      text,
      priority: o.priority,
      tone: o.tone,
    })
  }
  if (out.length === 0) throw new Error('no valid cards')
  return out
}
