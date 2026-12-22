import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import handler from './ai'
import { LOCAL_DECK } from '../src/data/localFallback'
import type { DeckResponse } from '../src/game/state'

const originalGemini = process.env.GEMINI_API_KEY
const originalOpenRouter = process.env.OPENROUTER_API_KEY

function request(query = '', init?: RequestInit): Request {
  return new Request(`http://localhost/api/ai${query}`, init)
}

async function call(query = '', init?: RequestInit): Promise<DeckResponse> {
  const res = await handler.fetch(request(query, init))
  expect(res.status).toBe(200)
  expect(res.headers.get('cache-control')).toBe('no-store')
  return (await res.json()) as DeckResponse
}

function geminiReply(payload: unknown): Response {
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload)
  return new Response(
    JSON.stringify({
      id: 'test-interaction',
      status: 'completed',
      steps: [
        { type: 'thought', signature: 'x' },
        { type: 'model_output', content: [{ type: 'text', text }] },
      ],
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  )
}

const GOOD_CARDS = {
  cards: [
    {
      app: 'GitHub',
      sender: '  Teammate\u0007 ',
      text: 'a'.repeat(120),
      priority: 'must-handle',
      tone: 'work',
    },
    { app: 'Discord', sender: 'server', text: 'new meme', priority: 'can-ignore', tone: 'noise' },
  ],
}

beforeEach(() => {
  delete process.env.GEMINI_API_KEY
  delete process.env.OPENROUTER_API_KEY
})

afterEach(() => {
  vi.unstubAllGlobals()
  if (originalGemini === undefined) delete process.env.GEMINI_API_KEY
  else process.env.GEMINI_API_KEY = originalGemini
  if (originalOpenRouter === undefined) delete process.env.OPENROUTER_API_KEY
  else process.env.OPENROUTER_API_KEY = originalOpenRouter
})

describe('GET /api/ai — fallback paths', () => {
  it('inline fallback deck stays identical to src/data/localFallback.ts', async () => {
    const body = await call('?count=24')
    expect(body.cards).toEqual(LOCAL_DECK.slice(0, 24))
  })

  it('returns the local deck with 200 when no key is configured', async () => {
    const body = await call('?count=4')
    expect(body.source).toBe('fallback')
    expect(body.cards).toHaveLength(4)
    expect(body.cards[0]?.id).toBe(LOCAL_DECK[0]?.id)
    expect(typeof body.generatedAt).toBe('number')
  })

  it('clamps count: 99 -> 24, abc -> 24, 0 -> 24', async () => {
    expect((await call('?count=99')).cards).toHaveLength(24)
    expect((await call('?count=abc')).cards).toHaveLength(24)
    expect((await call('?count=0')).cards).toHaveLength(24)
    expect((await call()).cards).toHaveLength(24)
  })

  it('returns 200 + fallback for non-GET methods', async () => {
    const body = await call('', { method: 'POST' })
    expect(body.source).toBe('fallback')
    expect(body.cards).toHaveLength(24)
  })

  it('falls back when the provider returns 429', async () => {
    process.env.GEMINI_API_KEY = 'test-key'
    vi.stubGlobal('fetch', vi.fn(async () => new Response('rate limited', { status: 429 })))
    const body = await call('?count=5')
    expect(body.source).toBe('fallback')
    expect(body.cards).toHaveLength(5)
  })

  it('falls back when the provider fetch throws (timeout/network)', async () => {
    process.env.GEMINI_API_KEY = 'test-key'
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new DOMException('The operation was aborted due to timeout', 'TimeoutError')
      }),
    )
    const body = await call('?count=3')
    expect(body.source).toBe('fallback')
    expect(body.cards).toHaveLength(3)
  })

  it('falls back on malformed model JSON and disallowed apps', async () => {
    process.env.GEMINI_API_KEY = 'test-key'
    vi.stubGlobal('fetch', vi.fn(async () => geminiReply('not json at all')))
    expect((await call('?count=2')).source).toBe('fallback')

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        geminiReply({
          cards: [{ app: 'TikTok', sender: 'x', text: 'y', priority: 'can-ignore', tone: 'noise' }],
        }),
      ),
    )
    expect((await call('?count=2')).source).toBe('fallback')
  })
})

describe('GET /api/ai — Gemini Interactions API path', () => {
  it('calls the Interactions API with the right shape and sanitizes cards', async () => {
    process.env.GEMINI_API_KEY = 'test-key'
    const fetchMock = vi.fn(async () => geminiReply(`\`\`\`json\n${JSON.stringify(GOOD_CARDS)}\n\`\`\``))
    vi.stubGlobal('fetch', fetchMock)

    const body = await call('?count=2')
    expect(body.source).toBe('ai')
    expect(body.cards).toHaveLength(2)
    expect(body.cards[0]?.app).toBe('GitHub')
    expect(body.cards[0]?.sender).toBe('Teammate')
    expect(body.cards[0]?.text).toHaveLength(90)
    expect(body.cards[0]?.id.startsWith('ai-')).toBe(true)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/interactions')
    expect(init.method).toBe('POST')
    const headers = init.headers as Record<string, string>
    expect(headers['x-goog-api-key']).toBe('test-key')
    expect(headers['Api-Revision']).toBe('2026-05-20')
    const sent = JSON.parse(String(init.body)) as {
      model: string
      store: boolean
      response_format: { type: string; mime_type: string; schema: unknown }
    }
    expect(sent.model).toBe('gemini-helium')
    expect(sent.store).toBe(false)
    expect(sent.response_format.mime_type).toBe('application/json')
    expect(sent.response_format.type).toBe('text')
    expect(sent.response_format.schema).toBeTruthy()
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })

  it('caps AI cards at the requested count', async () => {
    process.env.GEMINI_API_KEY = 'test-key'
    vi.stubGlobal('fetch', vi.fn(async () => geminiReply(GOOD_CARDS)))
    expect((await call('?count=1')).cards).toHaveLength(1)
    expect((await call('?count=2')).cards).toHaveLength(2)
  })

  it('dedupes duplicate card ids from the provider', async () => {
    process.env.GEMINI_API_KEY = 'test-key'
    const dup = {
      cards: [
        { ...GOOD_CARDS.cards[0], id: 'same' },
        { ...GOOD_CARDS.cards[1], id: 'same' },
      ],
    }
    vi.stubGlobal('fetch', vi.fn(async () => geminiReply(dup)))
    const body = await call('?count=2')
    expect(body.source).toBe('ai')
    expect(body.cards.map((c) => c.id)).toEqual(['same', 'same-2'])
  })
})

describe('GET /api/ai — OpenRouter path', () => {
  it('uses OpenRouter when only OPENROUTER_API_KEY is set', async () => {
    process.env.OPENROUTER_API_KEY = 'or-key'
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ choices: [{ message: { content: JSON.stringify(GOOD_CARDS) } }] }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    )
    vi.stubGlobal('fetch', fetchMock)
    const body = await call('?count=2')
    expect(body.source).toBe('ai')
    expect(body.cards).toHaveLength(2)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions')
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer or-key')
  })
})
