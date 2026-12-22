// api/ai.ts — the ONLY server-side file. Vercel exposes it at GET /api/ai.
//
// SELF-CONTAINED ON PURPOSE: Vercel transpiles this file alone and does NOT bundle
// relative imports from src/ (imports like ../src/data/localFallback crash at runtime
// with ERR_MODULE_NOT_FOUND). Keep the deck + validation inline here; api/ai.test.ts
// asserts the deck stays identical to src/data/localFallback.ts.
//
// The AI key lives only in Vercel Environment Variables; every failure path returns
// HTTP 200 with the local fallback deck so the game can never freeze on judging day.

const APP_NAMES = [
  'WhatsApp',
  'Discord',
  'Instagram',
  'Gmail',
  'GitHub',
  'Calendar',
  'Slack',
  'LinkedIn',
] as const
type AppName = (typeof APP_NAMES)[number]
const PRIORITIES = ['must-handle', 'can-ignore'] as const
type Priority = (typeof PRIORITIES)[number]
const TONES = ['urgent', 'work', 'social', 'noise'] as const
type Tone = (typeof TONES)[number]

interface CardBase {
  id: string
  app: AppName
  sender: string
  text: string
  priority: Priority
  tone: Tone
}

interface DeckResponse {
  cards: CardBase[]
  source: 'ai' | 'fallback'
  generatedAt: number
}

const LIMITS = { sender: 32, text: 90, id: 40, count: 24 } as const

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions'
const GEMINI_MODEL = process.env.GEMINI_MODEL ?? 'gemini-helium'
const GEMINI_API_REVISION = '2026-05-20'

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions'
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL ?? 'google/gemini-2.5-flash'

const AI_TIMEOUT_MS = 4000
const DEFAULT_COUNT = 24

