// Crash-proof deck loader: starts on LOCAL_DECK, refreshes card text from /api/ai once
// in the background per round. Never awaited by gameplay; any failure keeps local cards.

import { LOCAL_DECK } from '../data/localFallback'
import type { CardBase, DeckSource } from '../game/state'
import { validateCards } from './validateCards'

let activeDeck: CardBase[] = LOCAL_DECK
let source: DeckSource = 'fallback'
let inFlight = false
let attempted = false

export function currentDeck(): CardBase[] {
  return activeDeck
}

export function currentSource(): DeckSource {
  return source
}

function isValidResponse(raw: unknown): raw is { cards: unknown; source: DeckSource } {
  if (!raw || typeof raw !== 'object') return false
  const r = raw as Record<string, unknown>
  return Array.isArray(r.cards) && (r.source === 'ai' || r.source === 'fallback')
}

/**
 * Fire-and-forget AI deck refresh. At most one attempt per round; once AI cards are
 * active (or an attempt already ran) this is a no-op. Calls onAi with validated cards
 * only when the server reports source:"ai".
 */
export function loadDeck(onAi: (cards: CardBase[]) => void): void {
  if (attempted || inFlight || source === 'ai') return
  attempted = true
  inFlight = true
  void (async () => {
    try {
      const response = await fetch('/api/ai?count=24', {
        signal: AbortSignal.timeout(5000),
        headers: { accept: 'application/json' },
      })
      if (!response.ok) return
      const body: unknown = await response.json()
      if (!isValidResponse(body) || body.source !== 'ai') return
      const cards = validateCards(body.cards, 24, 'ai')
      activeDeck = cards
      source = 'ai'
      onAi(cards)
    } catch {
      // offline, timeout, 404 under `vite dev`, malformed JSON — keep the local deck
    } finally {
      inFlight = false
    }
  })()
}

let inboxInFlight = false

export function rewriteInbox(lines: string[], onAi: (cards: CardBase[]) => void): void {
  if (inboxInFlight || lines.length === 0) return
  inboxInFlight = true
  void (async () => {
    try {
      const response = await fetch('/api/ai?count=' + lines.length, {
        method: 'POST',
        signal: AbortSignal.timeout(5000),
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ inbox: lines }),
      })
      if (!response.ok) return
      const body: unknown = await response.json()
      if (!isValidResponse(body) || body.source !== 'ai') return
      const cards = validateCards(body.cards, lines.length, 'inbox')
      onAi(cards)
    } catch {
      // keep local heuristic deck
    } finally {
      inboxInFlight = false
    }
  })()
}
export function resetDeckForTests(): void {
  activeDeck = LOCAL_DECK
  source = 'fallback'
  inFlight = false
  attempted = false
}

/** Allow starting the next round to try the AI endpoint once more after a failed round. */
export function beginRound(): void {
  if (source !== 'ai') attempted = false
}
