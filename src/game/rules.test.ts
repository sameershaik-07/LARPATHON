import { describe, expect, it } from 'vitest'
import {
  activateShield,
  computeScore,
  cycleActiveCard,
  getActiveCard,
  multiplier,
  resolve,
  snapshot,
  step,
  streakMult,
} from './rules'
import {
  DEFER_DELAY,
  DO_NOW_LOCK,
  FOCUS_MAX,
  ROUND_SECONDS,
  initialState,
  type Card,
  type CardBase,
  type GameState,
  type Priority,
} from './state'

const DECK: CardBase[] = [
  { id: 'n1', app: 'Discord', sender: 'server', text: 'new meme', priority: 'can-ignore', tone: 'noise' },
  { id: 'w1', app: 'GitHub', sender: 'team', text: 'review please', priority: 'must-handle', tone: 'work' },
]

function mk(overrides: Partial<GameState> = {}): GameState {
  return { ...initialState(DECK, 'fallback'), ...overrides }
}

function card(overrides: Partial<Card> & { priority: Priority }): Card {
  return {
    id: 'c1',
    app: overrides.priority === 'must-handle' ? 'GitHub' : 'Discord',
    sender: 'sender',
    text: 'a notification',
    tone: overrides.priority === 'must-handle' ? 'work' : 'noise',
    lane: 0,
    y: 100,
    speed: 100,
    isDebt: false,
    ...overrides,
  }
}

/** Step helper that keeps regular spawns out of the way. */
function quiet(overrides: Partial<GameState> = {}): GameState {
  return mk({ deck: [], spawnTimer: 30, ...overrides })
}

describe('multiplier & streakMult', () => {
  it('multiplier follows 1 + combo/10 capped at 3', () => {
    expect(multiplier(0)).toBe(1)
    expect(multiplier(5)).toBeCloseTo(1.5)
    expect(multiplier(10)).toBeCloseTo(2)
    expect(multiplier(20)).toBe(3)
    expect(multiplier(50)).toBe(3)
    expect(multiplier(-3)).toBe(1)
  })

  it('streakMult rewards combos of 5 and 10', () => {
    expect(streakMult(0)).toBe(1)
    expect(streakMult(4)).toBe(1)
    expect(streakMult(5)).toBe(1.25)
    expect(streakMult(9)).toBe(1.25)
    expect(streakMult(10)).toBe(1.5)
    expect(streakMult(40)).toBe(1.5)
  })
})

describe('resolve — Dismiss', () => {
  it('dismissing a can-ignore card gains focus, points and combo', () => {
    const state = mk({ focus: 50, cards: [card({ priority: 'can-ignore' })] })
    const { state: next, event, events } = resolve(state, 'dismiss')
    expect(event).toMatchObject({ kind: 'dismiss-ok', points: 10, focusDelta: 2, lane: 0 })
    expect(next.focus).toBe(52)
    expect(next.triagePoints).toBe(10)
    expect(next.combo).toBe(1)
    expect(next.bestStreak).toBe(1)
    expect(next.cards).toHaveLength(0)
    expect(events).toHaveLength(0)
    // 10 + floor(0)*20 + 1*15 + floor(0)*10 - 0
    expect(next.score).toBe(25)
  })

  it('dismiss points use the combo multiplier before the increment', () => {
    const state = mk({ combo: 5, cards: [card({ priority: 'can-ignore' })] })
    const { event } = resolve(state, 'dismiss')
    expect(event?.points).toBe(15)
    expect(event?.kind).toBe('dismiss-ok')
  })

  it('dismissing a must-handle card costs focus, counts a miss and resets combo', () => {
    const state = mk({ focus: 50, combo: 4, bestStreak: 4, cards: [card({ priority: 'must-handle' })] })
    const { state: next, event } = resolve(state, 'dismiss')
    expect(event).toMatchObject({ kind: 'dismiss-miss', points: 0, focusDelta: -12 })
    expect(next.focus).toBe(38)
    expect(next.missed).toBe(1)
    expect(next.combo).toBe(0)
    expect(next.bestStreak).toBe(4)
    expect(next.triagePoints).toBe(0)
  })

  it('focus clamps at 100', () => {
    const state = mk({ focus: FOCUS_MAX, cards: [card({ priority: 'can-ignore' })] })
    const { state: next } = resolve(state, 'dismiss')
    expect(next.focus).toBe(FOCUS_MAX)
  })
})