const LOCAL_DECK: CardBase[] = [
    {
      id: 'loc-01',
      app: 'WhatsApp',
      sender: 'Project group',
      text: 'bro final deck send panni vitru, review 10 min la',
      priority: 'must-handle',
      tone: 'urgent',
    },
    {
      id: 'loc-02',
      app: 'Instagram',
      sender: 'Reels',
      text: '3 people you may know just posted a reel',
      priority: 'can-ignore',
      tone: 'noise',
    },
    {
      id: 'loc-03',
      app: 'GitHub',
      sender: 'PR #42',
      text: 'review requested on fix/auth-refresh',
      priority: 'must-handle',
      tone: 'work',
    },
    {
      id: 'loc-04',
      app: 'Discord',
      sender: '#general',
      text: 'someone mentioned @everyone in study-room',
      priority: 'can-ignore',
      tone: 'social',
    },
    {
      id: 'loc-05',
      app: 'Gmail',
      sender: 'Hackathon desk',
      text: 'submission portal closes at 6 PM, confirm entry',
      priority: 'must-handle',
      tone: 'urgent',
    },
    {
      id: 'loc-06',
      app: 'WhatsApp',
      sender: 'Amma',
      text: 'call me when you get 2 min, nothing urgent',
      priority: 'can-ignore',
      tone: 'social',
    },
    {
      id: 'loc-07',
      app: 'Calendar',
      sender: 'Timetable',
      text: 'Lab viva moved to 4:30 PM today',
      priority: 'must-handle',
      tone: 'urgent',
    },
    {
      id: 'loc-08',
      app: 'LinkedIn',
      sender: 'Recruiter',
      text: 'your application was viewed by 4 recruiters',
      priority: 'can-ignore',
      tone: 'noise',
    },
    {
      id: 'loc-09',
      app: 'Slack',
      sender: '#project-ship',
      text: 'can you drop the API contract before standup?',
      priority: 'must-handle',
      tone: 'work',
    },
    {
      id: 'loc-10',
      app: 'Gmail',
      sender: 'Food app',
      text: '50% off on your next order, only today!',
      priority: 'can-ignore',
      tone: 'noise',
    },
    {
      id: 'loc-11',
      app: 'Discord',
      sender: 'Teammate',
      text: 'merge conflict in main, need your call',
      priority: 'must-handle',
      tone: 'work',
    },
    {
      id: 'loc-12',
      app: 'Instagram',
      sender: 'Messages',
      text: '2 unseen story replies from classmates',
      priority: 'can-ignore',
      tone: 'social',
    },
    {
      id: 'loc-13',
      app: 'GitHub',
      sender: 'Actions',
      text: 'deploy preview failed on your last push',
      priority: 'must-handle',
      tone: 'work',
    },
    {
      id: 'loc-14',
      app: 'WhatsApp',
      sender: 'Class group',
      text: 'prof shared the updated exam syllabus PDF',
      priority: 'must-handle',
      tone: 'urgent',
    },
    {
      id: 'loc-15',
      app: 'Instagram',
      sender: 'Explore',
      text: 'new reel from a creator you follow',
      priority: 'can-ignore',
      tone: 'noise',
    },
    {
      id: 'loc-16',
      app: 'Gmail',
      sender: 'GitHub',
      text: 'new sign-in from a Linux device, was this you?',
      priority: 'must-handle',
      tone: 'urgent',
    },
    {
      id: 'loc-17',
      app: 'WhatsApp',
      sender: 'Delivery',
      text: 'your parcel is at the gate, collect in 10 min',
      priority: 'must-handle',
      tone: 'urgent',
    },
    {
      id: 'loc-18',
      app: 'Calendar',
      sender: 'Reminder',
      text: 'standup starts in 15 minutes',
      priority: 'can-ignore',
      tone: 'noise',
    },
    {
      id: 'loc-19',
      app: 'Slack',
      sender: '#random',
      text: 'someone shared a meme in the channel',
      priority: 'can-ignore',
      tone: 'noise',
    },
    {
      id: 'loc-20',
      app: 'GitHub',
      sender: 'Issue #17',
      text: 'mentor asked for the demo link in the thread',
      priority: 'must-handle',
      tone: 'work',
    },
    {
      id: 'loc-21',
      app: 'LinkedIn',
      sender: 'Feed',
      text: 'your connection liked a post about placements',
      priority: 'can-ignore',
      tone: 'noise',
    },
    {
      id: 'loc-22',
      app: 'Discord',
      sender: 'Friend',
      text: 'coming to the canteen? 5 min',
      priority: 'can-ignore',
      tone: 'social',
    },
    {
      id: 'loc-23',
      app: 'Gmail',
      sender: 'Newsletter',
      text: 'weekly digest: 12 stories picked for you',
      priority: 'can-ignore',
      tone: 'noise',
    },
    {
      id: 'loc-24',
      app: 'WhatsApp',
      sender: 'Unknown number',
      text: 'congrats! you won a free laptop, click here',
      priority: 'can-ignore',
      tone: 'noise',
    },
    {
      id: 'loc-25',
      app: 'GitHub',
      sender: 'Dependabot',
      text: '1 high severity vulnerability in a dependency',
      priority: 'must-handle',
      tone: 'work',
    },
    {
      id: 'loc-26',
      app: 'Instagram',
      sender: 'Suggested',
      text: 'a friend started a live video',
      priority: 'can-ignore',
      tone: 'social',
    },
    {
      id: 'loc-27',
      app: 'Slack',
      sender: '#project-ship',
      text: 'demo rehearsal moved up by 30 minutes',
      priority: 'must-handle',
      tone: 'urgent',
    },
    {
      id: 'loc-28',
      app: 'Gmail',
      sender: 'Placement cell',
      text: 'confirm your attendance for the campus drive',
      priority: 'must-handle',
      tone: 'urgent',
    },
    {
      id: 'loc-29',
      app: 'Calendar',
      sender: 'Events',
      text: 'birthday of a contact you barely know',
      priority: 'can-ignore',
      tone: 'noise',
    },
    {
      id: 'loc-30',
      app: 'WhatsApp',
      sender: 'Roommate',
      text: 'brought snacks, come to the room',
      priority: 'can-ignore',
      tone: 'social',
    },
    {
      id: 'loc-31',
      app: 'Discord',
      sender: '#memes',
      text: '23 new messages in #memes',
      priority: 'can-ignore',
      tone: 'noise',
    },
    {
      id: 'loc-32',
      app: 'LinkedIn',
      sender: 'Jobs',
      text: '10 new jobs match your profile',
      priority: 'can-ignore',
      tone: 'noise',
    },
    {
      id: 'loc-33',
      app: 'Gmail',
      sender: 'Bank',
      text: 'monthly statement is ready to download',
      priority: 'can-ignore',
      tone: 'noise',
    },
    {
      id: 'loc-34',
      app: 'WhatsApp',
      sender: 'Cab group',
      text: 'your ride is 2 minutes away',
      priority: 'can-ignore',
      tone: 'social',
    },
    {
      id: 'loc-35',
      app: 'Instagram',
      sender: 'Notifications',
      text: 'someone liked your comment from last week',
      priority: 'can-ignore',
      tone: 'noise',
    },
    {
      id: 'loc-36',
      app: 'Slack',
      sender: '#random',
      text: 'office lunch poll, vote for biryani',
      priority: 'can-ignore',
      tone: 'noise',
    },
    {
      id: 'loc-37',
      app: 'GitHub',
      sender: 'Mentor',
      text: 'left two review comments on your canvas loop',
      priority: 'can-ignore',
      tone: 'work',
    },
    {
      id: 'loc-38',
      app: 'Gmail',
      sender: 'Music app',
      text: 'your monthly playlist is ready to play',
      priority: 'can-ignore',
      tone: 'noise',
    },
    {
      id: 'loc-39',
      app: 'Discord',
      sender: 'Bot',
      text: 'server booster perks are live',
      priority: 'can-ignore',
      tone: 'noise',
    },
    {
      id: 'loc-40',
      app: 'WhatsApp',
      sender: 'Society group',
      text: 'water supply off 2 to 4 PM for tank cleaning',
      priority: 'can-ignore',
      tone: 'noise',
    },
  ]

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

