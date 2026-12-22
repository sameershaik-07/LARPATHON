// api/ai.ts — the ONLY server-side file. Vercel exposes it at GET /api/ai.
// The AI key lives only in Vercel Environment Variables; every failure path returns
// HTTP 200 with the local fallback deck so the game can never freeze on judging day.

import { LOCAL_DECK } from '../src/data/localFallback'
import {
  APP_NAMES,
  PRIORITIES,
  TONES,
  type CardBase,
  type DeckResponse,
} from '../src/game/state'
import { LIMITS, validateCards } from '../src/lib/validateCards'

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions'
const GEMINI_MODEL = process.env.GEMINI_MODEL ?? 'gemini-helium'
const GEMINI_API_REVISION = '2026-05-20'

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions'
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL ?? 'google/gemini-2.5-flash'

const AI_TIMEOUT_MS = 4000
const DEFAULT_COUNT = 24

const CARD_SCHEMA = {
  type: 'object',
  properties: {
    cards: {
      type: 'array',
      minItems: 1,
      maxItems: LIMITS.count,
      items: {
        type: 'object',
        properties: {
          app: { type: 'string', enum: [...APP_NAMES] },
          sender: { type: 'string' },
          text: { type: 'string' },
          priority: { type: 'string', enum: [...PRIORITIES] },
          tone: { type: 'string', enum: [...TONES] },
        },
        required: ['app', 'sender', 'text', 'priority', 'tone'],
        additionalProperties: false,
      },
    },
  },
  required: ['cards'],
  additionalProperties: false,
} as const

function clampCount(raw: string | null): number {
  if (raw === null || raw.trim() === '') return DEFAULT_COUNT
  const parsed = Number.parseInt(raw, 10)
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_COUNT
  return Math.min(LIMITS.count, parsed)
}

function fallback(count: number): DeckResponse {
  const cards: CardBase[] = LOCAL_DECK.slice(0, count).map((card) => ({ ...card }))
  return { cards, source: 'fallback', generatedAt: Date.now() }
}

function buildPrompt(count: number): string {
  return [
    'You write short, fictional notification messages for a browser arcade game called TABSTORM.',
    'The player is a student developer trying to finish one focused task before a deadline while pings flood in.',
    'Return ONLY a JSON object matching the provided schema: {"cards":[{"app","sender","text","priority","tone"}]}',
    `with exactly ${count} cards.`,
    `- app: one of ${APP_NAMES.join(', ')}; spread the cards across all apps.`,
    '- sender: short fictional name, group, or label (max 32 characters); never a real person.',
    '- text: one short notification line (max 90 characters); no links, no HTML, no emoji spam, no real personal data.',
    '- priority: "must-handle" when ignoring it has a real consequence (deadline, meeting, broken build, security alert, direct question from a teammate); "can-ignore" for promos, memes, social updates and noise.',
    '- tone: "urgent" | "work" | "social" | "noise", matching the card.',
    '- Make about 35% of the cards "must-handle".',
    '- Keep every card safe for a college hackathon demo.',
  ].join('\n')
}

function parseJsonLoose(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    // fall through to substring extraction
  }
  const objStart = cleaned.indexOf('{')
  const arrStart = cleaned.indexOf('[')
  const starts = [objStart, arrStart].filter((i) => i >= 0)
  if (starts.length === 0) throw new Error('no json in model output')
  const start = Math.min(...starts)
  const end = cleaned.lastIndexOf(cleaned[start] === '{' ? '}' : ']')
  if (end <= start) throw new Error('unterminated json in model output')
  return JSON.parse(cleaned.slice(start, end + 1))
}

/** Concatenate text blocks from Interactions API `model_output` steps. */
function interactionText(body: unknown): string {
  if (!body || typeof body !== 'object') return ''
  const b = body as { steps?: unknown; output_text?: unknown }
  let out = ''
  if (Array.isArray(b.steps)) {
    for (const step of b.steps) {
      if (!step || typeof step !== 'object') continue
      const s = step as { type?: unknown; content?: unknown }
      if (s.type !== 'model_output' || !Array.isArray(s.content)) continue
      for (const block of s.content) {
        if (!block || typeof block !== 'object') continue
        const c = block as { type?: unknown; text?: unknown }
        if (c.type === 'text' && typeof c.text === 'string') out += c.text
      }
    }
  }
  if (!out && typeof b.output_text === 'string') out = b.output_text
  return out
}

async function callGemini(key: string, count: number): Promise<unknown> {
  const response = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-goog-api-key': key,
      'Api-Revision': GEMINI_API_REVISION,
    },
    body: JSON.stringify({
      model: GEMINI_MODEL,
      input: buildPrompt(count),
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: CARD_SCHEMA,
      },
    }),
    signal: AbortSignal.timeout(AI_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`gemini status ${response.status}`)
  const text = interactionText(await response.json())
  if (!text) throw new Error('gemini returned no text')
  return parseJsonLoose(text)
}

async function callOpenRouter(key: string, count: number): Promise<unknown> {
  const response = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${key}`,
      'X-Title': 'TABSTORM',
    },
    body: JSON.stringify({
      model: OPENROUTER_MODEL,
      messages: [{ role: 'user', content: buildPrompt(count) }],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'tabstorm_cards', strict: true, schema: CARD_SCHEMA },
      },
    }),
    signal: AbortSignal.timeout(AI_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`openrouter status ${response.status}`)
  const body = (await response.json()) as {
    choices?: Array<{ message?: { content?: unknown } }>
  }
  const content = body.choices?.[0]?.message?.content
  if (typeof content !== 'string' || content.trim() === '') {
    throw new Error('openrouter returned no content')
  }
  return parseJsonLoose(content)
}

function jsonResponse(data: DeckResponse): Response {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

export default {
  async fetch(request: Request): Promise<Response> {
    const count = clampCount(new URL(request.url).searchParams.get('count'))
    if (request.method !== 'GET') return jsonResponse(fallback(count))
    try {
      const geminiKey = process.env.GEMINI_API_KEY
      const openRouterKey = process.env.OPENROUTER_API_KEY
      let raw: unknown = null
      if (geminiKey) raw = await callGemini(geminiKey, count)
      else if (openRouterKey) raw = await callOpenRouter(openRouterKey, count)
      if (raw === null) return jsonResponse(fallback(count))
      const cards = validateCards(raw, count, `ai-${Date.now().toString(36)}`)
      return jsonResponse({ cards, source: 'ai', generatedAt: Date.now() })
    } catch {
      return jsonResponse(fallback(count))
    }
  },
}