describe('resolve — Do Now', () => {
  it('Do Now on must-handle spends focus, scores, bumps combo and locks progress for 1.2 s', () => {
    const state = mk({ focus: 50, elapsed: 10, cards: [card({ priority: 'must-handle' })] })
    const { state: next, event } = resolve(state, 'do-now')
    expect(event).toMatchObject({ kind: 'do-now', points: 25, focusDelta: -12 })
    expect(next.focus).toBe(38)
    expect(next.triagePoints).toBe(25)
    expect(next.combo).toBe(1)
    expect(next.handled).toBe(1)
    expect(next.pendingDoNowUntil).toBeCloseTo(10 + DO_NOW_LOCK)
  })

  it('Do Now on can-ignore wastes 16 focus, scores nothing and resets combo', () => {
    const state = mk({ focus: 50, combo: 3, cards: [card({ priority: 'can-ignore' })] })
    const { state: next, event } = resolve(state, 'do-now')
    expect(event).toMatchObject({ kind: 'do-now-waste', points: 0, focusDelta: -16 })
    expect(next.focus).toBe(34)
    expect(next.triagePoints).toBe(0)
    expect(next.combo).toBe(0)
    expect(next.handled).toBe(0)
    expect(next.pendingDoNowUntil).toBeCloseTo(DO_NOW_LOCK)
  })

  it('drops to zero focus -> burnout with an over event', () => {
    const state = mk({ focus: 5, cards: [card({ priority: 'must-handle' })] })
    const { state: next, events } = resolve(state, 'do-now')
    expect(next.focus).toBe(0)
    expect(next.phase).toBe('over')
    expect(next.outcome).toBe('burnout')
    expect(events).toEqual([{ type: 'over', outcome: 'burnout' }])
  })
})

describe('resolve — Defer & Snooze Debt', () => {
  it('deferring moves the card into debt with reentry after 8 s and +5 points', () => {
    const state = mk({ elapsed: 12, combo: 2, cards: [card({ priority: 'must-handle' })] })
    const { state: next, event } = resolve(state, 'defer')
    expect(event).toMatchObject({ kind: 'defer', points: 5, focusDelta: 0 })
    expect(next.triagePoints).toBe(5)
    expect(next.combo).toBe(2)
    expect(next.cards).toHaveLength(0)
    expect(next.debt).toHaveLength(1)
    expect(next.debt[0]).toMatchObject({ isDebt: true, priority: 'must-handle' })
    expect(next.debt[0]?.reenterAt).toBeCloseTo(12 + DEFER_DELAY)
  })

  it('re-deferring a debt card is forbidden and auto-resolves as Do Now', () => {
    const debtCard = card({ id: 'd1', priority: 'must-handle', isDebt: true })
    const state = mk({ focus: 50, cards: [debtCard] })
    const { state: next, event } = resolve(state, 'defer')
    expect(event).toMatchObject({ kind: 'do-now', points: 25, focusDelta: -12 })
    expect(next.focus).toBe(38)
    expect(next.handled).toBe(1)
    expect(next.debt).toHaveLength(0)
  })

  it('reaching DEBT_LIMIT emits a debt-overflow alarm', () => {
    const debt = Array.from({ length: 5 }, (_, i) =>
      card({ id: `d${i}`, priority: 'can-ignore', isDebt: true, reenterAt: 99 }),
    )
    const state = mk({ debt, cards: [card({ priority: 'can-ignore' })] })
    const { state: next, events } = resolve(state, 'defer')
    expect(next.debt).toHaveLength(6)
    expect(events).toContainEqual({ type: 'debt-overflow' })
  })
})

describe('resolve — targeting & guards', () => {
  it('returns no event when there is no card or the round is not playing', () => {
    expect(resolve(mk(), 'dismiss').event).toBeNull()
    const paused = mk({ phase: 'paused', cards: [card({ priority: 'can-ignore' })] })
    expect(resolve(paused, 'dismiss').event).toBeNull()
    expect(resolve(paused, 'dismiss').state).toBe(paused)
  })

  it('targets the lowest card by default and honors an explicit pick', () => {
    const low = card({ id: 'low', priority: 'can-ignore', y: 300 })
    const high = card({ id: 'high', priority: 'can-ignore', y: 80 })
    const state = mk({ cards: [low, high] })
    expect(getActiveCard(state)?.id).toBe('low')
    const picked = { ...state, activeCardId: 'high' }
    expect(getActiveCard(picked)?.id).toBe('high')
    const { event } = resolve(picked, 'dismiss')
    expect(event?.cardId).toBe('high')
  })

  it('cycleActiveCard walks bottom-to-top and wraps', () => {
    const a = card({ id: 'a', priority: 'can-ignore', y: 300 })
    const b = card({ id: 'b', priority: 'can-ignore', y: 200 })
    const c = card({ id: 'c', priority: 'can-ignore', y: 100 })
    const state = mk({ cards: [b, a, c] })
    expect(cycleActiveCard(state)).toBe('b')
    expect(cycleActiveCard({ ...state, activeCardId: 'b' })).toBe('c')
    expect(cycleActiveCard({ ...state, activeCardId: 'c' })).toBe('a')
    expect(cycleActiveCard(mk())).toBeNull()
  })
})