// ---- validation (mirror of src/lib/validateCards.ts; guarded by api/ai.test.ts) ----

function sanitizeText(value: string, max: number): string {
  return value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
}

function isAppName(value: unknown): value is AppName {
  return typeof value === 'string' && (APP_NAMES as readonly string[]).includes(value)
}

function isPriority(value: unknown): value is Priority {
  return typeof value === 'string' && (PRIORITIES as readonly string[]).includes(value)
}

function isTone(value: unknown): value is Tone {
  return typeof value === 'string' && (TONES as readonly string[]).includes(value)
}

/**
 * Validate an AI/fallback payload (array or `{ cards: [...] }`).
 * Throws on any malformed item so the caller falls back to the local deck as a whole.
 */
function validateCards(raw: unknown, max: number, idPrefix = 'ai'): CardBase[] {
  const list: unknown[] | null = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { cards?: unknown }).cards)
      ? (raw as { cards: unknown[] }).cards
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
    const rawId = typeof o.id === 'string' ? sanitizeText(o.id, LIMITS.id).replace(/[^a-zA-Z0-9_-]/g, '') : ''
    let id = rawId || `${idPrefix}-${i + 1}`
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

// ---- AI providers ----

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

function buildInboxPrompt(lines: string[], count: number): string {
  return [
    'Rewrite the following real notification snippets into safe, fictional arcade game cards.',
    'Anonymize all people and organizations. Do not include links, phone numbers, or personal data.',
    'Return ONLY a JSON object matching the provided schema.',
    `Produce exactly ${count} cards (one per snippet where possible).`,
    'Snippets:',
    ...lines.map((line, i) => `${i + 1}. ${line}`),
  ].join('\n')
}

async function callGemini(key: string, prompt: string): Promise<unknown> {
  const response = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-goog-api-key': key,
      'Api-Revision': GEMINI_API_REVISION,
    },
    body: JSON.stringify({
      model: GEMINI_MODEL,
      input: prompt,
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

async function callOpenRouter(key: string, prompt: string): Promise<unknown> {
  const response = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${key}`,
      'X-Title': 'TABSTORM',
    },
    body: JSON.stringify({
      model: OPENROUTER_MODEL,
      messages: [{ role: 'user', content: prompt }],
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
    const url = new URL(request.url)
    const count = clampCount(url.searchParams.get('count'))
    let inboxLines: string[] | null = null
    if (request.method === 'POST') {
      try {
        const body = (await request.json()) as { inbox?: unknown; count?: unknown }
        if (Array.isArray(body.inbox)) {
          inboxLines = body.inbox.filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 90)).slice(0, 24)
        }
        if (typeof body.count === 'number') {
          // allow override
        }
      } catch {
        return jsonResponse(fallback(count))
      }
    } else if (request.method !== 'GET') {
      return jsonResponse(fallback(count))
    }
    const inboxCount = inboxLines && inboxLines.length > 0 ? inboxLines.length : count
    const finalCount = clampCount(String(inboxCount))
    try {
      const geminiKey = process.env.GEMINI_API_KEY
      const openRouterKey = process.env.OPENROUTER_API_KEY
      let raw: unknown = null
      const prompt = inboxLines && inboxLines.length > 0
        ? buildInboxPrompt(inboxLines, finalCount)
        : buildPrompt(finalCount)
      if (geminiKey) raw = await callGemini(geminiKey, prompt)
      else if (openRouterKey) raw = await callOpenRouter(openRouterKey, prompt)
      if (raw === null) return jsonResponse(fallback(finalCount))
      const cards = validateCards(raw, finalCount, `ai-${Date.now().toString(36)}`)
      return jsonResponse({ cards, source: 'ai', generatedAt: Date.now() })
    } catch {
      return jsonResponse(fallback(finalCount))
    }
  },
}