describe('activateShield (DND)', () => {
  it('uses charges with 5 s uptime and a 10 s cooldown from activation', () => {
    const first = activateShield(mk({ elapsed: 0 }))
    expect(first.activated).toBe(true)
    expect(first.state.shieldCharges).toBe(2)
    expect(first.state.shieldUntil).toBe(5)
    expect(first.state.shieldCooldownUntil).toBe(10)

    // Still active at 4.9 s
    expect(activateShield(first.state).activated).toBe(false)
    // Shield ended at 5 s but cooldown runs to 10 s
    expect(activateShield({ ...first.state, elapsed: 6 }).activated).toBe(false)
    // Available again at 10 s
    const second = activateShield({ ...first.state, elapsed: 10 })
    expect(second.activated).toBe(true)
    expect(second.state.shieldCharges).toBe(1)
    expect(second.state.shieldUntil).toBe(15)

    const third = activateShield({ ...second.state, elapsed: 20 })
    expect(third.activated).toBe(true)
    expect(third.state.shieldCharges).toBe(0)
    // Out of charges
    expect(activateShield({ ...third.state, elapsed: 40 }).activated).toBe(false)
  })

  it('cannot activate outside the playing phase', () => {
    expect(activateShield(mk({ phase: 'start' })).activated).toBe(false)
  })
})

describe('step — regen, progress gate, shield', () => {
  it('does nothing outside the playing phase', () => {
    const state = mk({ phase: 'over' })
    const result = step(state, 1 / 60, 500)
    expect(result.state).toBe(state)
    expect(result.events).toHaveLength(0)
  })

  it('regenerates 1.5 focus/s and advances progress at 1.6 %/s in flow', () => {
    const state = quiet({ focus: 50, elapsed: 0 })
    const { state: next } = step(state, 1, 500)
    expect(next.elapsed).toBe(1)
    expect(next.focus).toBeCloseTo(51.5)
    expect(next.progress).toBeCloseTo(1.6)
    expect(next.flowSeconds).toBeCloseTo(1)
  })

  it('holding zero cards at focus 49 earns no progress', () => {
    const state = quiet({ focus: 49, elapsed: 0 })
    const { state: next } = step(state, 1 / 60, 500)
    expect(next.progress).toBe(0)
    expect(next.flowSeconds).toBe(0)
    expect(next.focus).toBeCloseTo(49 + 1.5 / 60)
  })

  it('applies streak multipliers 1.25 at combo 5 and 1.5 at combo 10', () => {
    const c5 = step(quiet({ focus: 80, combo: 5 }), 1, 500).state
    expect(c5.progress).toBeCloseTo(2.0)
    const c10 = step(quiet({ focus: 80, combo: 10 }), 1, 500).state
    expect(c10.progress).toBeCloseTo(2.4)
  })

  it('pauses progress for DO_NOW_LOCK (1.2 s) after a Do Now', () => {
    const locked = quiet({ focus: 80, elapsed: 10, pendingDoNowUntil: 10 + DO_NOW_LOCK })
    const res1 = step(locked, 0.25, 500)
    expect(res1.state.progress).toBe(0)
    expect(res1.state.elapsed).toBeCloseTo(10.25)
    const res2 = step(locked, DO_NOW_LOCK, 500)
    expect(res2.state.elapsed).toBeCloseTo(10 + DO_NOW_LOCK)
    expect(res2.state.progress).toBeCloseTo(1.6 * DO_NOW_LOCK)
  })

  it('DND shield regenerates 6 focus/s and stops spawns and debt re-entry', () => {
    const debt = card({ id: 'd1', priority: 'can-ignore', isDebt: true, reenterAt: 0.5, lane: 2 })
    const state = mk({ focus: 50, elapsed: 0, shieldUntil: 5, debt: [debt], spawnTimer: 0.1 })
    const { state: next } = step(state, 1, 500, () => 0.5)
    expect(next.focus).toBeCloseTo(56)
    expect(next.cards).toHaveLength(0)
    expect(next.debt).toHaveLength(1)
  })
})

describe('step — spawning, waves, boss, debt, landing, outcomes', () => {
  it('spawns from the deck on the wave cadence into a lane from rng', () => {
    const state = mk({ elapsed: 0, spawnTimer: 0.1, deck: DECK, deckIndex: 0 })
    const { state: next } = step(state, 0.2, 500, () => 0.5)
    expect(next.cards).toHaveLength(1)
    const spawned = next.cards[0]
    expect(spawned?.id).toBe('n1')
    expect(spawned?.lane).toBe(1)
    expect(spawned?.speed).toBe(110)
    expect(spawned?.y).toBeCloseTo(-76 + 110 * 0.2)
    expect(next.deckIndex).toBe(1)
    expect(next.spawnTimer).toBeCloseTo(0.1 - 0.2 + 1.6)
  })

  it('emits a wave event and switches cadence at 18 s', () => {
    const state = quiet({ elapsed: 17.9, wave: 1 })
    const { state: next, events } = step(state, 0.2, 500)
    expect(events).toContainEqual({ type: 'wave', wave: 2 })
    expect(next.wave).toBe(2)
    expect(next.deckIndex).toBe(0)
  })

  it('fires the @everyone boss burst once at t = 72 with >= 2 must-handle cards', () => {
    const noiseDeck: CardBase[] = Array.from({ length: 8 }, (_, i) => ({
      id: `b-${i}`,
      app: 'WhatsApp',
      sender: 'group',
      text: 'ping',
      priority: 'can-ignore',
      tone: 'noise',
    }))
    const state = mk({
      elapsed: 71.9,
      deck: noiseDeck,
      deckIndex: 0,
      spawnTimer: 30,
      cards: [],
      wave: 4,
    })
    const first = step(state, 0.2, 500, () => 0.9)
    expect(first.events).toContainEqual({ type: 'boss' })
    expect(first.state.cards).toHaveLength(6)
    expect(first.state.cards.filter((c) => c.priority === 'must-handle').length).toBeGreaterThanOrEqual(2)
    expect(first.state.bossSpawned).toBe(true)
    expect(first.state.wave).toBe(5)

    const second = step(first.state, 0.1, 500, () => 0.9)
    expect(second.events.some((e) => e.type === 'boss')).toBe(false)
    expect(second.state.cards.filter((c) => c.id.includes('-boss')).length).toBe(6)
  })

  it('returns deferred cards after 8 s as two stacked debt cards in the same lane', () => {
    const debt = card({
      id: 'd1',
      priority: 'can-ignore',
      isDebt: true,
      lane: 2,
      reenterAt: 2,
    })
    const state = quiet({ elapsed: 1.9, debt: [debt] })
    const { state: next, events } = step(state, 0.2, 500)
    expect(events).toContainEqual({ type: 'debt-return', lane: 2 })
    expect(next.debt).toHaveLength(0)
    expect(next.cards).toHaveLength(2)
    expect(next.cards.every((c) => c.isDebt && c.lane === 2)).toBe(true)
    const [first, second] = next.cards
    expect((first?.y ?? 0) - (second?.y ?? 0)).toBeCloseTo(86)
  })

  it('keeps unique ids when a short deck wraps across spawn cycles', () => {
    const state = mk({
      deck: DECK,
      deckIndex: 0,
      spawnTimer: 0,
      cards: [],
      elapsed: 1,
    })
    const { state: next } = step(state, 20, 5000, () => 0.1)
    expect(next.cards).toHaveLength(12)
    expect(new Set(next.cards.map((c) => c.id)).size).toBe(12)
  })

  it('never exceeds MAX_CARDS when the boss burst fires', () => {
    const existing = Array.from({ length: 10 }, (_, i) =>
      card({ id: `e-${i}`, priority: 'can-ignore', y: 100, speed: 0 }),
    )
    const state = mk({
      elapsed: 71.9,
      deck: DECK,
      spawnTimer: 30,
      cards: existing,
      wave: 4,
    })
    const { state: next, events } = step(state, 0.2, 5000, () => 0.5)
    expect(events).toContainEqual({ type: 'boss' })
    expect(next.cards).toHaveLength(12)
  })

  it('holds a debt pair in the queue when the screen is full', () => {
    const existing = Array.from({ length: 11 }, (_, i) =>
      card({ id: `e-${i}`, priority: 'can-ignore', y: 100, speed: 0 }),
    )
    const debt = card({
      id: 'd1',
      priority: 'can-ignore',
      isDebt: true,
      reenterAt: 2,
    })
    const state = quiet({ elapsed: 1.9, cards: existing, debt: [debt] })
    const { state: next, events } = step(state, 0.2, 5000)
    expect(events.some((e) => e.type === 'debt-return')).toBe(false)
    expect(next.debt).toHaveLength(1)
    expect(next.cards).toHaveLength(11)
  })

  it('applies landing penalties: normal 8, must-handle 14, debt 12 and resets combo', () => {
    const base = { y: 480, speed: 100, lane: 0 as const }
    const normal = step(
      quiet({ focus: 50, combo: 3, cards: [card({ ...base, priority: 'can-ignore' })] }),
      0.2,
      500,
    )
    expect(normal.state.cards).toHaveLength(0)
    expect(normal.state.focus).toBeCloseTo(50 + 1.5 * 0.2 - 8)
    expect(normal.state.combo).toBe(0)
    expect(normal.events).toContainEqual({
      type: 'landed',
      priority: 'can-ignore',
      isDebt: false,
      lane: 0,
    })

    const must = step(
      quiet({ focus: 50, cards: [card({ ...base, priority: 'must-handle' })] }),
      0.2,
      500,
    )
    expect(must.state.focus).toBeCloseTo(50 + 1.5 * 0.2 - 14)

    const debt = step(
      quiet({ focus: 50, cards: [card({ ...base, priority: 'can-ignore', isDebt: true })] }),
      0.2,
      500,
    )
    expect(debt.state.focus).toBeCloseTo(50 + 1.5 * 0.2 - 12)
  })

  it('ends in burnout when focus reaches zero', () => {
    const state = quiet({
      focus: 4,
      cards: [card({ priority: 'must-handle', y: 495, speed: 100 })],
    })
    const { state: next, events } = step(state, 0.1, 500)
    expect(next.focus).toBe(0)
    expect(next.phase).toBe('over')
    expect(next.outcome).toBe('burnout')
    expect(events).toContainEqual({ type: 'over', outcome: 'burnout' })
  })

  it('ends in shipped when Task Progress reaches 100', () => {
    const state = quiet({ focus: 90, progress: 99.9, elapsed: 10 })
    const { state: next, events } = step(state, 1, 500)
    expect(next.progress).toBe(100)
    expect(next.outcome).toBe('shipped')
    expect(events).toContainEqual({ type: 'over', outcome: 'shipped' })
  })

  it('ends in almost when the 90 s clock runs out below 100%', () => {
    const state = quiet({ focus: 90, progress: 50, elapsed: ROUND_SECONDS - 0.5, pendingDoNowUntil: 999 })
    const { state: next, events } = step(state, 1, 500)
    expect(next.progress).toBe(50)
    expect(next.phase).toBe('over')
    expect(next.outcome).toBe('almost')
    expect(events).toContainEqual({ type: 'over', outcome: 'almost' })
  })
})

describe('computeScore & snapshot', () => {
  it('follows the SRS §6 formula', () => {
    const score = computeScore({
      triagePoints: 100,
      progress: 42.7,
      bestStreak: 6,
      flowSeconds: 30.9,
      missed: 2,
    })
    // 100 + 42*20 + 6*15 + 30*10 - 2*15 = 1300
    expect(score).toBe(1300)
  })

  it('never returns a negative score', () => {
    expect(
      computeScore({ triagePoints: 0, progress: 0, bestStreak: 0, flowSeconds: 0, missed: 5 }),
    ).toBe(0)
  })

  it('snapshot exposes HUD fields', () => {
    const state = quiet({ elapsed: 12.5, focus: 70, progress: 33.4, shieldUntil: 15, shieldCooldownUntil: 20 })
    const s = snapshot(state)
    expect(s.timeLeft).toBeCloseTo(ROUND_SECONDS - 12.5)
    expect(s.shieldActive).toBe(true)
    expect(s.shieldCooldownLeft).toBeCloseTo(7.5)
    expect(s.progress).toBeCloseTo(33.4)
    expect(s.phase).toBe('playing')
  })
})

describe('round summary', () => {
  it('tracks context switches and DND uses in the round summary', () => {
    const state = mk({ focus: 80, cards: [card({ priority: 'must-handle' })] })
    const first = resolve(state, 'do-now')
    expect(first.state.contextSwitches).toBe(1)
    const shielded = activateShield(first.state)
    expect(shielded.state.dndUses).toBe(1)
  })
})
